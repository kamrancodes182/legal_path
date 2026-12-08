"""Read the law books, split them into section-aware chunks, embed them and store them in the database."""

from __future__ import annotations

import hashlib
import logging
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

from sqlalchemy.orm import Session

from app import models
from app.services.agentic_rag import settings
from app.services.agentic_rag.settings import describe_book

logger = logging.getLogger(__name__)

_DOTS = re.compile(r"\.{5,}|(?:\. ){5,}")
_PAGE_ONLY = re.compile(r"^\s*(?:page\s*)?\d{1,4}\s*$", re.I)
_CHAPTER = re.compile(r"^\s*CHAPTER\s+([IVXLCDM]{1,7}[A-Z]?|\d{1,2})\b[\s.:\-–—]*(.*)$", re.I)
_AFTER = r"(?:(?=[A-Z“\"\[(])|$)"
_HEAD = re.compile(r"^[ 	]*(?:\d{0,3}\s?\[\s*[\"“]?)?(\d{1,3})\s?[-]?([A-Z]{1,2})?\s*\.\s*" + _AFTER)
# a footnote digit glued to the number, e.g. "1500. Punishment for defamation" is section 500
_HEAD_GLUED = re.compile(r"^[ 	]*(\d{3,5})\s?[-]?([A-Z]{1,2})?\s*\.\s*(?=[A-Z“\"\[(])")
_NUMBER_ONLY = re.compile(r"^\s*\d{1,3}[A-Z]?\s*\.\s*$")


@dataclass
class RawChunk:
    section_no: Optional[str]
    title: Optional[str]
    chapter: Optional[str]
    page_start: int
    page_end: int
    part: int
    parts: int
    text: str


def extract_pages(path: Path) -> list[tuple[int, str]]:
    import fitz  # PyMuPDF

    doc = fitz.open(str(path))
    try:
        return [(i + 1, page.get_text("text") or "") for i, page in enumerate(doc)]
    finally:
        doc.close()


def _is_toc_page(text: str) -> bool:
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(lines) < 6:
        return False
    if sum(1 for ln in lines if _DOTS.search(ln)) / len(lines) >= 0.3:
        return True
    return sum(1 for ln in lines if _NUMBER_ONLY.match(ln)) / len(lines) >= 0.25


def _clean_pages(pages: list[tuple[int, str]]) -> list[tuple[int, list[str]]]:
    """Drop index pages, page numbers and running headers/footers."""
    kept = [(n, t) for n, t in pages if t.strip() and not _is_toc_page(t)]
    freq: Counter[str] = Counter()
    for _, t in kept:
        for ln in {l.strip() for l in t.splitlines() if l.strip()}:
            if len(ln) < 90:
                freq[ln] += 1
    limit = max(8, int(0.25 * max(1, len(kept))))
    out = []
    for n, t in kept:
        lines = []
        for ln in t.splitlines():
            s = ln.strip()
            if not s or _PAGE_ONLY.match(s) or _DOTS.search(s) or (len(s) < 90 and freq[s] >= limit and not _HEAD.match(s)):
                continue
            lines.append(s)
        if lines:
            out.append((n, lines))
    return out


def _suffix_rank(s: Optional[str]) -> int:
    if not s:
        return 0
    r = 0
    for ch in s:
        r = r * 27 + (ord(ch) - 64)
    return r


def _parse_head(ln: str) -> list[tuple[int, str, int]]:
    """Possible (number, suffix, body_start) readings of a line that may start a section."""
    out = []
    m = _HEAD.match(ln)
    if m:
        out.append((int(m.group(1)), (m.group(2) or "").upper(), m.end()))
    g = _HEAD_GLUED.match(ln)
    if g:
        digits = g.group(1)
        for cut in (1, 2):
            rest = digits[cut:]
            if 1 <= len(rest) <= 3 and rest[0] != "0":
                out.append((int(rest), (g.group(2) or "").upper(), g.end()))
    return out


def _accepted_headings(candidates: list[tuple[int, int, int]]) -> dict[int, int]:
    """Pick the longest strictly increasing run of section numbers.

    candidates: (position, number, suffix_rank) in position order. Stray numbered lines (tables,
    footnotes, front matter) do not fit the run and are ignored. On ties the later occurrence wins,
    which is the real section rather than an index entry. Returns {position: candidate index}.
    """
    n = len(candidates)
    if not n:
        return {}
    keys = [(c[1], c[2]) for c in candidates]
    best = [1] * n
    prev = [-1] * n
    for i in range(n):
        for j in range(i):
            if candidates[j][0] < candidates[i][0] and keys[j] < keys[i] and best[j] + 1 >= best[i]:
                if best[j] + 1 > best[i] or j > prev[i]:
                    best[i], prev[i] = best[j] + 1, j
    end = max(range(n), key=lambda i: (best[i], i))
    chosen: dict[int, int] = {}
    while end != -1:
        chosen[candidates[end][0]] = end
        end = prev[end]
    return chosen


