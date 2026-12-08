# Agentic RAG over the criminal-law books

Answers questions from the PDFs in `Documents/fyp crminal law books` (Pakistan Penal Code, Code of Criminal
Procedure, Qanun-e-Shahadat, PECA 2016, Control of Narcotic Substances Act, Juvenile Justice System Act,
Anti-Rape Act, Offence of Zina Ordinance). When the books do not cover a question the agent searches the web.

## Pipeline

```
PDFs ──► ingest.py ──► chunks (section-aware) ──► embeddings (all-MiniLM-L6-v2) ──► database (rag_books, rag_chunks)
                                                                                         │
question ──► query.py (understand) ──► agent.py ──► store.py (hybrid search) ◄───────────┘
                                          │
                                          ├─ grade evidence ── good ──► answer from the books
                                          │                 └─ partial / poor ──► web.py (search + read pages)
                                          └─ write the answer (local LLM if running, else quote the sources)
```

| File | Job |
|------|-----|
| `ingest.py` | Reads each PDF, drops index pages, finds every section/article heading (longest increasing run of numbers, so stray numbers are ignored), cleans the text and splits long sections at clause boundaries (≤ 950 characters). Stores text + embedding per chunk. Re-running only processes new/changed books. |
| `embedder.py` | Sentence-embedding model (`all-MiniLM-L6-v2`, 384 dimensions, runs on CPU). |
| `store.py` | The vector store. Embeddings live in the `rag_chunks` table and are searched with one NumPy matrix product (cosine), fused with BM25 keyword scores by Reciprocal Rank Fusion. Understands exact section look-ups. |
| `query.py` | Language (Urdu keywords supported), intent (greeting / legal / off-topic), question type, named acts and sections ("section 302 PPC"), everyday-word → statute-word expansion ("murder" → "qatl-i-amd") and a map of common offences to their key sections. |
| `agent.py` | The loop: search the books → grade the evidence (similarity, keyword coverage, exact section) → reformulate and retry → fall back to the web when the books are not enough → write a grounded answer with numbered sources. Every decision is written to `steps`. |
| `web.py` | Web tool. Tries several providers in turn (ddgs, DuckDuckGo, Bing, Wikipedia, DuckDuckGo instant answers), drops results that are not about law, reads the best pages and ranks their passages against the question with the same embedding model. |
| `service.py` | Runs the agent for the API, saves question / answer / citations in `qa_interactions` and `qa_citations`, and warms the model up when the server starts. |

## Using it

```bash
cd Backend
python scripts/ingest_criminal_books.py             # once (≈ 5-8 min on CPU); add --force to rebuild
uvicorn app.main:app --reload
```

* `POST /rag/ask` `{ "query": "What is the punishment for theft?" }` – used by the chat page.
* `POST /ai/ask` `{ "question": "..." }` – same agent, simpler response.
* `GET  /rag/status` – books, passage count, whether web search and an LLM are available.

To add a book, drop the PDF into the books folder and run the ingest script again.

## Answer writing

* If **Ollama** is running with the model named in `OLLAMA_MODEL` (default `qwen2.5:1.5b`), the answer is written by the LLM from the numbered sources only.
* Otherwise the answer is **extractive**: it quotes the relevant statute text with its section number, so it is always grounded.

## Settings (environment variables)

`CRIMINAL_BOOKS_DIR`, `RAG_EMBEDDING_MODEL`, `RAG_WEB_ENABLED` (0 turns web search off), `RAG_WEB_TIMEOUT_SEC`.

## Limits

* The books are the source of truth; the web is a fallback and is labelled as possibly unofficial.
* The embedding model is English. Urdu questions are handled through a keyword glossary, not full translation.
* Statutes in the PDFs are as supplied; the system does not check whether a law has been amended since.
* This is legal information, not legal advice.
