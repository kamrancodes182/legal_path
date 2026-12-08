"""The agentic RAG loop.

  understand  ->  search the books (hybrid dense + BM25, with a retry on a reformulated query)
              ->  grade the evidence  ->  good: answer from the books
                                          partial: add a web search to fill the gap
                                          poor: search the web instead
              ->  write a grounded, friendly answer (Groq / xAI / Ollama, or quote the books if none is available)

Every decision is recorded in `steps` so the answer can be audited.
"""

from __future__ import annotations

import logging
import re
import time
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlparse

from sqlalchemy.orm import Session

from app.services.agentic_rag import answer_style as style, grounding
from app.services.agentic_rag import embedder, settings, store as store_mod, web
from app.services.agentic_rag.query import Understanding, understand
from app.services.agentic_rag.store import Passage, tokenize

logger = logging.getLogger(__name__)

FIRST_SOURCE_CHARS = 3000   # how much statute text the model sees for the main source
OTHER_SOURCE_CHARS = 1600   # ... and for each further source
MAX_BOOK_SOURCES = 3
ALIAS_MIN = 0.50           # similarity needed for a plain-language description to count


@dataclass
class Evidence:
    kind: str                      # book | web
    title: str                     # act name (book) or page title (web)
    reference: str                 # "Pakistan Penal Code — Section 302: ..." or the URL
    text: str
    score: float
    section_no: Optional[str] = None
    section_title: Optional[str] = None
    pages: Optional[tuple[int, int]] = None
    url: Optional[str] = None
    object_id: str = ""
    book: str = ""
    exact: bool = False
    hinted: bool = False


@dataclass
class AgentResult:
    answer: str
    evidences: list[Evidence] = field(default_factory=list)
    used: list[int] = field(default_factory=list)           # 1-based indexes referenced in the answer
    confidence: float = 0.0
    label: str = "low"
    insufficient: bool = False
    used_web: bool = False
    steps: list[str] = field(default_factory=list)
    language: str = "en"
    mode: str = "extractive"                                  # extractive | llm | canned


# ------------------------------------------------------------------ text helpers
_FOOTNOTE = re.compile(r"\s\d{1,2}\s?(?:Subs|Ins|Added|Omitted|Rep)\b\.?[^()]{0,120}(?:\([^)]{0,40}\))?(?:,?\s*ss?\.\s?\d+[A-Za-z]*\.?)?")
_PUNISH = re.compile(r"punish|imprison|death|fine|liable|years?|qisas|diyat|ta.zir|fifty|rigorous", re.I)


