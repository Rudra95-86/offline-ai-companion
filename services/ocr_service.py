"""
OCR Service — extracts text from images.

Supports two engines:
  1. Tesseract (pytesseract) — fast, lightweight, system dependency
  2. EasyOCR — deep-learning based, better accuracy on noisy images, no system dep

Auto-detects which engine is available; prefers Tesseract for speed.
Set OCR_ENGINE=easyocr in .env to force EasyOCR.
"""

import os
import pytesseract
pytesseract.pytesseract.tesseract_cmd = os.getenv("TESSERACT_CMD", "tesseract")
import io
import logging
from pathlib import Path
from typing import Tuple

from PIL import Image

logger = logging.getLogger(__name__)

# Read engine preference from environment; default to auto-detect
OCR_ENGINE = os.getenv("OCR_ENGINE", "auto").lower()

# ── Engine loaders (lazy, so startup is fast) ─────────────────────────────────

_easyocr_reader = None

def _get_easyocr_reader():
    global _easyocr_reader
    if _easyocr_reader is None:
        import easyocr
        # Load English + Hindi. Add 'gu' (Gujarati) if easyocr supports it in your version.
        _easyocr_reader = easyocr.Reader(["en", "hi"], gpu=False, verbose=False)
        logger.info("EasyOCR reader initialised.")
    return _easyocr_reader


def _tesseract_available() -> bool:
    try:
        import pytesseract
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


def _easyocr_available() -> bool:
    try:
        import easyocr  # noqa: F401
        return True
    except ImportError:
        return False


# ── Image pre-processing ──────────────────────────────────────────────────────

def _preprocess_image(image: Image.Image) -> Image.Image:
    """
    Convert image to grayscale and upscale if small.
    Improves OCR accuracy on low-res textbook photos.
    """
    image = image.convert("L")  # Grayscale
    w, h = image.size
    if w < 1000:
        scale = 1000 / w
        image = image.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
    return image


# ── Core extraction functions ─────────────────────────────────────────────────

def _extract_with_tesseract(image: Image.Image) -> str:
    import pytesseract
    # PSM 3 = fully automatic page segmentation (best for textbook pages)
    config = "--psm 3 --oem 3"
    text = pytesseract.image_to_string(image, config=config)
    return text.strip()


def _extract_with_easyocr(image: Image.Image) -> str:
    import numpy as np
    reader = _get_easyocr_reader()
    img_array = np.array(image)
    results = reader.readtext(img_array, detail=0, paragraph=True)
    return "\n".join(results).strip()


# ── Public interface ──────────────────────────────────────────────────────────

def extract_text_from_image(image_bytes: bytes) -> Tuple[str, str]:
    """
    Extract text from raw image bytes.

    Returns:
        (extracted_text, engine_used)

    Raises:
        RuntimeError if no OCR engine is available.
    """
    image = Image.open(io.BytesIO(image_bytes))
    image = _preprocess_image(image)

    engine = OCR_ENGINE

    # Auto-detect: prefer Tesseract for speed
    if engine == "auto":
        if _tesseract_available():
            engine = "tesseract"
        elif _easyocr_available():
            engine = "easyocr"
        else:
            raise RuntimeError(
                "No OCR engine found. Install Tesseract (system) or run: pip install easyocr"
            )

    if engine == "tesseract":
        if not _tesseract_available():
            logger.warning("Tesseract not found, falling back to EasyOCR.")
            engine = "easyocr"
        else:
            logger.info("Running OCR with Tesseract.")
            text = _extract_with_tesseract(image)
            return text, "tesseract"

    if engine == "easyocr":
        if not _easyocr_available():
            raise RuntimeError("EasyOCR not installed. Run: pip install easyocr")
        logger.info("Running OCR with EasyOCR.")
        text = _extract_with_easyocr(image)
        return text, "easyocr"

    raise RuntimeError(f"Unknown OCR_ENGINE value: {OCR_ENGINE}")


def clean_extracted_text(text: str) -> str:
    """
    Light post-processing: remove excessive blank lines, strip trailing whitespace.
    """
    lines = [line.rstrip() for line in text.splitlines()]
    # Collapse 3+ consecutive blank lines into 2
    cleaned, blank_count = [], 0
    for line in lines:
        if line == "":
            blank_count += 1
            if blank_count <= 2:
                cleaned.append(line)
        else:
            blank_count = 0
            cleaned.append(line)
    return "\n".join(cleaned).strip()
