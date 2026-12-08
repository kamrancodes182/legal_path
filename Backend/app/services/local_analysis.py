"""Rule-based document analysis that needs no AI model.

Used when Ollama is not running, so document analysis always works: it detects the document
type, pulls out parties, dates, amounts, references and clauses, flags risky wording and writes
a plain-language summary. It reads the text only; it is not legal advice.
"""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

# (label, keywords) - first column is what the user sees
_TYPES: list[tuple[str, list[str]]] = [
    ("Tenancy / Rent Agreement", ["tenant", "landlord", "rent", "tenancy", "lessor", "lessee", "premises", "کرایہ", "کرایہ دار", "مالک مکان"]),
    ("First Information Report (FIR)", ["first information report", "fir no", "police station", "complainant", "accused", "section 154", "ایف آئی آر", "تھانہ", "مدعی"]),
    ("Affidavit", ["affidavit", "solemnly affirm", "deponent", "hereby state on oath", "حلف نامہ", "بیان حلفی"]),
    ("Power of Attorney", ["power of attorney", "attorney", "principal", "authorise", "authorize", "مختار نامہ", "وکالت نامہ"]),
    ("Sale / Property Deed", ["sale deed", "vendor", "vendee", "purchaser", "transfer of property", "sale consideration", "registry", "بیع نامہ", "فروخت"]),
    ("Divorce / Talaq Document", ["talaq", "divorce", "khula", "iddat", "dower", "haq mehr", "طلاق", "خلع", "حق مہر"]),
    ("Nikah Nama / Marriage Contract", ["nikah", "nikahnama", "bride", "groom", "mehr", "نکاح نامہ", "دلہن"]),
    ("Legal Notice", ["legal notice", "under instructions", "failing which", "notice is hereby", "قانونی نوٹس"]),
    ("Court Order / Judgment", ["judgment", "order sheet", "petitioner", "respondent", "hon'ble", "honourable court", "writ petition", "bail", "عدالت", "فیصلہ"]),
    ("Employment Contract", ["employee", "employer", "salary", "probation", "designation", "employment", "notice period", "ملازمت", "تنخواہ"]),
    ("Service / Business Contract", ["agreement", "party of the first part", "services", "deliverables", "scope of work", "contractor", "ٹھیکہ", "معاہدہ"]),
    ("Partnership Deed", ["partnership", "partners", "profit and loss", "capital contribution", "شراکت"]),
    ("Loan / Promissory Note", ["loan", "borrower", "lender", "promissory", "repay", "installment", "interest", "قرض"]),
]

_RISKS: list[tuple[str, str, str]] = [
    (r"\b(penalt(y|ies)|liquidated damages|fine of)\b", "Penalty clause", "The document sets penalties. Check the amounts and when they apply."),
    (r"\b(forfeit|forfeiture|non[- ]refundable)\b", "Forfeiture / non-refundable payment", "Money may be lost if conditions are not met. Confirm the conditions are fair."),
    (r"\b(terminat(e|ed|ion)|cancel(led|lation)?)\b", "Termination terms", "Check who can end the agreement, with how much notice, and what happens then."),
    (r"\b(indemnif(y|ies|ication)|hold harmless)\b", "Indemnity", "One party may have to cover the other's losses. Understand the limit of that liability."),
    (r"\b(arbitrat(ion|or)|jurisdiction of|courts? of)\b", "Dispute resolution / jurisdiction", "Disputes are sent to a set forum. Make sure it is convenient and acceptable."),
    (r"\b(irrevocabl(e|y)|sole discretion|absolute discretion)\b", "One-sided rights", "Words like 'irrevocable' or 'sole discretion' give one side strong control."),
    (r"\b(interest|mark[- ]?up|late fee|surcharge)\b", "Interest / late charges", "Extra charges apply on late payment. Check the rate."),
    (r"\b(evict(ion)?|vacate|possession)\b", "Possession / eviction", "Review when and how possession can be taken back."),
    (r"\b(without notice|immediately|forthwith)\b", "Short or no notice", "Some actions can happen without notice. Check whether that is acceptable."),
    (r"\b(non[- ]compete|non[- ]disclosure|confidential(ity)?)\b", "Confidentiality / restrictions", "Restrictions may limit what you can do or say after signing."),
]

