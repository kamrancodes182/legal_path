"""Write and save answers for the most common questions so they appear instantly in the chat.

Run from the Backend folder (needs the books ingested and your API key in .env):
    python scripts/prewarm_answers.py            -> only questions that are not saved yet
    python scripts/prewarm_answers.py --force    -> write them all again (use after changing the prompt)
Answers are saved only when they come from the law books with high confidence. Saved answers are ignored
automatically when PROMPT_VERSION in answer_style.py changes.
"""

import logging
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

logging.disable(logging.INFO)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from app import models  # noqa: E402,F401
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.services.agentic_rag import agent, answer_cache, service  # noqa: E402

FAQ = [
    # English
    "What is the punishment for murder?",
    "What is the punishment for theft?",
    "What is the punishment for robbery?",
    "What is the punishment for rape?",
    "What is the punishment for kidnapping?",
    "What is the punishment for cheating and fraud?",
    "What is the punishment for defamation?",
    "What is the punishment for cyber stalking?",
    "What is the punishment for hacking someone's account?",
    "What is the punishment for possessing heroin?",
    "How do I register an FIR?",
    "What should I do if the police refuse to register my FIR?",
    "Can the police arrest me without a warrant?",
    "What is bail and when can it be granted?",
    "What is anticipatory bail?",
    "What is the difference between bailable and non-bailable offences?",
    "Is a confession to a police officer admissible in court?",
    "What is a cognizable offence?",
    "What can I do if someone is blackmailing me online?",
    "What can I do if someone issues a bounced cheque to me?",
    "What is qatl-e-amd?",
    "What does section 302 PPC say?",
    "What does section 379 PPC say?",
    "What does section 420 PPC say?",
    "What does section 154 CrPC say?",
    # Urdu
    "ایف آئی آر کیسے درج کروائیں؟",
    "چوری کی سزا کیا ہے؟",
    "قتل کی سزا کیا ہے؟",
    "ضمانت کیسے ملتی ہے؟",
]


def main() -> None:
    force = "--force" in sys.argv
    engine.echo = False
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    saved = skipped = 0
    try:
        for q in FAQ:
            if not force and answer_cache.lookup(db, q):
                skipped += 1
                print(f"  already saved: {q}")
                continue
            started = time.time()
            result = agent.run(db, q)
            if result.mode == "llm" and not result.used_web and result.confidence >= 0.7:
                answer_cache.save(db, q, service.to_response(result).model_dump(mode="json"))
                saved += 1
                print(f"  saved ({time.time() - started:.1f}s): {q}")
            else:
                print(f"  NOT saved (mode={result.mode}, confidence={result.confidence}): {q}")
            time.sleep(1.0)  # be gentle with the API's rate limit
    finally:
        db.close()
    print(f"\nDone: {saved} saved, {skipped} were already saved.")


if __name__ == "__main__":
    main()
