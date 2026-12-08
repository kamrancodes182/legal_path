"""Settings and book catalogue for the agentic RAG system."""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[3]
REPO_ROOT = BACKEND_DIR.parent

# Folder with the criminal-law PDFs ("fyp crminal law books"); override with CRIMINAL_BOOKS_DIR
BOOKS_DIR = Path(
    os.environ.get("CRIMINAL_BOOKS_DIR", "") or (REPO_ROOT / "Documents" / "fyp crminal law books")
)

EMBEDDING_MODEL = os.environ.get("RAG_EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")

# chunking
MAX_CHUNK_CHARS = 950      # keeps a chunk inside the embedding model's 256-token window
MIN_CHUNK_CHARS = 120

# retrieval
DENSE_WEIGHT = 1.0
BM25_WEIGHT = 1.0
RRF_K = 60
TOP_K_DEFAULT = 6
MAX_AGENT_STEPS = 3

# grading thresholds (cosine similarity of the best passage) - tuned on test questions
DENSE_GOOD = 0.50
DENSE_OK = 0.47
COVERAGE_GOOD = 0.5

WEB_TIMEOUT_SEC = float(os.environ.get("RAG_WEB_TIMEOUT_SEC", "6"))
WEB_BUDGET_SEC = 5.0        # all search providers together
WEB_PAGE_BUDGET_SEC = 4.0   # reading the best pages
WEB_MAX_RESULTS = 5
WEB_FETCH_PAGES = 3
WEB_ENABLED = os.environ.get("RAG_WEB_ENABLED", "1").lower() not in ("0", "false", "no")
WEB_USER_AGENT = (
    "LegalPathBot/1.0 (educational final-year-project legal assistant; "
    "contact: legalpath-fyp@example.com) python-httpx"
)
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0 Safari/537.36"
)

# file-name keyword -> (act name, short name, unit label)
BOOK_CATALOGUE = [
    ("penal code", "Pakistan Penal Code, 1860", "PPC", "Section"),
    ("criminal procedure", "Code of Criminal Procedure, 1898", "CrPC", "Section"),
    ("qanun-e-shahadat", "Qanun-e-Shahadat Order, 1984", "QSO", "Article"),
    ("electronic crimes", "Prevention of Electronic Crimes Act, 2016", "PECA", "Section"),
    ("narcotic", "Control of Narcotic Substances Act, 1997", "CNSA", "Section"),
    ("juvenile", "Juvenile Justice System Act, 2018", "JJSA", "Section"),
    ("anti rape", "Anti-Rape (Investigation and Trial) Act, 2021", "Anti-Rape Act", "Section"),
    ("zina", "Offence of Zina (Enforcement of Hudood) Ordinance, 1979", "Zina Ordinance", "Section"),
]

# abbreviations users type -> short_name used in the catalogue
ACT_ALIASES = {
    "ppc": "PPC", "penal code": "PPC", "pakistan penal code": "PPC",
    "crpc": "CrPC", "cr.p.c": "CrPC", "cr p c": "CrPC", "criminal procedure": "CrPC", "code of criminal procedure": "CrPC",
    "qso": "QSO", "qanun-e-shahadat": "QSO", "qanun e shahadat": "QSO", "evidence act": "QSO", "evidence order": "QSO",
    "peca": "PECA", "electronic crimes": "PECA", "cyber crime act": "PECA", "cybercrime act": "PECA",
    "cnsa": "CNSA", "narcotic": "CNSA", "narcotics": "CNSA", "control of narcotic": "CNSA",
    "jjsa": "JJSA", "juvenile": "JJSA", "juvenile justice": "JJSA",
    "anti rape": "Anti-Rape Act", "anti-rape": "Anti-Rape Act",
    "zina ordinance": "Zina Ordinance", "hudood": "Zina Ordinance",
}


def describe_book(file_name: str) -> tuple[str, str, str]:
    low = file_name.lower().replace("_", " ")
    for key, act, short, unit in BOOK_CATALOGUE:
        if key in low:
            return act, short, unit
    stem = Path(file_name).stem.replace("_", " ").replace("-", " ").strip().title()
    short = "".join(w[0] for w in stem.split() if w[:1].isalpha()).upper()[:6] or stem[:6]
    return stem, short, "Section"
