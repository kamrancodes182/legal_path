"""Catch details a model adds from its own memory: names and abbreviations that appear in none of the sources."""

from __future__ import annotations

import re

SAFE_WORDS = {
    "pakistan", "pakistani", "islam", "islamic", "muslim", "urdu", "english", "section", "sections", "article", "articles",
    "chapter", "act", "code", "court", "police", "short", "answer", "source", "good", "know", "what", "the", "law", "says",
    "you", "can", "do", "if", "for", "yes", "no", "rs", "ppc", "crpc", "fir", "qso", "peca", "cnsa", "jjsa", "also", "note",
    "legal", "advice", "lawyer", "this", "that", "when", "then", "but", "and", "or", "not", "your", "they", "there", "under",
}
_SKIP_LINE = ("##", "📚", "**📚", "---", "ℹ️", "⚠️")
_ACRONYM = re.compile(r"\b[A-Z]{2,6}\b")
_TITLE_CASE = re.compile(r"\b(?:[A-Z][a-z]+(?:\s+(?:of|the|for|and)\s+|\s+)){1,3}[A-Z][a-z]+\b")
_CITATION = re.compile(r"\[\d+\]")


def ungrounded_terms(answer: str, corpus: str, question: str = "") -> list[str]:
    """Return up to six names/abbreviations used in the answer that the sources (corpus) or the question never mention."""
    corpus = f"{corpus} {question}".lower()
    kept, skipping = [], False
    for ln in answer.splitlines():
        if ln.lstrip().startswith("##"):  # tips and follow-up are general guidance, not statements about the law
            skipping = "💡" in ln or "💬" in ln
        if skipping or ln.lstrip().startswith(_SKIP_LINE):
            continue
        kept.append(ln)
    body = "\n".join(kept)
    body = _CITATION.sub(" ", body)
    candidates = set(_ACRONYM.findall(body))
    candidates |= {m.strip() for m in _TITLE_CASE.findall(body)}
    bad = []
    for cand in sorted(candidates):
        low = cand.lower()
        if low in SAFE_WORDS or low in corpus or all(w in SAFE_WORDS for w in low.split()):
            continue
        words = [w for w in low.split() if w not in ("of", "the", "for", "and")]
        if len(words) > 1 and all(w in corpus for w in words):  # every word is in the sources, only the order differs
            continue
        bad.append(cand)
    return bad[:6]
