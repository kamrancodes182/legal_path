"""Understand the user's question: language, intent, named statutes/sections and query expansion."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Optional

from app.services.agentic_rag.settings import ACT_ALIASES
from app.services.agentic_rag.store import tokenize

_URDU = re.compile(r"[؀-ۿ]")

# everyday word -> the language the statutes use (added to the search text, never shown to the user)
EXPANSIONS: dict[str, str] = {
    "murder": "qatl-i-amd punishment of qatl-i-amd qisas diyat death",
    "kill": "qatl qatl-i-amd causing death",
    "manslaughter": "qatl-i-khata qatl shibh-i-amd culpable homicide",
    "homicide": "qatl culpable homicide",
    "hurt": "jurh causing hurt shajjah itlaf",
    "injury": "jurh hurt damage arsh daman",
    "assault": "assault or criminal force hurt",
    "theft": "theft punishment for theft dishonestly takes movable property",
    "steal": "theft dishonestly movable property",
    "robbery": "robbery dacoity extortion punishment for robbery",
    "dacoity": "dacoity five or more persons robbery",
    "snatching": "robbery theft snatching dishonestly",
    "rape": "rape zina-bil-jabr punishment for rape sexual intercourse without consent",
    "kidnap": "kidnapping abduction kidnapping from lawful guardianship",
    "abduct": "abduction kidnapping",
    "fraud": "cheating dishonestly inducing delivery of property",
    "cheat": "cheating dishonestly inducing delivery of property",
    "forgery": "forgery making a false document",
    "cheque": "dishonestly issuing a cheque 489-F dishonour",
    "bounced": "dishonestly issuing a cheque dishonour",
    "defamation": "defamation punishment for defamation",
    "extortion": "extortion putting person in fear of injury",
    "blackmail": "extortion criminal intimidation",
    "threat": "criminal intimidation threatening",
    "harassment": "harassment cyber stalking outraging modesty of a woman",
    "stalking": "cyber stalking harassment",
    "hacking": "unauthorized access to information system data damage",
    "cybercrime": "electronic crime unauthorized access information system",
    "cyber": "electronic crime information system",
    "refuse": "refusal to register FIR Justice of the Peace complaint against police inaction",
    "refused": "refusal to register FIR Justice of the Peace complaint against police inaction",
    "refuses": "refusal to register FIR Justice of the Peace complaint against police inaction",
    "fir": "first information report information relating to the commission of a cognizable offence reduced to writing officer in charge of police station",
    "bail": "bail non-bailable offence bailable offence release on bail",
    "arrest": "arrest without warrant police officer arrest how made",
    "warrant": "warrant of arrest search warrant",
    "remand": "remand physical custody police detention magistrate",
    "custody": "police custody detention magistrate remand",
    "search": "search warrant search without warrant",
    "evidence": "evidence admissibility relevant facts witness",
    "witness": "witness competence evidence examination",
    "confession": "confession to police officer admissibility",
    "appeal": "appeal revision High Court Court of Session",
    "trial": "trial procedure charge sessions court",
    "charge": "charge framing of charge trial",
    "acquittal": "acquittal discharge trial",
    "drugs": "narcotic drugs psychotropic substance possession trafficking",
    "drug": "narcotic drug psychotropic substance possession trafficking",
    "narcotics": "narcotic drugs psychotropic substance",
    "heroin": "narcotic drug heroin possession",
    "hashish": "narcotic drug cannabis possession",
    "child": "child juvenile age responsibility",
    "juvenile": "juvenile child offender diversion",
    "minor": "child juvenile minor",
    "zina": "zina offence of zina hadd adultery fornication",
    "adultery": "zina adultery offence",
    "blasphemy": "defiling the Holy Quran blasphemy outraging religious feelings",
    "dowry": "dowry hurt cruelty",
    "acid": "acid throwing hurt",
    "suicide": "attempt to commit suicide abetment of suicide",
    "bribe": "bribery illegal gratification public servant",
    "corruption": "public servant illegal gratification bribery",
    "trespass": "criminal trespass house-trespass",
    "mischief": "mischief causing damage",
    "arson": "mischief by fire",
    "riot": "rioting unlawful assembly",
    "conspiracy": "criminal conspiracy",
    "abetment": "abetment of offence",
    "self defence": "right of private defence of the body",
    "self-defence": "right of private defence of the body",
    "defence": "right of private defence",
    "insanity": "act of a person of unsound mind",
    "bigamy": "marrying again during lifetime of husband or wife",
    "pornography": "child pornography obscenity electronic",
    "identity theft": "electronic forgery identity information unauthorised use",
    "morphed": "offences against dignity of a natural person image",
    "photos": "offences against dignity of a natural person image",
}

# Urdu / Roman-Urdu word -> English keywords (basic support when no translation model is installed)
URDU_GLOSSARY: dict[str, str] = {
    "قتل": "murder qatl", "قاتل": "murder", "چوری": "theft", "ڈکیتی": "dacoity robbery", "زنا": "zina",
    "زیادتی": "rape", "اغوا": "kidnapping abduction", "ضمانت": "bail", "گرفتاری": "arrest", "ایف آئی آر": "FIR first information report",
    "ایف آئی آر": "FIR", "منشیات": "narcotic drugs", "سزا": "punishment", "جرم": "offence", "قانون": "law",
    "دھوکہ": "fraud cheating", "فراڈ": "fraud", "جعلسازی": "forgery", "ہتک عزت": "defamation", "دھمکی": "threat criminal intimidation",
    "ہراسانی": "harassment", "سائبر": "cyber crime", "ہیکنگ": "hacking", "گواہ": "witness", "شہادت": "evidence", "اقبال جرم": "confession",
    "اپیل": "appeal", "عدالت": "court", "پولیس": "police", "بچہ": "child", "بچے": "child", "نابالغ": "juvenile", "چیک": "cheque",
    "قصاص": "qisas", "دیت": "diyat", "زخمی": "hurt", "تشدد": "hurt violence", "رشوت": "bribery", "خودکشی": "suicide",
    "qatl": "murder qatl", "chori": "theft", "zamanat": "bail", "sazaa": "punishment", "saza": "punishment", "jurm": "offence",
}

# Where the statutes deal with common offences / topics. These are soft hints that help the search find
# the right sections when everyday words do not match the statute's wording; the passages must still
# score well on their own text before they are trusted.
_H = lambda pattern, *pairs: (re.compile(pattern, re.I), list(pairs))  # noqa: E731
SECTION_HINTS = [
    _H(r"\b(murder|qatl|kill(s|ed|ing)?|homicide)\b", ("PPC", "299"), ("PPC", "300"), ("PPC", "302")),
    _H(r"\b(fir|first information report|complaint|report)\b.*\b(refus\w*|declin\w*|not (be )?(register\w*|lodg\w*|accept\w*|record\w*)|won'?t|denied|ignor\w*)\b|"
       r"\b(police|thana|station)\b.*\b(refus\w*|not (willing|registering|lodging|listening)|won'?t|ignor\w*)\b.*\b(fir|case|complaint|report|register\w*|lodg\w*)\b",
       ("CrPC", "154"), ("CrPC", "22A"), ("CrPC", "22B")),
    _H(r"\b(manslaughter|qatl-?i-?khata|negligent death|death by (accident|negligence))\b", ("PPC", "318"), ("PPC", "319")),
    _H(r"\b(attempt to (murder|kill))\b", ("PPC", "324")),
    _H(r"\b(theft|steal|stole|stolen|chori)\b", ("PPC", "378"), ("PPC", "379")),
    _H(r"\b(robbery|snatch\w*)\b", ("PPC", "390"), ("PPC", "392")),
    _H(r"\b(dacoity|dakaiti)\b", ("PPC", "391"), ("PPC", "395")),
    _H(r"\b(rape|zina-?bil-?jabr)\b", ("PPC", "375"), ("PPC", "376")),
    _H(r"\b(kidnap\w*|abduct\w*)\b", ("PPC", "359"), ("PPC", "361"), ("PPC", "362"), ("PPC", "363")),
    _H(r"\b(cheat\w*|fraud\w*|dishonestly inducing)\b", ("PPC", "415"), ("PPC", "420")),
    _H(r"\b(forg(e|ed|ery))\b", ("PPC", "463"), ("PPC", "465")),
    _H(r"\b(breach of trust|embezzle\w*)\b", ("PPC", "405"), ("PPC", "406")),
    _H(r"\b(cheque|check bounce\w*|bounced|dishonou?r(ed)? cheque)\b", ("PPC", "489F")),
    _H(r"\b(defamation|defame|slander|libel)\b", ("PPC", "499"), ("PPC", "500")),
    _H(r"\b(extortion|blackmail)\b", ("PPC", "383"), ("PPC", "384")),
    _H(r"\b(criminal intimidation|threat\w*)\b", ("PPC", "503"), ("PPC", "506")),
    _H(r"\b(self[- ]defen[cs]e|private defen[cs]e)\b", ("PPC", "96"), ("PPC", "97"), ("PPC", "100")),
    _H(r"\b(common intention)\b", ("PPC", "34")),
    _H(r"\b(conspiracy)\b", ("PPC", "120A"), ("PPC", "120B")),
    _H(r"\b(abetment|abet)\b", ("PPC", "107"), ("PPC", "109")),
    _H(r"\b(unsound mind|insanity|insane)\b", ("PPC", "84")),
    _H(r"\b(child under seven|age of criminal responsibility|criminal responsibility of (a )?child)\b", ("PPC", "82"), ("PPC", "83")),
    _H(r"\b(fir|first information report)\b", ("CrPC", "154")),
    _H(r"\b(arrest(ed)? without warrant|police arrest|power to arrest)\b", ("CrPC", "54"), ("CrPC", "46")),
    _H(r"\b(remand|police custody|physical custody)\b", ("CrPC", "167")),
    _H(r"\b(bail|zamanat)\b", ("CrPC", "496"), ("CrPC", "497"), ("CrPC", "498")),
    _H(r"\b(statement.*magistrate|record(ing)? (of )?confession)\b", ("CrPC", "164")),
    _H(r"\b(confession)\b", ("QSO", "37"), ("QSO", "38"), ("QSO", "39")),
    _H(r"\b(cyber ?stalking|stalk\w*)\b", ("PECA", "24")),
    _H(r"\b(hack\w*|unauthori[sz]ed access)\b", ("PECA", "3"), ("PECA", "4")),
    _H(r"\b(cyber ?terror\w*)\b", ("PECA", "10")),
    _H(r"\b(identity (theft|information)|impersonat\w*)\b", ("PECA", "14")),
    _H(r"\b(online (harass\w*|blackmail)|cyber (harass\w*|bully\w*)|morphed|obscene (photo|image)\w*)\b", ("PECA", "20"), ("PECA", "21"), ("PECA", "24")),
    _H(r"\b(child porn\w*)\b", ("PECA", "22")),
    _H(r"\b(shar\w*|post\w*|upload\w*|circulat\w*|leak\w*|viral|spread\w*)\b.*\b(pictures?|photos?|images?|videos?|nude|intimate|private|fake (account|profile))\b|"
       r"\b(fake (account|profile|id))\b", ("PECA", "20"), ("PECA", "21"), ("PECA", "16"), ("PECA", "24")),
    _H(r"\b(narcotic\w*|drug\w*|heroin|hashish|cannabis|ice\b|charas|possession of drugs)\b", ("CNSA", "6"), ("CNSA", "9")),
    # --- everyday descriptions of problems (added after testing real user wording) ---
    _H(r"\b(harass\w*|abusive|abuse[sd]?|vulgar|annoy\w*|bother\w*|stalk\w*|follow(s|ed|ing)? me|keeps? (calling|messaging|texting|sending|disturbing)|again and again|unwanted (calls?|messages?)|disturb\w*)\b",
       ("PECA", "24"), ("PPC", "509"), ("PECA", "21"), ("PPC", "506"), ("PECA", "20")),
    _H(r"\b(scam\w*|fake calls?|fraud calls?|lottery|asking (for )?(money|payment)|money (was |got )?(stolen|taken|transferred|deducted)|online (fraud|cheat\w*|scam)|jazz ?cash|easy ?paisa|bank account)\b",
       ("PECA", "14"), ("PPC", "420"), ("PPC", "383"), ("PPC", "384")),
    _H(r"\b(teas\w*|eve[- ]teas\w*|catcall\w*|whistl\w*|passing comments?|obscene (gestures?|remarks?|comments?)|pass(ed|es|ing) (remarks?|comments?))\b",
       ("PPC", "509"), ("PPC", "354"), ("PPC", "294")),
    _H(r"\b(touch\w*|molest\w*|grop\w*|sexual(ly)? (harass\w*|abus\w*|assault\w*)|inappropriate(ly)?|outrag\w*|modesty)\b",
       ("PPC", "509"), ("PPC", "354"), ("PPC", "354A")),
    _H(r"\b(husband|wife|in-?laws?|father|brother|domestic)\b.*\b(beat\w*|hit|hits|slap\w*|torture\w*|violen\w*|hurt\w*)\b|\bdomestic violence\b",
       ("PPC", "337"), ("PPC", "337A"), ("PPC", "351")),
    _H(r"\b(beat\w*|slap\w*|punch\w*|stab\w*|injur\w*|wound\w*|attack\w*|assault\w*|hit me|hit him|hit her|hurt me)\b",
       ("PPC", "337"), ("PPC", "337A"), ("PPC", "337F"), ("PPC", "351")),
    _H(r"\b(land|plot|house|property|shop|flat)\b.*\b(occup\w*|grab\w*|took over|taken over|captur\w*|seiz\w*|by force|forcibly|illegal(ly)?|trespass\w*|encroach\w*)\b|\b(qabza|encroach\w*|trespass\w*)\b",
       ("PPC", "441"), ("PPC", "442"), ("PPC", "447"), ("PPC", "448")),
    _H(r"\b(arrest\w*|caught|detain\w*|picked up|taken away|took (him|her|them|my)|custody|locked up|lock-?up)\b.*\b(without (telling|informing|reason|warrant)|not (told|informed)|why|24 hours|produce\w*|magistrate)\b|"
       r"\b(not (told|informed)|without (telling|informing))\b.*\b(arrest\w*|detain\w*|custody)\b",
       ("CrPC", "60"), ("CrPC", "61"), ("CrPC", "50"), ("CrPC", "54")),
    _H(r"\b(rumou?rs?|false (news|information|allegations?|accusations?)|lies about|spreading (lies|false)|fake news|bad-?mouth\w*|character assassination)\b",
       ("PPC", "499"), ("PPC", "500"), ("PPC", "505"), ("PECA", "20")),
    _H(r"\b(fake|counterfeit|duplicate|defective)\b.*\b(product|item|goods|order|seller|shop|medicine)\b|\b(sold me|online shopping|seller (cheated|fraud))\b",
       ("PPC", "420"), ("PPC", "415"), ("PECA", "14")),
    _H(r"\bpolice\b.*\b(not helping|not (taking|doing|acting|listening|cooperat\w*)|no action|ignor\w*|refus\w*|corrupt|bribe)\b",
       ("CrPC", "154"), ("CrPC", "22A"), ("CrPC", "22B")),
    _H(r"\b(set .{0,30}on fire|arson|burn(t|ed|ing)?|fire (to|in) my|torch(ed)?|explosive)\b",
       ("PPC", "435"), ("PPC", "436"), ("PPC", "425"), ("PPC", "426")),
    _H(r"\b(broke|break|broken|smash\w*|damag\w*|destroy\w*|vandal\w*|ruin\w*|scratch\w*|deface\w*|poison\w* (my|his|her|the) (cow|goat|buffalo|animal|dog|cattle|crop))\b",
       ("PPC", "425"), ("PPC", "426"), ("PPC", "427")),
    _H(r"\b(traffick\w*|sold (my |his |her )?(daughter|girl|child|sister|woman)|sell\w* (my |a |the )?(daughter|girl|child|woman)|(forced|forcing) (marriage|labou?r|into marriage)|bonded labou?r|slave\w*|buy\w* (a )?(girl|woman)|prostitut\w*)\b",
       ("PPC", "370"), ("PPC", "371A"), ("PPC", "371B"), ("PPC", "366A"), ("PPC", "374")),
    _H(r"\b(break[- ]?in|burglar\w*|broke into|entered (my|the) house|sneak\w* into|house[- ]?breaking)\b",
       ("PPC", "441"), ("PPC", "442"), ("PPC", "452"), ("PPC", "453")),
]

NONLEGAL = re.compile(
    r"\b(capital of|weather|recipe|joke|movie|film|song|lyrics|cricket|football|score|horoscope|stock price|bitcoin|translate|"
    r"python|javascript|java code|write (a|an|me) (poem|story|essay|code|program)|who (won|is the (president|prime minister) of (?!pakistan))|"
    r"how (old|tall) is|calculate|\d+\s*[+*/x-]\s*\d+)\b", re.I)

SMALLTALK = re.compile(
    r"^\s*(hi|hello|hey|salam|salaam|assalam|assalamualaikum|assalam o alaikum|good\s*(morning|afternoon|evening)|thanks|thank you|shukria|"
    r"who are you|what can you do|help|السلام علیکم|سلام|شکریہ)\b[\s!.?]*$",
    re.I,
)

# signals that a question is about law (so it is allowed to go to the web)
LEGAL_HINT = re.compile(
    r"\b(law|legal|illegal|crime|criminal|offen[cs]e|punish\w*|penalt\w*|sentence|jail|prison|imprison\w*|fine|court|judge|magistrate|police|fir|"
    r"bail|arrest\w*|warrant|section|article|act|ordinance|code|ppc|crpc|peca|qso|cnsa|lawyer|advocate|case|trial|appeal|evidence|witness|"
    r"accused|victim|complain\w*|charge\w*|convict\w*|acquit\w*|rights?|divorce|khula|talaq|dower|inherit\w*|property|tenant|landlord|"
    r"contract|agreement|cheque|fraud|murder|theft|rape|kidnap\w*|harass\w*|defam\w*|cyber|narcotic\w*|drug\w*|juvenile|zina|bribe\w*|"
    r"legislation|constitution|fundamental|tax|sue|suing|compensation|notice|affidavit|stamp|registration|nikah|custody|guardian\w*)\b",
    re.I,
)
SECTION_RE = re.compile(
    r"\b(?:sec(?:tion)?s?\.?|s\.|u/s|article|art\.)\s*(\d{1,3}\s?-?[A-Za-z]{0,2})\b(?:\s*(?:of|in|under)?\s*(?:the\s*)?([A-Za-z.\- ]{2,40}))?", re.I
)
NUMBER_ACT_RE = re.compile(r"\b(\d{1,3}\s?-?[A-Za-z]{0,2})\s*(?:of|in|under)\s*(?:the\s*)?(ppc|crpc|cr\.?p\.?c|peca|qso|cnsa|jjsa)\b", re.I)

# words that appear in almost every legal text: they say nothing about whether a passage answers the question
GENERIC_TERMS = set(
    "law laws legal pakistan pakistani act code section sections article court courts offence offense offences person persons "
    "case cases provision provisions rule rules punishment punishable punished liable relating regarding procedure process "
    "information rights right".split()
)

_FILLER = set(
    "please tell me about explain what is are the a an of for in on to how do does can i my we you your give information regarding "
    "pakistan pakistani law legal according under definition meaning mean".split()
)


@dataclass
class Understanding:
    original: str
    english: str                      # query after Urdu keyword translation
    language: str                     # en | ur
    intent: str                       # smalltalk | legal | off_topic
    qtype: str                        # punishment | definition | procedure | evidence | bail | general
    books: set[str] = field(default_factory=set)
    sections: list[tuple[Optional[str], str]] = field(default_factory=list)
    key_terms: list[str] = field(default_factory=list)
    expanded: str = ""
    web_query: str = ""
    legal_hint: bool = False
    hints: list[tuple[str, str]] = field(default_factory=list)
    expansion_terms: list[str] = field(default_factory=list)


def _urdu_to_english(text: str) -> str:
    out = text
    for ur in sorted(URDU_GLOSSARY, key=len, reverse=True):
        if ur in text:
            out += " " + URDU_GLOSSARY[ur]
    return out


def _find_books(low: str) -> set[str]:
    found = set()
    for alias, short in ACT_ALIASES.items():
        if re.search(r"(?<![a-z])" + re.escape(alias) + r"(?![a-z])", low):
            found.add(short)
    return found


def _classify_type(low: str) -> str:
    if re.search(r"punish|penalt|sentence|jail|imprison|fine\b|how many years|death", low):
        return "punishment"
    if re.search(r"\bbail\b|zamanat", low):
        return "bail"
    if re.search(r"what is|what are|define|definition|meaning|mean by|kya hai", low):
        return "definition"
    if re.search(r"how (do|can|to|should)|procedure|process|steps|register|file|apply|report|complain", low):
        return "procedure"
    if re.search(r"admissib|evidence|witness|confession|proof|prove", low):
        return "evidence"
    return "general"


def understand(question: str) -> Understanding:
    q = re.sub(r"\s+", " ", question or "").strip()
    language = "ur" if _URDU.search(q) else "en"
    english = _urdu_to_english(q) if language == "ur" else q
    low = english.lower()

    if SMALLTALK.match(q):
        intent = "smalltalk"
    else:
        intent = "off_topic" if (NONLEGAL.search(low) and not LEGAL_HINT.search(low)) else "legal"

    books = _find_books(low)
    sections: list[tuple[Optional[str], str]] = []
    for m in SECTION_RE.finditer(english):
        num = re.sub(r"[\s-]", "", m.group(1)).upper()
        tail = (m.group(2) or "").lower()
        book = None
        for alias, short in ACT_ALIASES.items():
            if alias in tail:
                book = short
                break
        if book is None and len(books) == 1:
            book = next(iter(books))
        sections.append((book, num))
    for m in NUMBER_ACT_RE.finditer(english):
        num = re.sub(r"[\s-]", "", m.group(1)).upper()
        short = ACT_ALIASES.get(m.group(2).lower().replace(".", ""), None) or ACT_ALIASES.get(m.group(2).lower())
        sections.append((short, num))

    words = [w for w in re.findall(r"[a-z0-9\-']+", low) if w not in _FILLER]
    key_terms = [t for t in tokenize(" ".join(words)) if len(t) > 2 and t not in GENERIC_TERMS]

    extra = []
    threat = bool(re.search(r"threat|intimidat", low))  # "threatening to kill me" is intimidation, not murder
    for key, expansion in EXPANSIONS.items():
        if threat and key in ("kill", "murder", "manslaughter", "homicide"):
            continue
        if re.search(r"(?<![a-z])" + re.escape(key) + r"(?:s|ed|ing)?(?![a-z])", low):
            extra.append(expansion)
    expanded = (english + " " + " ".join(extra)).strip()
    expansion_terms = [t for t in dict.fromkeys(tokenize(" ".join(extra))) if t not in GENERIC_TERMS and t not in key_terms and len(t) > 2]

    hints: list[tuple[str, str]] = []
    for pattern, pairs in SECTION_HINTS:
        if pattern.search(low):
            hints += [h for h in pairs if h not in hints]
    if threat:
        hints = [h for h in hints if h[1] not in ("299", "300", "302", "318", "319", "324")]
    if books:  # the user named an act: keep hints for that act only
        hints = [h for h in hints if h[0] in books]

    topic = " ".join(words[:12]) or english
    return Understanding(
        original=q, english=english, language=language, intent=intent, qtype=_classify_type(low), books=books, sections=sections,
        key_terms=list(dict.fromkeys(key_terms)), expanded=expanded,
        web_query=f"{topic} Pakistan law", legal_hint=bool(LEGAL_HINT.search(low)), hints=hints[:8], expansion_terms=expansion_terms,
    )
