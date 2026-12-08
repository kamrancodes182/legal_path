"""Re-embed every stored law passage (and plain-language alias) with the current embedding model.

Use this after changing RAG_EMBEDDING_MODEL (see app/services/agentic_rag/settings.py). It does not re-read the PDFs.
Run from the Backend folder:
    python scripts/reembed_chunks.py
    RAG_EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2 python scripts/reembed_chunks.py   (go back)
"""

import logging
import sys
import time
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
logging.disable(logging.INFO)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(BACKEND / ".env")

from sqlalchemy.orm import undefer  # noqa: E402

from app import models  # noqa: E402
from app.database import SessionLocal, engine  # noqa: E402
from app.services.agentic_rag import embedder, settings, store  # noqa: E402


def main() -> None:
    engine.echo = False
    db = SessionLocal()
    started = time.time()
    try:
        print(f"model: {settings.EMBEDDING_MODEL}", flush=True)
        books = {b.book_id: b for b in db.query(models.RagBook).all()}
        rows = db.query(models.RagChunk).options(undefer(models.RagChunk.embedding)).order_by(models.RagChunk.chunk_id).all()
        for i in range(0, len(rows), 128):
            chunk = rows[i:i + 128]
            texts = []
            for c in chunk:
                b = books[c.book_id]
                head = f"{b.short_name} {b.unit_label} {c.section_no}. {c.section_title}." if c.section_no and c.section_title else f"{b.short_name}."
                texts.append(f"{head} {c.text}")
            for c, v in zip(chunk, embedder.embed(texts)):
                c.embedding = v.tobytes()
            db.commit()
            print(f"  passages {min(i + 128, len(rows))}/{len(rows)}  {time.time() - started:.0f}s", flush=True)
        for b in books.values():
            b.embedding_model = settings.EMBEDDING_MODEL
        db.commit()

        aliases = db.query(models.RagAlias).options(undefer(models.RagAlias.embedding)).all()
        for i in range(0, len(aliases), 256):
            part = aliases[i:i + 256]
            for a, v in zip(part, embedder.embed([a.text for a in part])):
                a.embedding = v.tobytes()
            db.commit()
        print(f"aliases re-embedded: {len(aliases)}", flush=True)
        db.query(models.RagAnswerCache).delete()   # saved answers were matched with the old model
        db.commit()
        print(f"Done in {time.time() - started:.0f}s", flush=True)
    finally:
        store.invalidate()
        db.close()


if __name__ == "__main__":
    main()
