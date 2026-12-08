# Legal Path (Lawgic) — AI-powered legal assistant for Pakistan

Legal Path makes Pakistani law easier to understand. Ordinary people can ask legal questions in plain English or Urdu and get a friendly answer that cites the exact section of the law. They can also find verified lawyers, book appointments, draft legal documents and check inheritance shares. This is a final-year project (FYP).

> It gives general legal information, not legal advice. For a real case, speak to a lawyer.

## Features

| Area | What it does |
|------|--------------|
| **AI legal Q&A** | A chatbot that reads the Pakistani criminal-law books (PPC, CrPC, Qanun-e-Shahadat, PECA, narcotics, juvenile, anti-rape and zina laws) and answers in simple words with the section it used. If the books do not cover the question it searches the web. English and Urdu, voice input, ChatGPT-style streaming. |
| **Lawyer portal** | Lawyers register with a licence card (checked by OCR and approved by an admin), manage cases, appointments and client chat (text and voice messages). |
| **Client portal** | Find lawyers by city and speciality, book appointments, follow cases, message lawyers. |
| **Document generation** | Draft an FIR application, affidavit or legal notice and download it as PDF. |
| **Document analysis** | Upload a legal document and get a plain-language summary. |
| **Inheritance calculator** | Calculates legal shares of heirs. |
| **Institutions map** | Courts, police stations and legal-aid offices on a map. |
| **Admin dashboard** | Approves lawyers and monitors the platform. |

## How the chatbot works (agentic RAG)

```
question → understand (language, intent, section numbers)
        → hybrid search in the book database (embeddings + BM25)
        → grade the evidence → retry with a rewritten question if weak
        → web search only if the books have nothing useful
        → LLM writes a short, simple answer using ONLY the found sources
        → checks the answer against the sources → streams it to the user
```

Details are in [Backend/app/services/agentic_rag/README.md](Backend/app/services/agentic_rag/README.md).

## Tech stack

- **Frontend:** Next.js 16 (React 19), Tailwind CSS 4, Leaflet maps
- **Backend:** FastAPI, SQLAlchemy, JWT login, WebSockets for chat
- **Database:** SQLite for quick local runs, PostgreSQL supported (set `DATABASE_URL`)
- **AI:** sentence-transformers (`all-MiniLM-L6-v2`) for search, Groq-hosted open models for writing answers, RapidOCR for licence cards

## Project structure

```
Backend/     FastAPI app (app/), scripts for ingesting law books and seeding data
Frontend/    Next.js app (app/ pages, lib/api.js client)
RAG/         Research code for the earlier retrieval experiments
evaluation/  Scripts and datasets used to evaluate retrieval and answer quality
```

## Run it locally

You need Python 3.10+ and Node.js 20+.

### 1. Backend

```bash
cd Backend
python -m venv venv
venv\Scripts\activate            # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env           # Linux/macOS: cp .env.example .env  — then edit it
```

In `.env` set at least:

```
DATABASE_URL=sqlite:///./legal.db
GROQ_API_KEY=your_free_key_from_console.groq.com   # optional but recommended
JWT_SECRET_KEY=any-long-random-string
```

Add the law books (the PDFs are not in this repository for copyright reasons): put the Acts as PDF files in `Documents/fyp crminal law books/` at the repository root, then:

```bash
python scripts/ingest_criminal_books.py      # builds the searchable book database
python scripts/seed_institutions.py          # optional: courts / police stations
python scripts/make_admin.py                 # optional: create an admin account
uvicorn app.main:app --reload                # http://127.0.0.1:8000  (API docs at /docs)
```

### 2. Frontend

```bash
cd Frontend
npm install
npm run dev                                  # http://localhost:3000
```

The frontend talks to `http://localhost:8000` by default. Set `NEXT_PUBLIC_API_URL` to change it.

## Good questions to try

- "My neighbour is threatening to kill me, what can I do?"
- "What is the punishment for theft?"
- "How do I register an FIR?"
- "Can the police arrest me without a warrant?"
- "section 302 PPC" or an Urdu question

## Notes

- Never commit `.env`, the database or uploaded files; they are in `.gitignore`.
- The free Groq tier has per-minute limits. When a model is busy the app switches to another one automatically, and without any key it still answers by quoting the law text.

## License / disclaimer

Educational project. The law texts belong to their official publishers. Always verify with a qualified lawyer.
