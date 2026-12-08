"""Authenticity pre-checks for an uploaded bar card / licence image.

These are forensic *screening* checks. They reject blank, blurry, tiny, edited-with-software,
AI-generated or re-used images, and (when Tesseract is installed) read the card to confirm the
typed licence number really appears on it. They cannot prove a card is genuine - an administrator
still compares it with the official register before approval.
"""

from __future__ import annotations

import io
import os
import re
from dataclasses import dataclass, field
from typing import Optional

import numpy as np
from PIL import Image, ImageChops, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = False
Image.MAX_IMAGE_PIXELS = 60_000_000

MIN_LONG_SIDE = 600
MIN_SHORT_SIDE = 350
MIN_STD = 14.0          # almost-uniform pictures are blank
MIN_SHARPNESS = 25.0    # variance of the Laplacian on a normalised copy
HASH_DISTANCE = 4       # of 256 bits: at or under this, two images count as the same picture

_EDITORS = re.compile(
    r"photoshop|gimp|canva|illustrator|picsart|snapseed|lightroom|pixlr|photopea|affinity|"
    r"paint\.net|midjourney|stable.?diffusion|dall.?e|firefly|leonardo|ideogram|fotor|befunky",
    re.I,
)
_CARD_WORDS = re.compile(r"bar|council|advocate|high\s*court|enrol|licen[cs]e|punjab|lahore|pakistan", re.I)

_LHC_WORDS = re.compile(r"high\s*court|lahore", re.I)
_PBC_WORDS = re.compile(r"bar\s*council|punjab", re.I)


@dataclass
class Result:
    problems: list[str] = field(default_factory=list)   # block registration
    warnings: list[str] = field(default_factory=list)   # shown to the administrator only
    phash: Optional[str] = None
    ocr_ran: bool = False


def _load(data: bytes, kind: str) -> tuple[Image.Image, dict]:
    """Return an RGB image (first page for PDFs) and a dict of embedded metadata strings."""
    meta: dict[str, str] = {}
    if kind == ".pdf":
        import fitz  # pymupdf

        doc = fitz.open(stream=data, filetype="pdf")
        try:
            if doc.page_count < 1:
                raise ValueError("empty pdf")
            for k, v in (doc.metadata or {}).items():
                if v and k in ("producer", "creator"):
                    meta[k] = str(v)
            pix = doc[0].get_pixmap(dpi=150, alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        finally:
            doc.close()
        return img, meta

    probe = Image.open(io.BytesIO(data))
    probe.verify()
    img = Image.open(io.BytesIO(data))
    img.load()
    try:
        software = img.getexif().get(305)
        if software:
            meta["software"] = str(software)
    except Exception:
        pass
    for k, v in (img.info or {}).items():
        if isinstance(v, str) and k.lower() in ("software", "parameters", "comment", "description", "author"):
            meta[k] = v
    return img.convert("RGB"), meta


def _gray(img: Image.Image, longest: int = 1000) -> np.ndarray:
    g = img.convert("L")
    scale = longest / max(g.size)
    if scale < 1:
        g = g.resize((max(1, int(g.width * scale)), max(1, int(g.height * scale))))
    return np.asarray(g, dtype=np.float32)


def _sharpness(g: np.ndarray) -> float:
    lap = (-4 * g[1:-1, 1:-1] + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:])
    return float(lap.var())


def perceptual_hash(img: Image.Image) -> str:
    """256-bit difference hash, hex encoded."""
    g = np.asarray(img.convert("L").resize((17, 16), Image.LANCZOS), dtype=np.int16)
    bits = (g[:, 1:] > g[:, :-1]).flatten()
    return f"{int(''.join('1' if b else '0' for b in bits), 2):064x}"


def hash_distance(a: str, b: str) -> int:
    try:
        return bin(int(a, 16) ^ int(b, 16)).count("1")
    except (TypeError, ValueError):
        return 256


