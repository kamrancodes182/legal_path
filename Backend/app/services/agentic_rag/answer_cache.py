"""Saved answers: a question that was already answered well is answered instantly the next time.

Only answers that came from the law books with high confidence are saved (never web answers, which can go stale).
Matching is by the normalised question text, or by meaning (embedding similarity >= 0.95) for re-worded questions.
"""

from __future__ import annotations

import json
import logging
import re
import threading
from typing import Optional

import numpy as np
from sqlalchemy.orm import Session, undefer

from app import models
from app.services.agentic_rag import answer_style, embedder

logger = logging.getLogger(__name__)

SEMANTIC_THRESHOLD = 0.95
_lock = threading.Lock()
_semantic: Optional[tuple[np.ndarray, list[int], list[str]]] = None   # (matrix, cache ids, languages)


def normalise(question: str) -> str:
    q = re.sub(r"[^\w؀-ۿ\s]", " ", (question or "").lower())
    return re.sub(r"\s+", " ", q).strip()[:290]


def _language(question: str) -> str:
    return "ur" if answer_style.URDU_CHARS.search(question or "") else "en"


def _load_semantic(db: Session):
    global _semantic
    with _lock:
        if _semantic is None:
            rows = (
                db.query(models.RagAnswerCache)
                .options(undefer(models.RagAnswerCache.question_embedding))
                .filter(models.RagAnswerCache.version == answer_style.PROMPT_VERSION)
                .all()
            )
            rows = [r for r in rows if r.question_embedding]
            matrix = np.vstack([np.frombuffer(r.question_embedding, dtype=np.float32) for r in rows]) if rows else np.zeros((0, 384), np.float32)
            _semantic = (matrix, [r.cache_id for r in rows], [r.language for r in rows])
        return _semantic


def lookup(db: Session, question: str) -> Optional[dict]:
    """Return the saved response (a dict) for this question, or None."""
    key = normalise(question)
    if len(key) < 3:
        return None
    row = (
        db.query(models.RagAnswerCache)
        .filter(models.RagAnswerCache.cache_key == key, models.RagAnswerCache.version == answer_style.PROMPT_VERSION)
        .order_by(models.RagAnswerCache.cache_id.desc())
        .first()
    )
    if row is None:
        matrix, ids, langs = _load_semantic(db)
        if len(ids):
            sims = matrix @ embedder.embed_one(question)
            best = int(np.argmax(sims))
            if float(sims[best]) >= SEMANTIC_THRESHOLD and langs[best] == _language(question):
                row = db.get(models.RagAnswerCache, ids[best])
    if row is None:
        return None
    try:
        return json.loads(row.response_json)
    except ValueError:
        return None


def save(db: Session, question: str, response: dict) -> None:
    """Remember a good answer (called only for high-confidence answers written from the law books)."""
    key = normalise(question)
    if len(key) < 3:
        return
    global _semantic
    try:
        exists = (
            db.query(models.RagAnswerCache.cache_id)
            .filter(models.RagAnswerCache.cache_key == key, models.RagAnswerCache.version == answer_style.PROMPT_VERSION)
            .first()
        )
        if exists:
            return
        db.add(
            models.RagAnswerCache(
                cache_key=key, language=_language(question), question=question[:500],
                question_embedding=embedder.embed_one(question).tobytes(),
                response_json=json.dumps(response, ensure_ascii=False), version=answer_style.PROMPT_VERSION,
            )
        )
        db.commit()
        with _lock:
            _semantic = None  # rebuild the meaning index on next use
    except Exception:
        db.rollback()
        logger.exception("could not save the answer")