def _split_sections(pages: list[tuple[int, list[str]]]) -> tuple[list[dict], str]:
    """Return (sections, preamble). Each section: {no, title, chapter, page_start, page_end, lines}."""
    flat = [(pno, ln) for pno, lines in pages for ln in lines]
    candidates: list[tuple[int, int, int]] = []
    readings: list[tuple[int, str, int]] = []
    for pos, (_, ln) in enumerate(flat):
        for num, suffix, body_start in _parse_head(ln):
            candidates.append((pos, num, _suffix_rank(suffix)))
            readings.append((num, suffix, body_start))
    accepted = _accepted_headings(candidates)

    sections: list[dict] = []
    pre: list[str] = []
    cur: Optional[dict] = None
    chapter: Optional[str] = None
    prev_line_chapter = False

    for pos, (page_no, ln) in enumerate(flat):
        if pos not in accepted:
            cm = _CHAPTER.match(ln)
            if cm and (cm.group(2) == "" or cm.group(2).isupper() or len(cm.group(2)) < 120):
                title = cm.group(2).strip()
                nxt = flat[pos + 1][1] if pos + 1 < len(flat) else ""
                if not title and nxt.isupper():
                    title = nxt.strip()
                chapter = f"Chapter {cm.group(1).upper()}" + (f" — {title.title()}" if title else "")
                prev_line_chapter = True
                if cur:
                    cur["page_end"] = page_no
                continue
            if prev_line_chapter and ln.isupper() and len(ln) < 120:
                prev_line_chapter = False
                if chapter and "—" not in chapter:
                    chapter += f" — {ln.title()}"
                continue
            prev_line_chapter = False
            if cur is not None:
                cur["lines"].append(ln)
                cur["page_end"] = page_no
            else:
                pre.append(ln)
            continue

        prev_line_chapter = False
        num, suffix, body_start = readings[accepted[pos]]
        if cur:
            sections.append(cur)
        cur = {
            "no": f"{num}{suffix}",
            "chapter": chapter,
            "page_start": page_no,
            "page_end": page_no,
            "lines": [ln[body_start:].strip()],
        }
    if cur:
        sections.append(cur)
    return sections, " ".join(pre)


_KEEP_BREAK = re.compile(r"\n(?=\s*(?:\(\w{1,4}\)|Illustrations?\b|Explanations?\b|Exceptions?\b|Provided\b|Note\b|\d{1,2}\.\s))")


def _flow(text: str) -> str:
    """Join hard-wrapped lines but keep clause breaks such as (a), (1) and Illustration."""
    text = text.replace("\r", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)
    marker = "\u0001"
    text = _KEEP_BREAK.sub(marker, text)
    text = re.sub(r"\s*\n\s*", " ", text)
    text = text.replace(marker, "\n")
    return re.sub(r"[ \t]{2,}", " ", text).strip()


_TITLE = re.compile(r"^(.{3,170}?)(?:\.\s*[—–_\u00ad-]+\s*|\.\s+(?=[A-Z“\"(\[])|\.$)", re.S)

# The PDF prints the opening words of a few sections out of order, e.g. section 302 of the PPC reads
# "Punishment of qatl-e-amd. of this Chapter be Whoever commits qatl-e-amd shall, subject to the provisions (a) ...".
_GLITCH = re.compile(r"^(?P<title>[^.]{3,120}\.)\s+(?P<tail>of this Chapter be)\s+(?P<rest>Whoever .{3,200}?(?:subject to the provisions))\s*(?=\(a\))")


def _repair(flowed: str) -> str:
    m = _GLITCH.match(flowed)
    if m:
        return f"{m.group('title')} {m.group('rest')} {m.group('tail')}:\n" + flowed[m.end():]
    return flowed


def _drop_case_law(flowed: str) -> str:
    """Some books carry case-law digests ("Citation Name : 2023 PCrLJ ...") after a section; they are not statute text."""
    return re.split(r"\bCitation Name\s*:", flowed)[0].strip()


def _title_and_body(flowed: str) -> tuple[str, str]:
    m = _TITLE.match(flowed)
    if m:
        title = m.group(1).strip(" .—–-_")
        body = flowed[m.end():].strip()
        if len(title) > 110:  # runaway title: keep the first sentence only
            first = title.split(".")[0].strip()
            title = first if len(first) >= 3 else title[:100]
        return title, body
    return flowed[:80].strip(), flowed


