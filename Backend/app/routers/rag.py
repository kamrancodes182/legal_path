import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import models, schemas
from app.deps import get_db
from app.routers.auth import get_current_user
from app.services.agentic_rag import service as agentic, settings as agentic_settings

router = APIRouter(prefix="/rag", tags=["rag"])


@router.post("/ask", response_model=schemas.RagAskResponse)
def rag_ask(
    req: schemas.RagAskRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Agentic RAG: search the criminal-law books, fall back to the web, answer with sources."""
    try:
        resp, _ = agentic.ask(db, current_user, req.query, session_id=req.session_id, top_k_context=req.top_k_context)
    except Exception:
        raise HTTPException(status_code=503, detail="AI service is currently unavailable") from None
    return resp


@router.post("/ask/stream")
def rag_ask_stream(req: schemas.RagAskRequest, current_user: models.User = Depends(get_current_user)):
    """Same as /rag/ask, but the answer is sent piece by piece (one JSON object per line) so the chat feels instant."""
    user_id = current_user.user_id

    def lines():
        for event in agentic.ask_stream(user_id, req.query, session_id=req.session_id, top_k_context=req.top_k_context):
            yield json.dumps(event, ensure_ascii=False) + chr(10)

    return StreamingResponse(
        lines(), media_type="application/x-ndjson", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )


@router.get("/status")
def rag_status(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """What the knowledge base holds (books, passages) and which tools the agent has."""
    books = db.query(models.RagBook).order_by(models.RagBook.book_id).all()
    from app.services.agentic_rag import llm as grok

    llm = grok.available()
    info = grok.describe()
    if not llm:
        try:
            from app.services import ollama_service

            llm = ollama_service.ollama_available()
            info = {"provider": "Ollama" if llm else None, "model": None}
        except Exception:
            llm = False
    return {
        "books": [
            {"short_name": b.short_name, "act": b.act_name, "pages": b.pages, "passages": b.chunk_count, "ingested_at": b.ingested_at}
            for b in books
        ],
        "passages": sum(b.chunk_count for b in books),
        "embedding_model": books[0].embedding_model if books else None,
        "web_search_enabled": agentic_settings.WEB_ENABLED,
        "llm_available": llm,
        "llm_provider": info.get("provider"),
        "llm_model": info.get("model"),
        "answer_mode": f"written by {info.get('provider')}" if llm else "extractive (quotes the sources); add XAI_API_KEY to Backend/.env for Grok",
    }
