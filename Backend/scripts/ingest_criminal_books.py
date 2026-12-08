"""Read the criminal-law books, embed them and store them in the database (the RAG knowledge base).

Run from the Backend folder:
    python scripts/ingest_criminal_books.py            -> only new or changed books
    python scripts/ingest_criminal_books.py --force    -> rebuild everything
    python scripts/ingest_criminal_books.py --only penal,electronic --force   (just those books)
    python scripts/ingest_criminal_books.py --folder "D:/other/books"

The books live in <repo>/Documents/fyp crminal law books (or CRIMINAL_BOOKS_DIR). Drop another PDF
there and run this again to add it.
"""

import logging
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

logging.disable(logging.INFO)  # keep the console readable (SQLAlchemy echoes every statement)

from app import models  # noqa: E402,F401
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.services.agentic_rag.ingest import ingest_books  # noqa: E402


def main() -> None:
    force = "--force" in sys.argv
    folder = None
    if "--folder" in sys.argv:
        folder = Path(sys.argv[sys.argv.index("--folder") + 1])
    only = None
    if "--only" in sys.argv:
        only = [x.strip() for x in sys.argv[sys.argv.index("--only") + 1].split(",") if x.strip()]
    engine.echo = False
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    started = time.time()
    try:
        result = ingest_books(db, books_dir=folder, force=force, progress=print, only=only)
    finally:
        db.close()
    print(
        f"\nDone in {time.time() - started:.0f}s: {result['books']} book(s) added, "
        f"{result['skipped']} unchanged, {result['chunks']} passages stored from {result['folder']}"
    )


if __name__ == "__main__":
    main()
