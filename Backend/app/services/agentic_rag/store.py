"""Vector store over the `rag_chunks` table: dense (embedding) + keyword (BM25) hybrid search.

The embeddings live in the database. They are loaded into one NumPy matrix, so a cosine search over
the few thousand law-book passages is a single matrix product (milliseconds).
"""

from __future__ import annotations

import re
import threading
from dataclasses import dataclass, field
from typing import Optional

import numpy as np
from rank_bm25 import BM25Okapi
from sqlalchemy.orm import Session, undefer

from app import models
from app.services.agentic_rag import settings

_TOKEN = re.compile(r"[a-z0-9]+(?:['’-][a-z0-9]+)*")
_STOP = set(
    "a an and are as at be been by for from has have he her his in is it its of on or that the their them they this to was "
    "were which who whom will with shall may any such under upon whoever other than then there thereof said also not no "
    "what when where how why can could should would do does did if into out over about i you we".split()
)


def tokenize(text: str) -> list[str]:
    out = []
    for t in _TOKEN.findall((text or "").lower()):
        if t in _STOP:
            continue
        out.append(t)
        if t.endswith("s") and len(t) > 4:
            out.append(t[:-1])  # crude plural folding: offences -> offence
    return out


@dataclass
class Passage:
    chunk_id: int
    book: str          # short name, e.g. PPC
    act: str           # full act name
    unit: str          # Section | Article
    section_no: Optional[str]
    title: Optional[str]
    chapter: Optional[str]
    pages: tuple[int, int]
    part: int
    parts: int
    text: str
    dense: float = 0.0
    bm25: float = 0.0
    fused: float = 0.0
    boost: float = 0.0
    extra: dict = field(default_factory=dict)

    @property
    def reference(self) -> str:
        if self.section_no and self.section_no != "Preamble":
            ref = f"{self.act} — {self.unit} {self.section_no}"
            return f"{ref}: {self.title}" if self.title else ref
        return self.act


