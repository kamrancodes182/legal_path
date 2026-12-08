"""Build the plain-language ("wording") index: how ordinary people describe the situations each section covers.

Why: the statutes are written in legal language, but people ask in everyday words ("someone is following me",
"my boss touched me"). For every section this script stores
  * its title, and
  * about 8 short messages a normal person might type (simple English, Roman Urdu and Urdu),
each with its own embedding in the vector database. A casual question then lands on the right section.

Run from the Backend folder (needs the books ingested and your API key in .env):
    python scripts/build_aliases.py                 -> titles + AI-written questions for every section (resumes where it stopped)
    python scripts/build_aliases.py --titles-only   -> only the instant title entries
    python scripts/build_aliases.py --limit 60      -> stop after 60 sections (most important first)
    python scripts/build_aliases.py --reembed       -> recompute all embeddings (after changing the embedding model)
"""

import json
import logging
import re
import sys
import time
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
logging.disable(logging.INFO)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(BACKEND / ".env")

import httpx  # noqa: E402
from sqlalchemy import func  # noqa: E402
from sqlalchemy.orm import undefer  # noqa: E402

from app import models  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.services.agentic_rag import embedder, llm, store  # noqa: E402

BATCH = 6
PER_SECTION = 6
WORKERS = 3   # model calls at the same time

SYSTEM = (
    "You help build a search index for Pakistani law. For each numbered section below, write {n} different short messages "
    "that ordinary people (many with little education) might type or say when their real-life situation falls under that "
    "section. Describe the PERSON'S SITUATION or QUESTION in everyday words, not legal words, for example "
    "\"someone keeps calling me and sending bad messages\" or \"what happens if I hit someone\". "
    "Mix: {en} in simple English and {ur} in Urdu script. "
    "Each message must be 4 to 18 words. Do not mention section numbers. "
    "Reply with ONLY a JSON object that maps each section id to its list of messages, like "
    '{{"1": ["...", "..."], "2": ["..."]}}.'
).format(n=PER_SECTION, en=4, ro=0, ur=2)

KEY_CRPC = {"22A", "22B", "46", "50", "51", "54", "60", "61", "154", "155", "156", "157", "161", "164", "167", "173", "496", "497", "498", "498A", "561A"}
KEY_QSO = {"17", "37", "38", "39", "40", "46", "129"}


def priority(book: str, no: str) -> int:
    m = re.match(r"\d+", no or "")
    n = int(m.group()) if m else 0
    if book == "PECA":
        return 0
    if book in ("Anti-Rape Act", "Zina Ordinance", "JJSA"):
        return 1
    if book == "CNSA" and n <= 14:
        return 1
    if book == "PPC" and (299 <= n <= 511 or n in (34, 107, 109, 120) or 96 <= n <= 106 or 120 <= n <= 124):
        return 2
    if book == "CrPC" and no in KEY_CRPC:
        return 2
    if book == "QSO" and no in KEY_QSO:
        return 3
    return {"PPC": 4, "CrPC": 5, "CNSA": 5, "QSO": 6}.get(book, 6)


def clean_text(text: str, limit: int = 380) -> str:
    text = re.sub(r"\s+", " ", re.sub(r"\d{1,2}\[|\]", "", text or "")).strip()
    return text[:limit]


def sections(db):
    """Distinct sections with a title and a short text snippet, most important first."""
    rows = (
        db.query(models.RagChunk, models.RagBook)
        .join(models.RagBook, models.RagBook.book_id == models.RagChunk.book_id)
        .filter(models.RagChunk.section_no.isnot(None), models.RagChunk.part == 1)
        .all()
    )
    out = []
    for c, b in rows:
        if c.section_no == "Preamble" or not c.section_title:
            continue
        if re.match(r"(short title|definitions?|interpretation|extent|commencement|application|repeal|savings?|power to make rules)", c.section_title.strip(), re.I) or c.section_no in ("1", "2") and b.short_name not in ("PPC", "CrPC"):
            continue   # definitions and housekeeping sections are rarely what a person is asking about
        title = c.section_title.strip()
        if title.startswith("[") or re.search(r"\bRep\.\b|omitted|repealed", title, re.I) or len(c.text) < 40:
            continue
        out.append({"book_id": b.book_id, "book": b.short_name, "act": b.act_name, "no": c.section_no, "title": title, "snippet": clean_text(c.text)})
    out.sort(key=lambda s: (priority(s["book"], s["no"]), s["book"], int(re.match(r"\d+", s["no"]).group() if re.match(r"\d+", s["no"]) else 0)))
    return out


