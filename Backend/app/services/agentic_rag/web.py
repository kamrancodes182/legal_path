"""Web search tool for the agent: used only when the law books do not answer the question.

Several providers are tried in turn (search engines block scripted traffic differently on different
networks). Every result is checked for relevance before it is used, and the best passages from the
top pages are ranked against the question with the same embedding model as the books.
"""

from __future__ import annotations

import html
import json
import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeout, wait
from dataclasses import dataclass
from html.parser import HTMLParser
from typing import Callable, Optional
from urllib.parse import parse_qs, quote, unquote, urlparse

import httpx
import numpy as np

from app.services.agentic_rag import settings
from app.services.agentic_rag.store import tokenize

logger = logging.getLogger(__name__)

_STRIP = lambda s: html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()  # noqa: E731
_BAD_HOSTS = (
    "pinterest.", "facebook.", "instagram.", "tiktok.", "youtube.", "reddit.", "quora.",
    "merriam-webster.", "dictionary.", "cambridge.org", "thefreedictionary.", "collinsdictionary.", "vocabulary.com",
    "thesaurus.", "wiktionary.", "urbandictionary.", "oxfordlearnersdictionaries.", "register.com",
)
_TRUSTED = ("wikipedia", "duckduckgo-instant")  # encyclopaedia sources: relevance to the key terms is enough
# a web hit must be about law, not just share a word with the question (e.g. "FIR" the tree)
_LEGAL_CONTEXT = re.compile(
    r"\b(law|laws|legal|court|courts|police|section|sections|act|ordinance|code|crime|criminal|offen[cs]e|punish\w*|penalt\w*|"
    r"imprison\w*|bail|judge|lawyer|advocate|constitution|rights|tribunal|prosecut\w*|statute|verdict|case law)\b", re.I)


@dataclass
class WebResult:
    title: str
    url: str
    snippet: str
    provider: str


@dataclass
class WebPassage:
    title: str
    url: str
    text: str
    score: float
    provider: str


def _client(ua: str) -> httpx.Client:
    return httpx.Client(
        headers={"User-Agent": ua, "Accept-Language": "en-US,en;q=0.9", "Accept": "text/html,application/json;q=0.9,*/*;q=0.8"},
        timeout=settings.WEB_TIMEOUT_SEC,
        follow_redirects=True,
    )