_MONEY = re.compile(r"(?:PKR|Rs\.?|Rupees|روپے)\s*[:.]?\s*([\d][\d,]*(?:\.\d+)?)(?:\s*/-)?|([\d][\d,]{2,})\s*(?:/-|rupees|PKR)", re.I)
_DATE = re.compile(
    r"\b(\d{1,2}[\s./-](?:\d{1,2}|Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[\s./,-]+\d{2,4}"
    r"|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4})\b",
    re.I,
)
_CNIC = re.compile(r"\b\d{5}-\d{7}-\d\b")
_SECTION = re.compile(r"\b(?:section|sec\.|s\.|article)\s+(\d+[A-Za-z]?(?:\(\d+\))?(?:\s*(?:,|and|/)\s*\d+[A-Za-z]?)*)(?:\s+(?:of\s+(?:the\s+)?)?([A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*){0,4}))?", re.I)
_PARTIES = re.compile(r"\bbetween\s+(.{3,90}?)\s+(?:and|&)\s+(.{3,90}?)(?:[,.;(\n]|\s+(?:residing|having|son|daughter|wife|r/o|hereinafter))", re.I | re.S)
_CLAUSE = re.compile(r"\b(shall|must|agrees? to|undertakes?|is obliged|will pay|shall pay|shall not|may not|liable)\b", re.I)
_STOP = set(
    "the a an and or of to in on for with by at from as is are was were be been this that these those it its which who whom shall will may can not no any all such "
    "hereby herein thereof thereto hereto said party parties agreement document between has have had under upon into than then them their his her he she they we our you your".split()
)


def _clean(text: str) -> str:
    text = re.sub(r"[_=.\-]{4,}", " ", text or "")  # blank lines on forms
    return re.sub(r"[ \t]+", " ", text.replace("\r", "")).strip()


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?۔])\s+|\n{2,}|\n(?=\s*(?:\d+[.)]|[A-Z][A-Z ]{3,}:?)\s)", text)
    return [re.sub(r"\s+", " ", p).strip() for p in parts if len(p.strip()) > 25]


def _detect_type(text: str) -> tuple[str, int]:
    low = text.lower()
    best, score = "General Legal Document", 0
    for label, words in _TYPES:
        s = sum(low.count(w.lower()) for w in words)
        if s > score:
            best, score = label, s
    return (best, score) if score >= 2 else ("General Legal Document", score)


def _uniq(items: list[str], limit: int) -> list[str]:
    seen, out = set(), []
    for i in items:
        k = i.lower().strip()
        if k and k not in seen:
            seen.add(k)
            out.append(i.strip())
        if len(out) >= limit:
            break
    return out


def _top_sentences(sentences: list[str], n: int) -> list[str]:
    words = Counter(w for s in sentences for w in re.findall(r"[a-zA-Z؀-ۿ]{3,}", s.lower()) if w not in _STOP)
    if not words:
        return sentences[:n]
    scored = []
    for i, s in enumerate(sentences):
        toks = [w for w in re.findall(r"[a-zA-Z؀-ۿ]{3,}", s.lower()) if w not in _STOP]
        if len(toks) < 4:
            continue
        score = sum(words[w] for w in toks) / (len(toks) ** 0.7)
        if _MONEY.search(s) or _DATE.search(s) or _CLAUSE.search(s):
            score *= 1.25
        if i < 3:
            score *= 1.2
        scored.append((score, i, s))
    top = sorted(scored, reverse=True)[:n]
    return [s for _, _, s in sorted(top, key=lambda t: t[1])]