def add_aliases(db, sec: dict, kind: str, texts: list[str]) -> int:
    existing = {t for (t,) in db.query(models.RagAlias.text).filter(models.RagAlias.book_id == sec["book_id"], models.RagAlias.section_no == sec["no"]).all()}
    fresh = []
    for t in texts:
        t = re.sub(r"\s+", " ", str(t)).strip(" \"'")
        if 4 <= len(t) <= 160 and t not in existing and t not in fresh:
            fresh.append(t)
    if not fresh:
        return 0
    vecs = embedder.embed(fresh)
    db.add_all(
        models.RagAlias(book_id=sec["book_id"], section_no=sec["no"], kind=kind, text=t, embedding=vecs[i].tobytes())
        for i, t in enumerate(fresh)
    )
    db.commit()
    return len(fresh)


def ask_model(batch: list[dict]) -> dict:
    listing = "\n\n".join(
        f'id {i + 1}: {s["act"]}, section {s["no"]} - {s["title"]}\n{s["snippet"]}' for i, s in enumerate(batch)
    )
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": listing}]
    last_error = None
    for attempt in range(4):
        try:
            text = llm.chat(
                messages, temperature=0.3, max_tokens=4500, model="openai/gpt-oss-20b" if llm.provider() == "groq" else None,
                client=httpx.Client(timeout=httpx.Timeout(connect=6.0, read=90.0, write=10.0, pool=5.0)),
            )
            m = re.search(r"\{.*\}", text, re.S)
            if m:
                return json.loads(m.group(0))
            last_error = "empty reply"
        except Exception as e:  # rate limit, dropped connection, bad JSON: wait and try again
            last_error = f"{type(e).__name__}: {str(e)[:60]}"
        time.sleep(8 * (attempt + 1))
    print(f"   gave up on this batch ({last_error})", flush=True)
    return {}


def main() -> None:
    engine.echo = False
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    try:
        if "--reembed" in sys.argv:
            rows = db.query(models.RagAlias).options(undefer(models.RagAlias.embedding)).all()
            for i in range(0, len(rows), 128):
                chunk = rows[i:i + 128]
                vecs = embedder.embed([r.text for r in chunk])
                for r, v in zip(chunk, vecs):
                    r.embedding = v.tobytes()
                db.commit()
            print(f"re-embedded {len(rows)} aliases")
            store.invalidate()
            return

        all_sections = sections(db)
        print(f"{len(all_sections)} sections in the books", flush=True)

        added = 0
        for sec in all_sections:   # 1. titles: instant
            if not db.query(models.RagAlias.alias_id).filter(models.RagAlias.book_id == sec["book_id"], models.RagAlias.section_no == sec["no"], models.RagAlias.kind == "title").first():
                added += add_aliases(db, sec, "title", [sec["title"]])
        print(f"title entries added: {added}", flush=True)
        if "--titles-only" in sys.argv:
            return

        done = {(b, n) for b, n in db.query(models.RagAlias.book_id, models.RagAlias.section_no).filter(models.RagAlias.kind == "question").distinct().all()}
        todo = [s for s in all_sections if (s["book_id"], s["no"]) not in done]
        if limit:
            todo = todo[:limit]
        print(f"{len(todo)} sections still need AI-written questions", flush=True)
        total, started = 0, time.time()
        from concurrent.futures import ThreadPoolExecutor

        step = BATCH * WORKERS
        for i in range(0, len(todo), step):
            batches = [todo[j:j + BATCH] for j in range(i, min(i + step, len(todo)), BATCH)]
            with ThreadPoolExecutor(max_workers=WORKERS) as pool:
                answers = list(pool.map(ask_model, batches))
            n = 0
            for batch, data in zip(batches, answers):
                for j, sec in enumerate(batch):
                    msgs = data.get(str(j + 1)) or data.get(f"id {j + 1}") or []
                    if isinstance(msgs, list):
                        n += add_aliases(db, sec, "question", [m for m in msgs if isinstance(m, str)])
            total += n
            first = batches[0][0]
            print(f"[{min(i + step, len(todo))}/{len(todo)}] +{n} questions (from {first['book']} {first['no']}...) {time.time() - started:.0f}s", flush=True)
            time.sleep(1.0)
        print(f"\nDone: {total} questions added.", flush=True)
    finally:
        store.invalidate()
        db.close()


if __name__ == "__main__":
    main()
