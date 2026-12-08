# app/routers/ai_qa.py
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.deps import get_db
from app.routers.auth import get_current_user
from app.services.agentic_rag import service as agentic

router = APIRouter(
    prefix="/ai",
    tags=["ai-qa"],
)


@router.post("/ask", response_model=schemas.AskAIResponse)
def ask_legal_question(
    req: schemas.AskAIRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Ask a legal question; answered by the agentic RAG over the criminal-law books (web search as fallback)."""
    try:
        resp, qa = agentic.ask(db, current_user, req.question, session_id=req.session_id)
    except Exception:
        raise HTTPException(status_code=503, detail="AI service is currently unavailable") from None
    citations = [
        schemas.CitationOut(source_title=s.act_name, citation_ref=s.source_reference, snippet_text=s.excerpt_text)
        for s in resp.sources
    ]
    return schemas.AskAIResponse(
        qa_id=qa.qa_id, question=qa.question, answer=qa.answer, language=qa.language, status=qa.status,
        session_id=qa.session_id, citations=citations, created_at=qa.created_at,
    )


@router.get("/history", response_model=List[schemas.AskAIResponse])
def get_my_qa_history(
    session_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = (
        db.query(models.QAInteraction)
        .filter(models.QAInteraction.user_id == current_user.user_id)
    )
    if session_id:
        query = query.filter(models.QAInteraction.session_id == session_id)

    interactions = query.order_by(models.QAInteraction.created_at.desc()).all()

    result = []
    for qa in interactions:
        citations = [
            schemas.CitationOut(
                source_title=c.source_title,
                citation_ref=c.citation_ref,
                snippet_text=c.snippet_text,
            )
            for c in qa.citations
        ]
        result.append(schemas.AskAIResponse(
            qa_id=qa.qa_id,
            question=qa.question,
            answer=qa.answer,
            language=qa.language,
            status=qa.status,
            session_id=qa.session_id,
            citations=citations,
            created_at=qa.created_at,
        ))
    return result


@router.get("/sessions")
def list_my_sessions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    rows = (
        db.query(
            models.QAInteraction.session_id,
            models.QAInteraction.question,
            models.QAInteraction.created_at,
        )
        .filter(models.QAInteraction.user_id == current_user.user_id)
        .order_by(models.QAInteraction.created_at.asc())
        .all()
    )
    seen: dict = {}
    for session_id, question, created_at in rows:
        if session_id not in seen:
            seen[session_id] = {"session_id": session_id, "title": question[:60], "created_at": created_at}

    return sorted(seen.values(), key=lambda x: x["created_at"], reverse=True)
