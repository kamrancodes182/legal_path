"""Query rewriting: when the books find nothing for a question, ask a fast language model to restate it in legal terms.

The model only suggests offence names, a short search phrase and candidate sections. Nothing it says is shown to the
user as fact: every suggested section is looked up in the books and must also match the question's meaning, and the
final answer is written from the book text only.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

FAST_MODEL = "openai/gpt-oss-20b"   # quick (about 1 s) - it only has to restate the question, not answer it
ACTS = {"ppc": "PPC", "crpc": "CrPC", "peca": "PECA", "qso": "QSO", "cnsa": "CNSA", "jjsa": "JJSA",
        "anti-rape act": "Anti-Rape Act", "zina ordinance": "Zina Ordinance"}

SYSTEM = (
    "You are an expert in Pakistani criminal law. A layperson describes a problem in everyday words. "
    "Reply with ONLY a JSON object, no explanation, in this exact shape:\n"
    '{"offences": ["2 to 5 names of offences or legal topics, in the words the statutes use"], '
    '"sections": [{"act": "PPC|CrPC|PECA|QSO|CNSA|JJSA", "section": "number"}], '
    '"query": "one short English search phrase in legal wording"}\n'
    "List at most 5 sections and only ones you are sure exist: PPC = Pakistan Penal Code 1860, CrPC = Code of Criminal "
    "Procedure 1898, PECA = Prevention of Electronic Crimes Act 2016, QSO = Qanun-e-Shahadat 1984 (evidence), "
    "CNSA = Control of Narcotic Substances Act 1997, JJSA = Juvenile Justice System Act 2018."
)


@dataclass
class Rewrite:
    query: str = ""
    offences: list[str] = field(default_factory=list)
    sections: list[tuple[str, str]] = field(default_factory=list)


def rewrite(question: str) -> Optional[Rewrite]:
    """Return the model's legal restatement of the question, or None when no model is available or it fails."""
    from app.services.agentic_rag import llm

    if not llm.available():
        return None
    try:
        text = llm.chat(
            [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question[:600]}],
            temperature=0.0, max_tokens=900, model=FAST_MODEL if llm.provider() == "groq" else None, retry=False, chain=False,
            client=httpx.Client(timeout=httpx.Timeout(connect=4.0, read=10.0, write=5.0, pool=3.0)),   # never keep the user waiting
        )
        match = re.search(r"\{.*\}", text, re.S)
        data = json.loads(match.group(0)) if match else {}
    except Exception as e:
        logger.info("query rewrite failed: %s", e)
        return None
    out = Rewrite(query=str(data.get("query") or "")[:200])
    out.offences = [str(o)[:60] for o in (data.get("offences") or []) if o][:5]
    for item in (data.get("sections") or [])[:5]:
        if not isinstance(item, dict):
            continue
        act = ACTS.get(str(item.get("act", "")).strip().lower())
        num = re.sub(r"[\s-]", "", str(item.get("section", ""))).upper()
        if act and re.fullmatch(r"\d{1,3}[A-Z]{0,2}", num):
            out.sections.append((act, num))
    return out if (out.query or out.offences or out.sections) else None
