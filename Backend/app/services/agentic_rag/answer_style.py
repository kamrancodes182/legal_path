"""How the chatbot talks: the ROSES prompt, friendly fixed messages and clean-up of the model's text.

ROSES = Role, Objective, Scenario, Expected solution, Steps. The aim is an answer that feels like a
friendly lawyer explaining things to a neighbour: simple words, short sentences, ChatGPT-style headings,
and every fact tied to a section of the law.
"""

from __future__ import annotations

import re

URDU_CHARS = re.compile(r"[؀-ۿ]")

# Bump this whenever the prompt or layout changes: saved answers written with an older version are then ignored.
PROMPT_VERSION = "2026-12-v6"

# ------------------------------------------------------------------ fixed messages
GREETING = {
    "en": (
        "## 👋 Assalam-o-Alaikum!\n"
        "I'm **Legal Path**, your friendly guide to Pakistani criminal law.\n\n"
        "You can ask me things like:\n"
        "- What is the punishment for theft?\n"
        "- How do I register an FIR?\n"
        "- How does bail work?\n"
        "- What can I do if someone threatens me online?\n\n"
        "I answer from the official law books and tell you which section I used. You can write in English or اردو."
    ),
    "ur": (
        "## 👋 السلام علیکم!\n"
        "میں **لیگل پاتھ** ہوں، پاکستان کے فوجداری قانون میں آپ کا دوست رہنما۔\n\n"
        "آپ مجھ سے ایسے سوال پوچھ سکتے ہیں:\n"
        "- چوری کی سزا کیا ہے؟\n"
        "- ایف آئی آر کیسے درج کروائیں؟\n"
        "- ضمانت کیسے ملتی ہے؟\n\n"
        "میں سرکاری قانون کی کتابوں سے جواب دیتا ہوں اور بتاتا ہوں کہ کون سی دفعہ استعمال کی۔"
    ),
}
OFF_TOPIC = {
    "en": (
        "I'm made to help with legal questions, mostly about Pakistani criminal law, so I can't help with that one. 🙂\n\n"
        "Try asking something like:\n"
        "- What is the punishment for theft?\n"
        "- How is bail granted?\n"
        "- What should I do if the police refuse to register my FIR?"
    ),
    "ur": (
        "میں قانونی سوالات میں مدد کے لیے بنا ہوں، خاص طور پر پاکستان کے فوجداری قانون میں، اس لیے اس سوال میں مدد نہیں کر سکتا۔ 🙂\n\n"
        "مثال کے طور پر پوچھیں:\n- چوری کی سزا کیا ہے؟\n- ضمانت کیسے ملتی ہے؟"
    ),
}
NOT_FOUND = {
    "en": (
        "I couldn't find a reliable answer to this in the law books{net}. 😕\n\n"
        "You could try:\n"
        "- Asking in different words\n"
        "- Naming the law or section, for example *section 302 PPC*\n\n"
        "For your own case, please talk to a lawyer."
    ),
    "ur": (
        "مجھے قانون کی کتابوں{net} میں اس کا قابلِ بھروسہ جواب نہیں ملا۔ 😕\n\n"
        "آپ یہ کر سکتے ہیں:\n- سوال دوسرے الفاظ میں پوچھیں\n- قانون یا دفعہ کا نام لکھیں، مثلاً *دفعہ 302 پی پی سی*\n\n"
        "اپنے کیس کے لیے براہِ کرم کسی وکیل سے بات کریں۔"
    ),
}
NET = {"en": " or on the web", "ur": " یا انٹرنیٹ"}

FOOTER = {
    "en": "---\nℹ️ This is general information to help you understand the law. It is not legal advice. For your own case, please speak to a lawyer.",
    "ur": "---\nℹ️ یہ عام معلومات ہیں تاکہ آپ قانون سمجھ سکیں۔ یہ قانونی مشورہ نہیں ہے۔ اپنے کیس کے لیے براہِ کرم کسی وکیل سے بات کریں۔",
}
WEB_NOTE = {
    "en": "⚠️ Part of this answer comes from websites, which may be unofficial or out of date. Please confirm with the official law or a lawyer.",
    "ur": "⚠️ اس جواب کا کچھ حصہ ویب سائٹس سے ہے جو غیر سرکاری یا پرانی ہو سکتی ہیں۔ براہِ کرم سرکاری قانون یا وکیل سے تصدیق کریں۔",
}
HEADINGS = {
    "en": ("✅ Short answer", "📖 What the law says", "🧭 Steps to follow", "⚠️ Good to know", "📚 Source", "💡 Practical tips", "💬 Let me help you further"),
    "ur": ("✅ مختصر جواب", "📖 قانون کیا کہتا ہے", "🧭 آپ کیا کریں", "⚠️ جاننا ضروری ہے", "📚 حوالہ", "💡 عملی مشورے", "💬 میں مزید مدد کر سکتا ہوں"),
}