def _tampering_hint(img: Image.Image) -> Optional[str]:
    """Error-level analysis: re-saved JPEG areas that react very differently were likely pasted in."""
    try:
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=90)
        buf.seek(0)
        diff = np.asarray(ImageChops.difference(img, Image.open(buf)).convert("L"), dtype=np.float32)
    except Exception:
        return None
    mean = float(diff.mean())
    if mean < 0.3:
        return None
    h, w = diff.shape
    bs = 32
    blocks = diff[: h - h % bs, : w - w % bs].reshape(h // bs, bs, w // bs, bs).mean(axis=(1, 3))
    if blocks.size < 12:
        return None
    hot = float((blocks > mean * 4 + 2).mean())
    if 0.005 < hot < 0.25:
        return "Parts of the image react differently to re-compression, which can mean it was edited - check it closely"
    return None


_engine = None


def _tesseract_ready() -> bool:
    try:
        import pytesseract

        cmd = os.environ.get("TESSERACT_CMD", "").strip()
        if cmd:
            pytesseract.pytesseract.tesseract_cmd = cmd
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


def _rapid():
    global _engine
    if _engine is None:
        try:
            from rapidocr_onnxruntime import RapidOCR

            _engine = RapidOCR()
        except Exception:
            _engine = False
    return _engine or None


def ocr_available() -> bool:
    return _tesseract_ready() or _rapid() is not None


def _read_text(img: Image.Image) -> str:
    big = img if max(img.size) >= 1600 else img.resize((img.width * 2, img.height * 2), Image.LANCZOS)
    if _tesseract_ready():
        import pytesseract

        return pytesseract.image_to_string(big.convert("L"))
    result, _ = _rapid()(np.asarray(img if max(img.size) <= 2200 else img.resize((2200, int(img.height * 2200 / img.width)))))
    return " ".join(r[1] for r in (result or []))


def analyse(data: bytes, kind: str, label: str, expected_number: str) -> Result:
    """Run every image check for one licence document."""
    res = Result()
    try:
        img, meta = _load(data, kind)
    except Exception:
        res.problems.append(f"The {label} file could not be opened - it looks damaged or is not a real image")
        return res

    long_side, short_side = max(img.size), min(img.size)
    if long_side < MIN_LONG_SIDE or short_side < MIN_SHORT_SIDE:
        res.problems.append(
            f"The {label} image is too small ({img.width}x{img.height}). Upload a clear photo or scan of the whole card"
        )
        return res

    g = _gray(img)
    if float(g.std()) < MIN_STD:
        res.problems.append(f"The {label} image is blank or almost one colour - it does not show a card")
        return res
    if _sharpness(g) < MIN_SHARPNESS:
        res.problems.append(f"The {label} image is too blurry to read. Retake it in good light")

    for key, value in meta.items():
        if _EDITORS.search(value):
            res.problems.append(
                f"The {label} was made or edited with image software ({value[:40]}). Upload the original photo or scan"
            )
            break

    res.phash = perceptual_hash(img)

    if kind != ".pdf":
        hint = _tampering_hint(img)
        if hint:
            res.warnings.append(hint)

    if ocr_available():
        res.ocr_ran = True
        try:
            text = _read_text(img)
        except Exception:
            text = ""
            res.ocr_ran = False
            res.warnings.append(f"The text on the {label} could not be read automatically")
        if res.ocr_ran:
            need = _LHC_WORDS if "High Court" in label else _PBC_WORDS
            if not _CARD_WORDS.search(text):
                res.problems.append(f"The {label} does not look like a bar card - no licence wording could be read on it")
            elif not need.search(text):
                which = "Lahore High Court" if need is _LHC_WORDS else "Punjab Bar Council"
                res.problems.append(f"This is not a {which} card - the wording of a {which} card was not found on it")
            else:
                digits = re.sub(r"\D", "", expected_number or "")
                if digits and digits not in re.sub(r"\D", "", text):
                    res.problems.append(f"The number you typed does not appear on the {label} image")
    else:
        res.warnings.append(
            f"The text on the {label} was not read automatically (no OCR engine is installed) - compare the number by eye"
        )
    return res