def _relevant(key_terms: list[str], text: str) -> bool:
    """A search hit counts only if it really talks about the question's key terms."""
    if not key_terms:
        return True
    have = set(tokenize(text))
    need = max(1, min(3, (len(key_terms) + 1) // 2))
    return sum(1 for t in key_terms if t in have) >= need


# ------------------------------------------------------------------ providers
def _p_ddgs(query: str, n: int) -> list[WebResult]:
    from ddgs import DDGS

    rows = DDGS(timeout=8).text(query, max_results=n)
    return [WebResult(r.get("title", ""), r.get("href", ""), r.get("body", ""), "ddgs") for r in rows or []]


def _p_ddg_html(query: str, n: int) -> list[WebResult]:
    with _client(settings.BROWSER_USER_AGENT) as c:
        r = c.post("https://html.duckduckgo.com/html/", data={"q": query})
    if r.status_code != 200 or "result__a" not in r.text:
        return []
    out = []
    for block in r.text.split('class="result results_links')[1:]:
        a = re.search(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, re.S)
        s = re.search(r'class="result__snippet"[^>]*>(.*?)</a>', block, re.S)
        if not a:
            continue
        url = html.unescape(a.group(1))
        m = re.search(r"uddg=([^&]+)", url)
        out.append(WebResult(_STRIP(a.group(2)), unquote(m.group(1)) if m else url, _STRIP(s.group(1)) if s else "", "duckduckgo"))
        if len(out) >= n:
            break
    return out


def _p_bing(query: str, n: int) -> list[WebResult]:
    with _client(settings.BROWSER_USER_AGENT) as c:
        r = c.get("https://www.bing.com/search", params={"q": query, "setlang": "en-US", "mkt": "en-US", "count": n})
    out = []
    for block in r.text.split('class="b_algo"')[1:]:
        seg = block[:4000]
        a = re.search(r"<h2[^>]*>.*?<a[^>]+href=\"([^\"]+)\"[^>]*>(.*?)</a>", seg, re.S)
        s = re.search(r"<p[^>]*>(.*?)</p>", seg, re.S)
        if not a:
            continue
        url = html.unescape(a.group(1))
        m = re.search(r"[?&]u=a1([A-Za-z0-9_\-]+)", url)
        if m:
            import base64

            try:
                b = m.group(1)
                url = base64.urlsafe_b64decode(b + "=" * (-len(b) % 4)).decode()
            except Exception:
                pass
        if url.startswith("http"):
            out.append(WebResult(_STRIP(a.group(2)), url, _STRIP(s.group(1)) if s else "", "bing"))
        if len(out) >= n:
            break
    return out


def _p_wikipedia(query: str, n: int) -> list[WebResult]:
    with _client(settings.WEB_USER_AGENT) as c:
        r = c.get(
            "https://en.wikipedia.org/w/api.php",
            params={"action": "query", "list": "search", "srsearch": query, "format": "json", "srlimit": n},
        )
    if r.status_code != 200:
        return []
    return [
        WebResult(x["title"], f"https://en.wikipedia.org/wiki/{quote(x['title'].replace(' ', '_'))}", _STRIP(x.get("snippet", "")), "wikipedia")
        for x in r.json().get("query", {}).get("search", [])
    ]


def _p_ddg_instant(query: str, n: int) -> list[WebResult]:
    with _client(settings.WEB_USER_AGENT) as c:
        r = c.get("https://api.duckduckgo.com/", params={"q": query, "format": "json", "no_html": 1, "skip_disambig": 1})
    try:
        d = r.json()
    except Exception:
        return []
    out = []
    if d.get("AbstractText"):
        out.append(WebResult(d.get("Heading") or query, d.get("AbstractURL") or "https://duckduckgo.com/", d["AbstractText"], "duckduckgo-instant"))
    for t in d.get("RelatedTopics", [])[:n]:
        if isinstance(t, dict) and t.get("Text") and t.get("FirstURL"):
            out.append(WebResult(t["Text"][:80], t["FirstURL"], t["Text"], "duckduckgo-instant"))
    return out


PROVIDERS: list[tuple[str, Callable[[str, int], list[WebResult]]]] = [
    ("ddgs", _p_ddgs),
    ("duckduckgo", _p_ddg_html),
    ("bing", _p_bing),
    ("wikipedia", _p_wikipedia),
    ("duckduckgo-instant", _p_ddg_instant),
]


def _run_with_timeout(fn, *args, seconds: float):
    with ThreadPoolExecutor(max_workers=1) as ex:
        fut = ex.submit(fn, *args)
        return fut.result(timeout=seconds)


def search(query: str, key_terms: list[str], max_results: int = settings.WEB_MAX_RESULTS) -> tuple[list[WebResult], list[str]]:
    """Ask every provider at the same time (hard time limit); keep only relevant results.

    Returns (results, notes about what happened). Providers are used in priority order, so a real search
    engine wins over the encyclopaedia sources when both answer.
    """
    notes: list[str] = []
    started = time.time()
    pool = ThreadPoolExecutor(max_workers=len(PROVIDERS), thread_name_prefix="web")
    futures = {name: pool.submit(fn, query, max_results) for name, fn in PROVIDERS}
    wait(list(futures.values()), timeout=settings.WEB_BUDGET_SEC)
    pool.shutdown(wait=False, cancel_futures=True)

    results: list[WebResult] = []
    seen = set()
    engine_answered = False
    for name, _ in PROVIDERS:
        fut = futures[name]
        if not fut.done():
            notes.append(f"{name}: no answer within {settings.WEB_BUDGET_SEC:.0f}s")
            continue
        try:
            found = fut.result()
        except Exception as e:  # network blocked, DNS error, parse error ...
            notes.append(f"{name}: unavailable ({type(e).__name__})")
            continue
        good = []
        for r in found:
            host = urlparse(r.url).netloc.lower()
            if not r.url.startswith("http") or any(b in host for b in _BAD_HOSTS) or r.url in seen:
                continue
            blob = f"{r.title} {r.snippet}"
            if _relevant(key_terms, blob) and (r.provider in _TRUSTED or _LEGAL_CONTEXT.search(blob)):
                good.append(r)
        notes.append(f"{name}: {len(found)} results, {len(good)} relevant")
        if engine_answered and name in _TRUSTED:
            continue  # a real search engine already answered; skip the encyclopaedia sources
        for r in good:
            seen.add(r.url)
            results.append(r)
        if good and name in ("ddgs", "duckduckgo", "bing"):
            engine_answered = True
    notes.append(f"web search took {time.time() - started:.1f}s")
    return results[:max_results], notes


# ------------------------------------------------------------------ pages
class _TextExtractor(HTMLParser):
    BLOCK = {"p", "li", "h1", "h2", "h3", "h4", "td", "th", "blockquote", "pre", "div", "br", "tr"}
    SKIP = {"script", "style", "noscript", "nav", "footer", "header", "form", "aside", "svg", "iframe"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self._skip += 1
        elif tag in self.BLOCK:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.SKIP and self._skip:
            self._skip -= 1
        elif tag in self.BLOCK:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self._skip and data.strip():
            self.parts.append(data)


def _paragraphs(raw_html: str) -> list[str]:
    ex = _TextExtractor()
    try:
        ex.feed(raw_html)
    except Exception:
        pass
    text = "".join(ex.parts)
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n+", text)]
    return [p for p in paras if len(p) >= 60]


def fetch_page(url: str) -> list[str]:
    """Return the readable paragraphs of a web page ([] when it cannot be read)."""
    host = urlparse(url).netloc.lower()
    try:
        if host.endswith("wikipedia.org"):
            title = unquote(urlparse(url).path.rsplit("/", 1)[-1]).replace("_", " ")
            with _client(settings.WEB_USER_AGENT) as c:
                r = c.get(
                    "https://en.wikipedia.org/w/api.php",
                    params={"action": "query", "prop": "extracts", "explaintext": 1, "titles": title, "format": "json", "redirects": 1},
                )
            pages = r.json().get("query", {}).get("pages", {})
            text = next(iter(pages.values()), {}).get("extract", "") if pages else ""
            return [p.strip() for p in text.split("\n") if len(p.strip()) >= 60]
        with _client(settings.BROWSER_USER_AGENT) as c:
            r = c.get(url)
        ctype = r.headers.get("content-type", "")
        if r.status_code != 200 or "html" not in ctype or len(r.content) > 2_500_000:
            return []
        return _paragraphs(r.text)
    except Exception as e:
        logger.info("fetch_page failed for %s: %s", url, e)
        return []


def _windows(paragraphs: list[str], size: int = 700) -> list[str]:
    out, cur = [], ""
    for p in paragraphs:
        if len(cur) + len(p) + 1 <= size:
            cur = f"{cur} {p}".strip()
        else:
            if cur:
                out.append(cur)
            cur = p if len(p) <= size else p[:size]
    if cur:
        out.append(cur)
    return out


def gather_evidence(
    question: str,
    web_query: str,
    key_terms: list[str],
    embed: Callable[[list[str]], np.ndarray],
    top_k: int = 4,
) -> tuple[list[WebPassage], list[str]]:
    """Search the web, read the best pages and return the passages that best answer the question."""
    if not settings.WEB_ENABLED:
        return [], ["web search is switched off (RAG_WEB_ENABLED=0)"]
    results, notes = search(web_query, key_terms)
    if not results:
        return [], notes

    candidates: list[tuple[str, str, str, str]] = []  # (title, url, text, provider)
    for r in results:
        if r.snippet and len(r.snippet) > 40:
            candidates.append((r.title, r.url, r.snippet, r.provider))
    top = results[: settings.WEB_FETCH_PAGES]
    pool = ThreadPoolExecutor(max_workers=max(1, len(top)), thread_name_prefix="page")
    jobs = [(r, pool.submit(fetch_page, r.url)) for r in top]
    wait([j for _, j in jobs], timeout=settings.WEB_PAGE_BUDGET_SEC)
    pool.shutdown(wait=False, cancel_futures=True)
    for r, job in jobs:
        paras = job.result() if job.done() and not job.exception() else []
        notes.append(f"read {urlparse(r.url).netloc}: {len(paras)} paragraphs")
        for w in _windows(paras):
            if _relevant(key_terms, w) and (r.provider in _TRUSTED or _LEGAL_CONTEXT.search(w)):
                candidates.append((r.title, r.url, w, r.provider))
    if not candidates:
        return [], notes

    mentions_pk = "pakistan" in question.lower()
    vecs = embed([question] + [c[2] for c in candidates])
    sims = vecs[1:] @ vecs[0]
    scored = []
    for (title, url, text, provider), sim in zip(candidates, sims):
        overlap = len(set(key_terms) & set(tokenize(text))) / max(1, len(key_terms))
        score = float(0.7 * sim + 0.3 * overlap)
        if mentions_pk and "pakistan" not in f"{title} {text}".lower():
            score *= 0.8  # the question is about Pakistan; a passage that never mentions it is likely about another country
        scored.append(WebPassage(title, url, text, score, provider))
    scored.sort(key=lambda p: -p.score)

    picked, per_url = [], {}
    for p in scored:
        if per_url.get(p.url, 0) >= 2 or p.score < 0.40:
            continue
        per_url[p.url] = per_url.get(p.url, 0) + 1
        picked.append(p)
        if len(picked) >= top_k:
            break
    return picked, notes
