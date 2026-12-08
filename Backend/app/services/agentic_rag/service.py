"""Glue between the API routes and the agent: run it, save the chat to the database, shape the response."""

from __future__ import annotations

import logging
import threading
import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app import models, schemas
from app.services.agentic_rag import agent, embedder, settings, store

logger = logging.getLogger(__name__)


def _sources(result: agent.AgentResult) -> list[schemas.RagSourceOut]:
    out = []
    for i, ev in enumerate(result.evidences, 1):
        full = ev.text if ev.kind == "book" else f"{ev.text}\n\nSource: {ev.url}"
        out.append(
            schemas.RagSourceOut(
                source_index=i,
                act_name=ev.title,
                section_number=ev.section_no,
                section_title=ev.section_title,
                page_numbers=list(ev.pages) if ev.pages and ev.pages[0] else None,
                chunk_type="book" if ev.kind == "book" else "web",
                object_id=ev.object_id,
                source_reference=ev.reference,
                excerpt_text=(ev.text[:300] + ("..." if len(ev.text) > 300 else "")),
                full_source_text=full,
            )
        )
    return out


def to_response(result: agent.AgentResult) -> schemas.RagAskResponse:
    sources = _sources(result)
    used = [s for s in sources if s.source_index in result.used]
    return schemas.RagAskResponse(
        answer=result.answer,
        insufficient_context=result.insufficient,
        low_retrieval_confidence=result.label == "low",
        output_language=result.language,
        used_source_indexes=result.used,
        used_source_ids=[s.object_id for s in used if s.object_id],
        confidence_score=result.confidence,
        confidence_label=result.label,
        sources=used or sources,
        retrieved_sources=[],
        retrieved_chunks=[],
        retrieval_meta={
            "engine": "agentic-rag",
            "answer_mode": result.mode,
            "used_web_search": result.used_web,
            "steps": result.steps,
            "knowledge_base": "criminal law books",
        },
    )


def ask(
    db: Session,
    user: models.User,
    question: str,
    session_id: Optional[str] = None,
    top_k_context: int = settings.TOP_K_DEFAULT,
) -> tuple[schemas.RagAskResponse, models.QAInteraction]:
    """Answer one question with the agent and store the exchange (question, answer, citations)."""
    qa = models.QAInteraction(
        user_id=user.user_id,
        question=question,
        language="en",
        status="pending",
        session_id=session_id or str(uuid.uuid4()),
    )
    db.add(qa)
    db.commit()  # keep the question even if answering fails
    db.refresh(qa)
    try:
        result = agent.run(db, question, top_k_context=top_k_context)
    except Exception:
        logger.exception("agentic RAG failed")
        qa.status = "failed"
        db.commit()
        raise

    resp = to_response(result)
    qa.answer = result.answer
    qa.language = result.language
    qa.status = "answered"
    for s in resp.sources:
        db.add(
            models.QACitation(
                qa_id=qa.qa_id,
                source_title=s.act_name,
                citation_ref=s.source_reference,
                snippet_text=s.excerpt_text,
            )
        )
    db.commit()
    db.refresh(qa)
    return resp, qa


def _save_exchange(db: Session, qa: models.QAInteraction, answer: str, language: str, sources: list) -> None:
    qa.answer = answer
    qa.language = language
    qa.status = "answered"
    for src in sources:
        db.add(models.QACitation(qa_id=qa.qa_id, source_title=src["act_name"], citation_ref=src["source_reference"], snippet_text=src["excerpt_text"]))
    db.commit()


def ask_stream(user_id: int, question: str, session_id: Optional[str] = None, top_k_context: int = settings.TOP_K_DEFAULT):
    """Like ask(), but yields events (dicts) while the answer is being prepared and written:
    start, status, [instant saved answer] | meta, quick, delta..., final."""
    from app.database import SessionLocal
    from app.services.agentic_rag import answer_cache

    db = SessionLocal()  # own session: the request's session is closed before a streamed response finishes
    try:
        qa = models.QAInteraction(
            user_id=user_id, question=question, language="en", status="pending", session_id=session_id or str(uuid.uuid4())
        )
        db.add(qa)
        db.commit()
        db.refresh(qa)
        yield {"type": "start", "session_id": qa.session_id, "qa_id": qa.qa_id}
        yield {"type": "status", "text": "🔎 Searching the law books…"}
        try:
            saved = answer_cache.lookup(db, question)
            if saved:  # this question (or one with the same meaning) was answered before: show it at once
                saved.setdefault("retrieval_meta", {}).setdefault("steps", []).append("Answered instantly from a saved answer")
                _save_exchange(db, qa, saved["answer"], saved.get("output_language", "en"), saved.get("sources", []))
                yield {"type": "meta", "sources": saved.get("sources", [])}
                yield {"type": "final", "response": saved}
                return

            for kind, payload in agent.stream(db, question, top_k_context=top_k_context):
                if kind == "meta":
                    early = agent.AgentResult(answer="", evidences=payload.evidences, used=list(range(1, len(payload.evidences) + 1)))
                    yield {"type": "meta", "sources": [x.model_dump(mode="json") for x in _sources(early)]}
                elif kind == "quick":
                    yield {"type": "quick", "text": payload}
                elif kind == "delta":
                    yield {"type": "delta", "text": payload}
                else:
                    resp = to_response(payload).model_dump(mode="json")
                    _save_exchange(db, qa, payload.answer, payload.language, resp["sources"])
                    if payload.mode == "llm" and not payload.used_web and payload.confidence >= 0.7:
                        answer_cache.save(db, question, resp)
                    yield {"type": "final", "response": resp}
        except Exception:
            logger.exception("agentic RAG stream failed")
            db.rollback()
            qa.status = "failed"
            db.commit()
            yield {"type": "error", "message": "AI service is currently unavailable"}
    finally:
        db.close()


def warm_up_async() -> None:
    """At server start: add the books to the database if it is empty, then load the model and index."""

    def work() -> None:
        from app.database import SessionLocal

        db = SessionLocal()
        try:
            if db.query(models.RagBook).count() == 0 and settings.BOOKS_DIR.exists():
                from app.services.agentic_rag.ingest import ingest_books

                logger.warning("RAG knowledge base is empty - reading the law books now")
                ingest_books(db)
            store.get_store(db)
            embedder.warm_up()
            logger.warning("RAG ready: %d passages", store.get_store(db).size)
        except Exception:
            logger.exception("RAG warm-up failed")
        finally:
            db.close()

    threading.Thread(target=work, name="rag-warmup", daemon=True).start()