def analyse_text(text: str) -> dict[str, Any]:
    """Return {document_type, summary, details} for the extracted text."""
    text = _clean(text)
    doc_type, _ = _detect_type(text)
    sentences = _sentences(text)

    parties = []
    m = _PARTIES.search(text[:4000])
    if m:
        parties = [re.sub(r"\s+", " ", g).strip(" ,.-") for g in m.groups()]
    amounts = _uniq([("Rs. " + (a or b)) for a, b in _MONEY.findall(text)], 8)
    dates = _uniq([d for d in _DATE.findall(text)], 8)
    cnics = _uniq(_CNIC.findall(text), 4)
    refs = _uniq(
        [(f"Section {a}" + (f" of {b.strip()}" if b else "")) for a, b in _SECTION.findall(text)], 8
    )
    clauses = [s for s in sentences if _CLAUSE.search(s)]
    clauses = [c if len(c) <= 260 else c[:257] + "..." for c in clauses[:6]]

    risks = []
    low = text.lower()
    for pattern, title, advice in _RISKS:
        hit = re.search(pattern, low)
        if hit:
            start = max(0, hit.start() - 70)
            context = re.sub(r"\s+", " ", text[start: hit.end() + 110]).strip()
            risks.append((title, advice, context))
    missing = []
    if doc_type not in ("General Legal Document", "First Information Report (FIR)", "Court Order / Judgment"):
        if not dates:
            missing.append("No date was found in the document.")
        if not re.search(r"\b(witness|witnesses|گواہ)\b", low):
            missing.append("No witnesses are mentioned; many Pakistani agreements need two witnesses.")
        if not re.search(r"\b(sign(ed|ature)?|thumb|دستخط)\b", low):
            missing.append("No signature block was found in the text.")
        if doc_type in ("Tenancy / Rent Agreement", "Sale / Property Deed", "Loan / Promissory Note") and "stamp" not in low:
            missing.append("Stamp paper is not mentioned. Check that the correct stamp duty was paid.")

    lines: list[str] = []
    word_count = len(re.findall(r"\S+", text))
    lines.append(f"This looks like a {doc_type.lower()} ({word_count:,} words).")
    if parties:
        lines.append(f"Parties: {parties[0]} and {parties[1]}.")
    clause_set = set(clauses)
    key = [k for k in _top_sentences(sentences, 8) if k not in clause_set and not re.search(r"signature|witness \d", k, re.I)][:4]
    if key:
        lines.append("\nMain points of the document:")
        lines.extend(f"- {k if len(k) <= 240 else k[:237] + '...'}" for k in key)
    facts = []
    if amounts:
        facts.append("Amounts: " + ", ".join(amounts))
    if dates:
        facts.append("Dates: " + ", ".join(dates))
    if refs:
        facts.append("Legal references: " + ", ".join(refs))
    if cnics:
        facts.append("CNIC numbers found: " + ", ".join(cnics))
    if facts:
        lines.append("\nKey details:")
        lines.extend(f"- {f}" for f in facts)
    if clauses:
        lines.append("\nObligations and conditions:")
        lines.extend(f"- {c}" for c in clauses)
    if risks:
        lines.append("\nPoints to check carefully:")
        lines.extend(f"- {t}: {a}" for t, a, _ in risks[:6])
    if missing:
        lines.append("\nPossible gaps:")
        lines.extend(f"- {g}" for g in missing)
    if not (key or facts or clauses):
        lines.append("\nVery little structured content could be read from this file. Check the scan quality.")

    return {
        "document_type": doc_type,
        "summary": "\n".join(lines),
        "details": {
            "parties": parties,
            "amounts": amounts,
            "dates": dates,
            "references": refs,
            "risks": [{"title": t, "advice": a, "excerpt": c} for t, a, c in risks],
            "gaps": missing,
        },
    }