def footer(lang: str, web_used: bool) -> str:
    lang = "ur" if lang == "ur" else "en"
    return (WEB_NOTE[lang] + "\n\n" if web_used else "") + FOOTER[lang]


# ------------------------------------------------------------------ the ROSES prompt
_QTYPE_HINT = {
    "punishment": "The user wants to know the punishment: state it clearly (death / years of jail / fine) and which section says so.",
    "bail": "The user asks about bail: explain when bail is a right and when it is at the court's discretion, in plain words.",
    "procedure": "The user asks how to do something: give short numbered steps under the 'What you can do' heading.",
    "definition": "The user wants a meaning: explain it first in one simple sentence, then what the law says.",
    "evidence": "The user asks about evidence: say clearly whether it can be used in court and why.",
}


def system_prompt(lang: str) -> str:
    language = "URDU (simple everyday Urdu; keep section numbers and Act names)" if lang == "ur" else "ENGLISH only (no Urdu script)"
    h = HEADINGS["ur" if lang == "ur" else "en"]
    return f"""ROLE: You are "Legal Path", a warm Pakistani legal helper, like a kind lawyer friend talking to a neighbour. Calm, clear, never robotic. Speak to the user as "you". Never say "As an AI" or "the provided sources".
GOAL: Help an ordinary person (maybe weak English) understand the answer, what the law says and what to do next. Legal facts come ONLY from the numbered SOURCES (OFFICIAL = statutes, WEB = may be unofficial).
STYLE: Reply in {language}. Very simple words, short sentences; explain a legal term in brackets the first time. Use markdown headings in this order, only those that fit:
## {h[0]}  1-3 friendly sentences that answer directly
## {h[1]}  short bullets, **bold** the key numbers, [n] after each legal statement
## {h[2]}  numbered steps, only for how-to questions and only if the sources support them, each with [n]
## {h[3]}  exceptions and "what if it goes wrong" cases from the sources
**{h[4]}:** Act, Section [n]
## {h[5]}  how-to questions only: exactly 3 short general tips (not from the books, so no section numbers, punishments, deadlines or legal rights, no [n])
## {h[6]}  always: one warm question, exactly 3 short bullet situations, an offer to explain which law applies (mention the app's Document Generation page if an FIR application, affidavit or notice would help)
Keep the legal part under 150 words. Write money as Rs. No legal-advice disclaimer (the app adds it).
STRICT: everything in the legal sections must be in the SOURCES: no outside facts, and no offices, forms, officers or remedies that they do not name. Use exact names; write "Justice of the Peace" in full; never invent abbreviations. If the sources answer only part, say what is missing under "{h[3]}"; if they do not answer, say so kindly and suggest a lawyer. For tables with categories give one short bullet per category."""


def user_prompt(question: str, blocks: list[str], qtype: str, lang: str) -> str:
    hint = _QTYPE_HINT.get(qtype, "")
    lang_line = "Reply in simple Urdu." if lang == "ur" else "Reply in simple English."
    return f"USER QUESTION:\n{question}\n\nSOURCES:\n\n" + "\n\n".join(blocks) + f"\n\n{hint}\n{lang_line}\nNow write the reply."


# ------------------------------------------------------------------ clean-up of the model's text
def language_ok(text: str, lang: str) -> bool:
    """English replies must not be in Urdu script; Urdu replies must be mostly Urdu."""
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return True
    share = len(URDU_CHARS.findall(text)) / len(letters)
    return share < 0.08 if lang == "en" else share > 0.30


def clean(text: str, n_sources: int) -> str:
    """Normalise citations and markdown so the chat page can show the reply neatly."""
    text = re.sub(r"【\s*(\d+)[^】]*】", r"[\1]", text)            # corner-bracket citations -> [1]
    text = re.sub(r"\[(\d+)\s*[†:][^\]]*\]", r"[\1]", text)       # [1: Section 379] -> [1]
    text = re.sub(r"[₹]\s*", "Rs ", text)                          # Pakistani rupees are written Rs
    text = text.replace(" ", " ").replace("​", "").replace("‑", "-").replace(" ", " ")
    text = re.sub(r"(?m)^\s*[•·▪]\s+", "- ", text)
    text = re.sub(r"(?m)^\s*\*\s+", "- ", text)
    text = re.sub(r"(?m)^\s*#{1,6}\s*", "## ", text)             # every heading becomes level two
    text = re.sub(r"(?im)^\s*(answer|reply)\s*:\s*", "", text)
    text = re.sub(r"(?m)^\|.*\|\s*$", lambda m: _table_row(m.group(0)), text)   # markdown tables -> bullets
    text = re.sub(r"(?m)^\s*\|?\s*[-:| ]{3,}\|?\s*$", "", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if text and not re.search(r"\[\d+\]", text):
        text += " " + " ".join(f"[{i}]" for i in range(1, n_sources + 1))
    return text


def _table_row(row: str) -> str:
    cells = [c.strip() for c in row.strip().strip("|").split("|")]
    return "- " + " — ".join(c for c in cells if c) if any(cells) else ""