class VectorStore:
    def __init__(self) -> None:
        self.passages: list[Passage] = []
        self.matrix = np.zeros((0, 384), dtype=np.float32)
        self.bm25: Optional[BM25Okapi] = None
        self._by_section: dict[tuple[str, str], list[int]] = {}
        self._by_number: dict[str, list[int]] = {}
        self._tok: list[list[str]] = []
        self.alias_matrix = np.zeros((0, 384), dtype=np.float32)
        self.alias_meta: list[tuple[str, str, str, str]] = []   # (book short name, section no, kind, text)

    @property
    def size(self) -> int:
        return len(self.passages)

    def load(self, db: Session) -> "VectorStore":
        rows = (
            db.query(models.RagChunk, models.RagBook)
            .join(models.RagBook, models.RagBook.book_id == models.RagChunk.book_id)
            .options(undefer(models.RagChunk.embedding))
            .order_by(models.RagChunk.book_id, models.RagChunk.ordinal)
            .all()
        )
        passages, vecs = [], []
        for c, b in rows:
            if not c.embedding:
                continue
            passages.append(
                Passage(
                    chunk_id=c.chunk_id, book=b.short_name, act=b.act_name, unit=b.unit_label, section_no=c.section_no,
                    title=c.section_title, chapter=c.chapter, pages=(c.page_start or 0, c.page_end or 0),
                    part=c.part, parts=c.parts, text=c.text,
                )
            )
            vecs.append(np.frombuffer(c.embedding, dtype=np.float32))
        self._load_aliases(db)
        self.passages = passages
        self.matrix = np.vstack(vecs) if vecs else np.zeros((0, 384), dtype=np.float32)
        self._tok = [
            tokenize(f"{p.book} {p.act} {p.unit} {p.section_no or ''} {p.title or ''} {p.title or ''} {p.chapter or ''} {p.text}")
            for p in passages
        ]
        self.bm25 = BM25Okapi(self._tok) if self._tok else None
        self._by_section, self._by_number = {}, {}
        for i, p in enumerate(passages):
            if p.section_no:
                self._by_section.setdefault((p.book.lower(), p.section_no.lower()), []).append(i)
                self._by_number.setdefault(p.section_no.lower(), []).append(i)
        return self

    def _load_aliases(self, db: Session) -> None:
        rows = (
            db.query(models.RagAlias, models.RagBook.short_name)
            .join(models.RagBook, models.RagBook.book_id == models.RagAlias.book_id)
            .options(undefer(models.RagAlias.embedding))
            .all()
        )
        rows = [(a, b) for a, b in rows if a.embedding]
        self.alias_meta = [(b, a.section_no, a.kind, a.text) for a, b in rows]
        self.alias_matrix = (
            np.vstack([np.frombuffer(a.embedding, dtype=np.float32) for a, _ in rows]) if rows else np.zeros((0, 384), dtype=np.float32)
        )

    def alias_search(self, query_vec: np.ndarray, k: int = 10) -> list[tuple[str, str, float, str]]:
        """Best-matching plain-language aliases: (book, section number, similarity, alias text), one per section."""
        if not len(self.alias_meta):
            return []
        sims = self.alias_matrix @ query_vec.astype(np.float32)
        best: dict[tuple[str, str], tuple[float, str]] = {}
        for i in np.argsort(-sims)[: k * 6]:
            book, num, _, text = self.alias_meta[int(i)]
            key = (book, num)
            if key not in best:
                best[key] = (float(sims[int(i)]), text)
            if len(best) >= k:
                break
        return sorted(((b, n, s, t) for (b, n), (s, t) in best.items()), key=lambda x: -x[2])

    # ------------------------------------------------------------------ search
    def search(
        self,
        query_vec: np.ndarray,
        query_text: str,
        k: int = settings.TOP_K_DEFAULT,
        books: Optional[set[str]] = None,
        sections: Optional[list[tuple[Optional[str], str]]] = None,
    ) -> list[Passage]:
        """Hybrid search. `sections` is a list of (book short name or None, section number) the user named."""
        n = self.size
        if n == 0:
            return []
        dense = self.matrix @ query_vec.astype(np.float32)
        toks = tokenize(query_text)
        bm = np.array(self.bm25.get_scores(toks), dtype=np.float32) if (self.bm25 and toks) else np.zeros(n, dtype=np.float32)

        allowed = np.ones(n, dtype=bool)
        if books:
            wanted = {b.lower() for b in books}
            allowed = np.array([p.book.lower() in wanted for p in self.passages])

        def ranks(scores: np.ndarray) -> np.ndarray:
            order = np.argsort(-np.where(allowed, scores, -1e9))
            r = np.empty(n, dtype=np.float32)
            r[order] = np.arange(1, n + 1, dtype=np.float32)
            return r

        rr_d, rr_b = ranks(dense), ranks(bm)
        fused = settings.DENSE_WEIGHT / (settings.RRF_K + rr_d) + (settings.BM25_WEIGHT / (settings.RRF_K + rr_b) if toks else 0.0)

        boost = np.zeros(n, dtype=np.float32)
        for book, num in sections or []:
            idxs = self._by_section.get((book.lower(), num.lower()), []) if book else self._by_number.get(num.lower(), [])
            for i in idxs:
                boost[i] = max(boost[i], 1.0 if book else 0.5)
        fused = fused + boost * 0.05

        fused = np.where(allowed, fused, -1.0)
        top = np.argsort(-fused)[: max(k * 3, k)]
        bm_max = float(bm.max()) if bm.size and bm.max() > 0 else 1.0

        hits: list[Passage] = []
        seen_sections = set()
        for i in top:
            p = self.passages[int(i)]
            key = (p.book, p.section_no, p.part) if p.section_no else (p.book, p.chunk_id)
            if key in seen_sections:
                continue
            seen_sections.add(key)
            hit = Passage(**{**p.__dict__, "extra": {}})
            hit.dense, hit.bm25, hit.fused, hit.boost = float(dense[i]), float(bm[i] / bm_max), float(fused[i]), float(boost[i])
            hits.append(hit)
            if len(hits) >= k:
                break
        return hits

    def section_chunks(self, book: Optional[str], number: str) -> list[Passage]:
        idxs = self._by_section.get((book.lower(), number.lower()), []) if book else self._by_number.get(number.lower(), [])
        return [self.passages[i] for i in idxs]

    def section_hits(self, book: Optional[str], number: str, query_vec: np.ndarray) -> list[Passage]:
        """Passages of a section the user named, scored against the question, marked as exact matches."""
        idxs = self._by_section.get((book.lower(), number.lower()), []) if book else self._by_number.get(number.lower(), [])
        out = []
        for i in idxs:
            p = self.passages[i]
            hit = Passage(**{**p.__dict__, "extra": {}})
            hit.dense = float(self.matrix[i] @ query_vec.astype(np.float32))
            hit.boost = 1.0 if book else 0.5
            out.append(hit)
        return out

    def books(self) -> dict[str, str]:
        return {p.book: p.act for p in self.passages}


_store: Optional[VectorStore] = None
_lock = threading.Lock()


def invalidate() -> None:
    global _store
    with _lock:
        _store = None


def get_store(db: Session) -> VectorStore:
    global _store
    if _store is None:
        with _lock:
            if _store is None:
                _store = VectorStore().load(db)
    return _store