def _split_long(text: str, limit: int) -> list[str]:
    """Split on clause / sentence boundaries into pieces of at most `limit` characters."""
    if len(text) <= limit:
        return [text]
    units = re.split(r"(?<=[.;:])\s+(?=[A-Z(“\"])|\n", text)
    pieces, cur = [], ""
    for u in units:
        u = u.strip()
        if not u:
            continue
        while len(u) > limit:  # one huge sentence: hard split on a space
            cut = u.rfind(" ", 0, limit)
            cut = cut if cut > limit // 2 else limit
            if cur:
                pieces.append(cur)
                cur = ""
            pieces.append(u[:cut].strip())
            u = u[cut:].strip()
        if len(cur) + len(u) + 1 <= limit:
            cur = f"{cur} {u}".strip()
        else:
            if cur:
                pieces.append(cur)
            cur = u
    if cur:
        pieces.append(cur)
    if len(pieces) > 1 and len(pieces[-1]) < settings.MIN_CHUNK_CHARS:
        tail = pieces.pop()
        pieces[-1] = f"{pieces[-1]} {tail}"
    return pieces


def build_chunks(pages: list[tuple[int, str]]) -> list[RawChunk]:
    cleaned = _clean_pages(pages)
    sections, pre = _split_sections(cleaned)
    chunks: list[RawChunk] = []

    if len(sections) < 5:  # unusual layout: fall back to plain overlapping windows
        full = _flow("\n".join("\n".join(lines) for _, lines in cleaned))
        step = settings.MAX_CHUNK_CHARS - 150
        pos, n = 0, 0
        while pos < len(full):
            piece = full[pos: pos + settings.MAX_CHUNK_CHARS]
            n += 1
            chunks.append(RawChunk(None, None, None, cleaned[0][0] if cleaned else 1, cleaned[-1][0] if cleaned else 1, n, 0, piece))
            pos += step
        total = len(chunks)
        for c in chunks:
            c.parts = total
        return chunks

    pre_text = _flow(pre)
    if len(pre_text) > 150:
        for i, piece in enumerate(_split_long(pre_text[:4000], settings.MAX_CHUNK_CHARS), 1):
            chunks.append(RawChunk("Preamble", "Preamble and long title", None, cleaned[0][0], cleaned[0][0], i, 1, piece))

    for s in sections:
        flowed = _repair(_drop_case_law(_flow("\n".join(s["lines"]))))
        if len(flowed) < 25:
            continue
        title, body = _title_and_body(flowed)
        if len(body) < 25 and re.search(r"omitted|repealed|\[\s*\]", flowed, re.I):
            continue
        pieces = _split_long(body or flowed, settings.MAX_CHUNK_CHARS - len(title) - 40)
        for i, piece in enumerate(pieces, 1):
            chunks.append(RawChunk(s["no"], title, s["chapter"], s["page_start"], s["page_end"], i, len(pieces), piece))
    return chunks


def embed_text(short: str, unit: str, c: RawChunk) -> str:
    head = f"{short} {unit} {c.section_no}. {c.title}." if c.section_no and c.title else f"{short}."
    return f"{head} {c.text}"


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def ingest_books(
    db: Session,
    books_dir: Optional[Path] = None,
    force: bool = False,
    progress: Callable[[str], None] = lambda m: None,
    only: Optional[list[str]] = None,
) -> dict:
    """Embed every PDF in the books folder into the database. Unchanged books are skipped."""
    from app.services.agentic_rag import embedder, store

    folder = Path(books_dir) if books_dir else settings.BOOKS_DIR
    if not folder.exists():
        raise FileNotFoundError(f"Books folder not found: {folder}")
    summary = {"books": 0, "skipped": 0, "chunks": 0, "folder": str(folder)}

    for pdf in sorted(folder.glob("*.pdf")):
        if only and not any(o.lower() in pdf.name.lower() for o in only):
            continue
        digest = _sha256(pdf)
        act, short, unit = describe_book(pdf.name)
        existing = db.query(models.RagBook).filter(models.RagBook.file_name == pdf.name).first()
        if existing and existing.file_hash == digest and existing.embedding_model == settings.EMBEDDING_MODEL and not force:
            summary["skipped"] += 1
            progress(f"skip   {short:14} (already in database, {existing.chunk_count} chunks)")
            continue
        if existing:
            db.delete(existing)
            db.commit()

        pages = extract_pages(pdf)
        chunks = build_chunks(pages)
        progress(f"read   {short:14} {len(pages)} pages -> {len(chunks)} chunks; embedding...")
        vectors = embedder.embed([embed_text(short, unit, c) for c in chunks])

        book = models.RagBook(
            file_name=pdf.name, file_hash=digest, act_name=act, short_name=short, unit_label=unit,
            pages=len(pages), chunk_count=len(chunks), embedding_model=settings.EMBEDDING_MODEL,
        )
        db.add(book)
        db.flush()
        db.bulk_save_objects(
            [
                models.RagChunk(
                    book_id=book.book_id, ordinal=i, section_no=c.section_no, section_title=c.title, chapter=c.chapter,
                    page_start=c.page_start, page_end=c.page_end, part=c.part, parts=c.parts, text=c.text,
                    embedding=vectors[i].tobytes(),
                )
                for i, c in enumerate(chunks)
            ]
        )
        db.commit()
        summary["books"] += 1
        summary["chunks"] += len(chunks)
        progress(f"stored {short:14} {len(chunks)} chunks in the database")

    store.invalidate()
    return summary