def _display(text: str) -> str:
    """Remove amendment markers such as "1[...]" and footnote lines from statute text shown to the user."""
    text = _FOOTNOTE.sub("", text)
    text = re.sub(r"\d{1,2}\[", "", text).replace("]", "")
    return re.sub(r"\s{2,}", " ", text).strip()


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.;])\s+(?=[A-Z(“\"])|\n", text)
    return [p.strip() for p in parts if len(p.strip()) > 20]


def _best_sentences(text: str, terms: set[str], qtype: str, limit: int = 650) -> str:
    text = _display(text)
    sents = _sentences(text)
    if not sents or len(text) <= limit:
        return text.strip()
    scored = []
    for i, s in enumerate(sents):
        toks = set(tokenize(s))
        score = len(toks & terms) / (1 + 0.15 * len(toks) ** 0.5)
        if qtype == "punishment" and _PUNISH.search(s):
            score += 0.6
        if i == 0:
            score += 0.4
        scored.append((score, i, s))
    chosen, used = [], 0
    for score, i, s in sorted(scored, reverse=True):
        if used + len(s) > limit and chosen:
            continue
        chosen.append((i, s))
        used += len(s)
        if used >= limit:
            break
    return " ".join(s for _, s in sorted(chosen))


def _pick_context(whole: list[Passage], hit_ids: set[int], terms: set[str], limit: int) -> str:
    """Choose the parts of a long section that matter for this question (e.g. the heroin row of a table)."""
    if sum(len(p.text) for p in whole) <= limit:
        return " ".join(p.text for p in whole)
    scored = []
    for p in whole:
        toks = set(tokenize(p.text))
        score = len(toks & terms) / (1 + 0.05 * len(toks) ** 0.5)
        if p.chunk_id in hit_ids:
            score += 100
        if p.part == 1:
            score += 50
        scored.append((score, p.part, p))
    chosen, used = [], 0
    for score, _, p in sorted(scored, key=lambda t: -t[0]):
        if used + len(p.text) > limit and chosen:
            continue
        chosen.append(p)
        used += len(p.text)
    return " ".join(p.text for p in sorted(chosen, key=lambda p: p.part))


def _merge_sections(hits: list[Passage], st: Optional[store_mod.VectorStore], terms: set[str]) -> list[Evidence]:
    """Join the parts of one section into one piece of evidence, keeping the parts that matter for the question."""
    groups: dict[tuple, list[Passage]] = {}
    order: list[tuple] = []
    for h in hits:
        key = (h.book, h.section_no) if h.section_no else (h.book, h.chunk_id)
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(h)
    out = []
    for key in order:
        parts = sorted(groups[key], key=lambda p: p.part)
        first = parts[0]
        whole = sorted(st.section_chunks(first.book, first.section_no), key=lambda p: p.part) if (st is not None and first.section_no) else []
        text = _pick_context(whole, {p.chunk_id for p in parts}, terms, FIRST_SOURCE_CHARS) if whole else " ".join(p.text for p in parts)
        best = max(parts, key=lambda p: p.dense)
        out.append(
            Evidence(
                kind="book", title=first.act, reference=first.reference, text=_display(text),
                score=best.dense, section_no=first.section_no, section_title=first.title,
                pages=(min(p.pages[0] for p in parts), max(p.pages[1] for p in parts)), object_id=f"chunk:{first.chunk_id}",
                book=first.book, exact=any(p.boost >= 0.5 for p in parts), hinted=any(p.extra.get("hint") for p in parts),
            )
        )
    return out


def _coverage(terms: list[str], hits: list[Passage]) -> float:
    if not terms or not hits:
        return 0.0
    have = set()
    for h in hits[:3]:
        have |= set(tokenize(f"{h.title or ''} {h.text}"))
    return sum(1 for t in terms if t in have) / len(terms)


def _grade(u: Understanding, hits: list[Passage]) -> tuple[str, dict]:
    if not hits:
        return "poor", {"best_dense": 0.0, "coverage": 0.0, "exact": False}
    top = hits[:3]
    best = max(h.dense for h in top)
    coverage = max(_coverage(u.key_terms, hits), _coverage(u.expansion_terms, hits) * 0.9)
    exact = any(h.boost >= 0.5 for h in top)
    info = {"best_dense": round(best, 3), "coverage": round(coverage, 2), "exact": exact}
    if exact:
        return "good", info
    hinted = any(h.extra.get("hint") and h.dense >= 0.24 for h in hits)
    alias_best = max((h.extra.get("alias_sim", 0.0) for h in hits), default=0.0)
    info["alias_sim"] = round(alias_best, 3)
    if alias_best >= 0.62:
        return "good", info
    if alias_best >= ALIAS_MIN:
        return "partial", info
    if (best >= settings.DENSE_GOOD and coverage >= 0.34) or best >= 0.68:
        return "good", info
    if best >= settings.DENSE_OK and coverage >= 0.2:
        return "partial", info
    if hinted:
        return "partial", info
    return "poor", info


def _label(score: float) -> str:
    return "high" if score >= 0.7 else "medium" if score >= 0.5 else "low"


def _lang(u: Understanding) -> str:
    return "ur" if u.language == "ur" else "en"


# ------------------------------------------------------------------ fallback writer (no language model available)
def _compose(u: Understanding, books: list[Evidence], webs: list[Evidence], grade: str) -> str:
    lang = _lang(u)
    h = style.HEADINGS[lang]
    terms = set(tokenize(u.expanded))
    lines: list[str] = []
    n = 0
    labels = []
    if books:
        lines.append(f"## {h[1]}")
        for ev in books[:3]:
            n += 1
            lines.append(f"**{ev.reference}** [{n}]")
            lines.append(_best_sentences(ev.text, terms, u.qtype))
            lines.append("")
            labels.append(f"{ev.reference.split(':')[0]} [{n}]")
        if grade != "good":
            lines.append(f"## {h[3]}")
            lines.append("The law books only partly cover this question. These are the closest provisions." if lang == "en"
                         else "قانون کی کتابیں اس سوال کو صرف جزوی طور پر بیان کرتی ہیں۔ یہ قریب ترین دفعات ہیں۔")
            lines.append("")
        lines.append(f"**{h[4]}:** " + "; ".join(labels))
        lines.append("")
    if webs:
        lines.append("## 🌐 " + ("From the web" if lang == "en" else "انٹرنیٹ سے"))
        for ev in webs[:3]:
            n += 1
            host = urlparse(ev.url or "").netloc.replace("www.", "")
            text = ev.text if len(ev.text) <= 450 else ev.text[:447].rsplit(" ", 1)[0] + "..."
            lines.append(f"- **{ev.title}** ({host}) [{n}]: {text}")
        lines.append("")
    lines.append(style.footer(lang, bool(webs)))
    return "\n".join(lines).strip()


# ------------------------------------------------------------------ language-model writer
def _context_blocks(evidences: list[Evidence]) -> list[str]:
    blocks = []
    for i, ev in enumerate(evidences, 1):
        limit = FIRST_SOURCE_CHARS if i == 1 else OTHER_SOURCE_CHARS
        if ev.kind == "book":
            blocks.append(f"[{i}] OFFICIAL — {ev.reference}\n{_display(ev.text)[:limit]}")
        else:
            blocks.append(f"[{i}] WEB (may be unofficial) — {ev.title} — {ev.url}\n{ev.text[:min(limit, 1800)]}")
    return blocks


def _messages(u: Understanding, evidences: list[Evidence], grade: str) -> list[dict]:
    lang = _lang(u)
    user = style.user_prompt(u.original, _context_blocks(evidences), u.qtype, lang)
    if grade != "good":
        user += "\nNOTE: the sources match the question only partly. Say clearly what they cover and what they do not."
    return [{"role": "system", "content": style.system_prompt(lang)}, {"role": "user", "content": user}]


def _provider_name() -> str:
    from app.services.agentic_rag import llm

    return f"{llm.PROVIDERS[llm.provider()]['name']} ({llm.last_used['model'] or llm.pick_model()})"


def _call_ollama(messages: list[dict]) -> tuple[str, str]:
    try:
        from app.services import ollama_service

        if ollama_service.ollama_available():
            return ollama_service.chat_completion(messages, temperature=0.1, top_p=0.9) or "", "Ollama"
    except Exception as e:
        logger.info("Ollama answer failed: %s", e)
    return "", ""


def _call_llm(messages: list[dict]) -> tuple[str, str]:
    """One-shot call: Groq / xAI first, then local Ollama. Returns (text, provider)."""
    from app.services.agentic_rag import llm

    if llm.available():
        try:
            return llm.chat(messages, max_tokens=1100), _provider_name()
        except Exception as e:
            logger.warning("LLM request failed, trying the next option: %s", e)
    return _call_ollama(messages)


def _postprocess(u: Understanding, evidences: list[Evidence], messages: list[dict], text: str, provider: str) -> tuple[Optional[str], str]:
    """Clean the model's text, fix a wrong language, remove details not found in the sources, add the footer."""
    from app.services.agentic_rag import llm

    lang = _lang(u)
    online = provider.startswith(("Groq", "xAI"))
    text = style.clean(text or "", len(evidences))
    if len(text) >= 30 and not style.language_ok(text, lang) and online:
        try:
            fix = messages + [
                {"role": "assistant", "content": text},
                {"role": "user", "content": f"Rewrite that reply entirely in {'Urdu' if lang == 'ur' else 'English'}, same headings, keep the [n] citations."},
            ]
            again = style.clean(llm.chat(fix, max_tokens=1100), len(evidences))
            text = again if style.language_ok(again, lang) else ""
        except Exception as e:
            logger.info("language retry failed: %s", e)
            text = ""
    if len(text) >= 30 and online:
        corpus = " ".join(f"{e.title} {e.reference} {e.text}" for e in evidences)
        bad = grounding.ungrounded_terms(text, corpus, u.original)
        if bad:
            try:  # the legal part names things that are in none of the sources: rewrite without them
                fix = messages + [
                    {"role": "assistant", "content": text},
                    {"role": "user", "content": (
                        "Your reply mentions things in the legal sections that are NOT in the sources: " + ", ".join(bad) + ". "
                        "Rewrite the reply using ONLY facts and names from the sources in those sections. Remove those items and any step that depends on them. "
                        "Keep the same headings, the same language and the [n] citations."
                    )},
                ]
                again = style.clean(llm.chat(fix, max_tokens=1100), len(evidences))
                if len(again) >= 30 and style.language_ok(again, lang):
                    text = again
                    logger.info("removed details not found in the sources: %s", bad)
            except Exception as e:
                logger.info("grounding retry failed: %s", e)
    if len(text) < 30:
        return None, ""
    return f"{text}\n\n{style.footer(lang, any(e.kind == 'web' for e in evidences))}".strip(), provider


# ------------------------------------------------------------------ the agent
def _book_evidence(st: store_mod.VectorStore, u: Understanding, k: int) -> tuple[list[Evidence], str, dict, list[str]]:
    steps: list[str] = []
    attempts = [("expanded question", u.expanded)]
    keys_only = " ".join(u.key_terms)
    if keys_only and keys_only != u.expanded:
        attempts.append(("key terms only", keys_only))

    best_hits: list[Passage] = []
    best_grade, best_info = "poor", {"best_dense": 0.0, "coverage": 0.0, "exact": False}
    rank = {"poor": 0, "partial": 1, "good": 2}

    for step_no, (name, text) in enumerate(attempts[: settings.MAX_AGENT_STEPS], 1):
        vec = embedder.embed_query(text)
        hits = st.search(vec, text, k=k + 2, books=u.books or None, sections=u.sections)
        # the wording index: plain-language descriptions of situations, matched against what the user actually wrote
        if u.language == "ur":  # the embedding model cannot compare Urdu script meaningfully: use the English restatement
            plain_texts = [re.sub(r"[؀-ۿ]+", " ", u.english).strip() or u.original]
        else:
            plain_texts = [u.original] + ([u.english] if u.english != u.original else [])
        plain = embedder.embed(plain_texts)
        seen_alias: dict[tuple[str, str], tuple[float, str]] = {}
        for pv in plain:
            for a_book, a_no, a_sim, a_text in st.alias_search(pv, k=8):
                if a_sim >= ALIAS_MIN and a_sim > seen_alias.get((a_book, a_no), (0.0, ""))[0]:
                    seen_alias[(a_book, a_no)] = (a_sim, a_text)
        for (a_book, a_no), (a_sim, a_text) in sorted(seen_alias.items(), key=lambda kv: -kv[1][0])[:6]:
            for p in st.section_hits(a_book, a_no, vec)[:4]:
                known = next((h for h in hits if h.chunk_id == p.chunk_id), None)
                target = known if known is not None else p
                target.boost = 0.0 if known is None else target.boost
                target.dense = max(target.dense, a_sim)
                target.extra["alias_sim"] = max(a_sim, target.extra.get("alias_sim", 0.0))
                target.extra["alias"] = a_text
                if known is None:
                    hits.append(p)
        for book, num in u.hints:  # legal-knowledge hints: a small prior, still checked against the text
            for p in st.section_hits(book, num, vec)[:4]:
                known = next((h for h in hits if h.chunk_id == p.chunk_id), None)
                if known is None:
                    p.boost = 0.0
                    p.dense = min(1.0, p.dense + 0.25)
                    p.extra["hint"] = True
                    hits.append(p)
                elif not known.extra.get("hint"):
                    known.dense = min(1.0, known.dense + 0.25)
                    known.extra["hint"] = True
        for book, num in u.sections:  # the user named a section: make sure it is in front
            for p in st.section_hits(book, num, vec)[:4]:
                if not any(h.chunk_id == p.chunk_id for h in hits):
                    hits.insert(0, p)
                else:
                    for h in hits:
                        if h.chunk_id == p.chunk_id:
                            h.boost = max(h.boost, p.boost)
        hits.sort(key=lambda h: (-(h.boost >= 0.5), -h.dense))
        grade, info = _grade(u, hits)
        steps.append(
            f"Searched the books ({name}): {len(hits)} passages, best similarity {info['best_dense']}, "
            f"keyword coverage {info['coverage']}" + (", exact section found" if info["exact"] else "") + f" -> {grade}"
        )
        if rank[grade] > rank[best_grade] or (rank[grade] == rank[best_grade] and info["best_dense"] > best_info["best_dense"]):
            best_hits, best_grade, best_info = hits, grade, info
        if grade == "good":
            break
        steps.append("Evidence is not strong enough; reformulating the query and searching again" if step_no < len(attempts) else "No better reformulation available")

    merged = _merge_sections(best_hits, st, set(tokenize(u.expanded)))
    if merged and not any(e.exact for e in merged):  # drop weakly related extras, but keep sections the legal hints point to
        top = max(e.score for e in merged)
        merged = [e for e in merged if e.score >= max(settings.DENSE_OK, 0.85 * top) or (e.hinted and e.score >= 0.24) or e.score >= 0.62]
    if any(e.exact for e in merged):  # the user asked for a specific section: show that, plus only strong extras
        merged = [e for e in merged if e.exact or e.score >= settings.DENSE_GOOD + 0.1]
    merged.sort(key=lambda e: (-e.exact, -(e.score + (0.2 if e.hinted else 0))))
    return merged[:k], best_grade, best_info, steps


@dataclass
class Plan:
    """Everything decided before the answer is written."""

    u: Understanding
    steps: list[str]
    evidences: list[Evidence] = field(default_factory=list)
    grade: str = "poor"
    info: dict = field(default_factory=dict)
    used_web: bool = False
    done: Optional[AgentResult] = None     # set when no language model is needed (greeting, off-topic, nothing found)
    needs_web: bool = False                # books found nothing usable: the web step still has to run


def prepare(db: Session, question: str, top_k_context: int = settings.TOP_K_DEFAULT, with_web: bool = True) -> Plan:
    """Understand the question, search the books and grade the evidence. The web is used only when the books have
    nothing usable (with_web=False leaves that step to add_web, so the law text can be shown first)."""
    t_start = time.perf_counter()
    u = understand(question)
    lang = _lang(u)
    steps = [f"Understood the question: language={u.language}, intent={u.intent}, type={u.qtype}"
             + (f", named sections={u.sections}" if u.sections else "") + (f", acts={sorted(u.books)}" if u.books else "")
             + (f", legal hints={u.hints}" if u.hints else "")]

    if u.intent == "smalltalk":
        return Plan(u, steps, done=AgentResult(style.GREETING[lang], steps=steps + ["Greeting: answered directly"], confidence=1.0, label="high", language=u.language, mode="canned"))
    if u.intent == "off_topic":
        return Plan(u, steps, done=AgentResult(style.OFF_TOPIC[lang], steps=steps + ["Not a legal question: no search needed"], language=u.language, mode="canned"))

    t_store = time.perf_counter()
    st = store_mod.get_store(db)
    if u.language == "ur" and st.size:
        u = _apply_rewrite(st, u, steps) or u
    t_search = time.perf_counter()
    books: list[Evidence] = []
    grade, info = "poor", {"best_dense": 0.0, "coverage": 0.0, "exact": False}
    if st.size == 0:
        steps.append("The books knowledge base is empty (run scripts/ingest_criminal_books.py); going to the web")
    else:
        books, grade, info, s = _book_evidence(st, u, top_k_context)
        steps += s
    if grade == "poor" and st.size:
        books, grade, info = _second_chance(st, u, top_k_context, books, grade, info, steps)
    t_books = time.perf_counter()
    steps.append(f"Timing: understand {1000 * (t_store - t_start):.0f} ms, load index {1000 * (t_search - t_store):.0f} ms, book search {1000 * (t_books - t_search):.0f} ms")

    if grade == "poor":
        plan = Plan(u, steps, grade=grade, info=info, needs_web=True)
        return add_web(plan) if with_web else plan
    steps.append("Books answer this well: web search not needed" if grade == "good" else "Books cover this only partly: answering from them and saying what is missing")
    return Plan(u, steps, evidences=books[:MAX_BOOK_SOURCES], grade=grade, info=info)


def _apply_rewrite(st, u: Understanding, steps: list[str]) -> Optional[Understanding]:
    """Ask a fast model to restate the question in legal terms (it also understands Urdu); return the improved understanding."""
    from dataclasses import replace

    from app.services.agentic_rag.rewrite import rewrite

    r = rewrite(u.original)
    if r is None:
        return None
    hints = [(b, n) for b, n in r.sections if st.section_chunks(b, n)]   # only sections that really exist in the books
    extra = " ".join([r.query, *r.offences])
    steps.append(f"Rewrote the question in legal terms: '{r.query}' (offences: {', '.join(r.offences) or '-'}; sections checked in the books: {hints or 'none'})")
    return replace(
        u,
        english=r.query if (u.language == "ur" and r.query) else u.english,
        expanded=f"{u.expanded} {extra}".strip(),
        hints=list(dict.fromkeys(u.hints + hints))[:10],
        expansion_terms=list(dict.fromkeys(u.expansion_terms + [t for t in tokenize(extra) if t not in u.key_terms and len(t) > 2])),
    )


def _second_chance(st, u: Understanding, k: int, books, grade, info, steps: list[str]):
    """Nothing found: restate the question in legal terms and search the books again."""
    u2 = _apply_rewrite(st, u, steps)
    if u2 is None:
        return books, grade, info
    books2, grade2, info2, s2 = _book_evidence(st, u2, k)
    steps += [f"(after rewrite) {x}" for x in s2]
    return (books2, grade2, info2) if grade2 != "poor" else (books, grade, info)


def add_web(plan: Plan) -> Plan:
    """The books contain nothing usable for this question: search the web (parallel providers, short time limit)."""
    u = plan.u
    lang = _lang(u)
    plan.steps.append("Books do not contain this: calling the web search tool")
    passages, notes = web.gather_evidence(u.english, u.web_query, u.key_terms, embedder.embed)
    plan.steps += [f"Web: {n}" for n in notes]
    webs = [Evidence(kind="web", title=p.title, reference=p.url, text=p.text, score=p.score, url=p.url, object_id=p.url) for p in passages]
    plan.needs_web = False
    plan.evidences = webs[:3]
    plan.used_web = bool(webs)
    if not plan.evidences:
        net = style.NET[lang] if settings.WEB_ENABLED else ""
        plan.done = AgentResult(
            style.NOT_FOUND[lang].format(net=net), steps=plan.steps + ["No usable evidence found"], insufficient=True,
            confidence=0.1, label="low", language=u.language, mode="canned")
    return plan


def _result(plan: Plan, answer: Optional[str], provider: str) -> AgentResult:
    """Turn a plan plus written text into the final result (falls back to quoting the sources without a model)."""
    mode = "llm"
    steps = list(plan.steps)
    if answer is None:
        answer = _compose(plan.u, [e for e in plan.evidences if e.kind == "book"], [e for e in plan.evidences if e.kind == "web"], plan.grade)
        mode = "extractive"
    steps.append(f"Wrote the answer with {provider}" if mode == "llm" else "Wrote the answer (quoting the sources; no language model available)")
    n = len(plan.evidences)
    used = sorted({int(x) for x in re.findall(r"\[(\d+)\]", answer) if 1 <= int(x) <= n}) or list(range(1, n + 1))
    if plan.grade == "good":
        conf = min(0.95, 0.45 + plan.info["best_dense"] * 0.6 + (0.1 if plan.info["exact"] else 0))
    elif plan.grade == "partial":
        conf = 0.5 if plan.used_web else 0.45
    else:
        conf = 0.4 if plan.used_web else 0.1
    return AgentResult(
        answer=answer, evidences=plan.evidences, used=used, confidence=round(conf, 2), label=_label(conf),
        insufficient=(plan.grade == "poor" and not plan.used_web), used_web=plan.used_web, steps=steps, language=plan.u.language, mode=mode,
    )


def run(db: Session, question: str, top_k_context: int = settings.TOP_K_DEFAULT) -> AgentResult:
    """Answer in one go (used by /ai/ask and tests)."""
    plan = prepare(db, question, top_k_context)
    if plan.done:
        return plan.done
    messages = _messages(plan.u, plan.evidences, plan.grade)
    text, provider = _call_llm(messages)
    answer, provider = _postprocess(plan.u, plan.evidences, messages, text, provider)
    return _result(plan, answer, provider)


def _quick_text(plan: Plan) -> str:
    """The exact law text that was found, ready within a fraction of a second while the explanation is being written."""
    books = [e for e in plan.evidences if e.kind == "book"]
    if not books:
        return ""
    lang = _lang(plan.u)
    ev = books[0]
    excerpt = _best_sentences(ev.text, set(tokenize(plan.u.expanded)), plan.u.qtype, limit=700)
    head = "📖 قانون کی عبارت" if lang == "ur" else "📖 From the law books"
    wait = "*آپ کے لیے آسان وضاحت لکھ رہا ہوں…*" if lang == "ur" else "*✍️ Writing a simple explanation for you…*"
    return f"## {head}\n**{ev.reference}** [1]\n\n{excerpt}\n\n{wait}"


def stream(db: Session, question: str, top_k_context: int = settings.TOP_K_DEFAULT):
    """Answer step by step. Yields ("meta", Plan), then ("delta", text) pieces as the model writes, then ("final", AgentResult)."""
    from app.services.agentic_rag import llm

    plan = prepare(db, question, top_k_context, with_web=False)
    if plan.done:
        yield "final", plan.done
        return
    if plan.evidences:
        yield "meta", plan
        quick = _quick_text(plan)
        if quick:
            yield "quick", quick
    if plan.needs_web:
        add_web(plan)
        if plan.done:
            yield "final", plan.done
            return
        yield "meta", plan
    messages = _messages(plan.u, plan.evidences, plan.grade)
    text, provider = "", ""
    if llm.available():
        try:
            for piece in llm.chat_stream(messages, max_tokens=1100):
                text += piece
                yield "delta", piece
            provider = _provider_name()
        except Exception as e:
            logger.warning("streaming failed, using a normal request: %s", e)
            text = ""
    if not text:
        text, provider = _call_llm(messages)
    answer, provider = _postprocess(plan.u, plan.evidences, messages, text, provider)
    yield "final", _result(plan, answer, provider)
