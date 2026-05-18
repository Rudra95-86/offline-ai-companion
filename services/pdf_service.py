"""
PDF Service — extracts text from PDF files using PyMuPDF (fitz).

Handles:
  - Text-based PDFs (typed textbooks, notes)
  - Scanned PDFs — falls back to rendering page as image then OCR
  - Multi-page documents with page-by-page access
"""

import re
import logging
from typing import List

logger = logging.getLogger(__name__)

MIN_TEXT_CHARS = 30   # below this, treat page as scanned (no text layer)
DEFAULT_DPI    = 200  # render DPI for scanned page to image conversion


def _fitz():
    try:
        import fitz
        return fitz
    except ImportError:
        raise RuntimeError("PyMuPDF not installed. Run:  pip install pymupdf")


class PageResult:
    def __init__(self, page_number: int, text: str, word_count: int, is_ocr: bool = False):
        self.page_number = page_number
        self.text        = text
        self.word_count  = word_count
        self.is_ocr      = is_ocr

    def to_dict(self):
        return {
            "page_number": self.page_number,
            "text":        self.text,
            "word_count":  self.word_count,
            "is_ocr":      self.is_ocr,
        }


class PDFResult:
    def __init__(self, pages: List[PageResult], total_pages: int, title: str = ""):
        self.pages       = pages
        self.total_pages = total_pages
        self.title       = title

    def to_dict(self):
        return {
            "pages":       [p.to_dict() for p in self.pages],
            "total_pages": self.total_pages,
            "title":       self.title,
        }


def _clean(raw: str) -> str:
    """Remove hyphenated line-breaks and collapse excessive blank lines."""
    if not raw:
        return ""
    text  = re.sub(r"-\n(\w)", r"\1", raw)
    lines = [l.rstrip() for l in text.splitlines()]
    out, blanks = [], 0
    for l in lines:
        if l == "":
            blanks += 1
            if blanks <= 2:
                out.append(l)
        else:
            blanks = 0
            out.append(l)
    return "\n".join(out).strip()


def _page_to_jpeg(page, dpi: int = DEFAULT_DPI) -> bytes:
    pix = page.get_pixmap(dpi=dpi)
    return pix.tobytes("jpeg")


def _ocr_page(page):
    """Render page to image and run OCR. Returns (text, is_ocr)."""
    try:
        from services.ocr_service import extract_text_from_image, clean_extracted_text
        img    = _page_to_jpeg(page)
        raw, _ = extract_text_from_image(img)
        return clean_extracted_text(raw), True
    except Exception as e:
        logger.warning(f"OCR fallback failed: {e}")
        return "", False


def extract_pdf(pdf_bytes: bytes, max_pages: int = 50) -> PDFResult:
    """Extract text from all pages of a PDF (up to max_pages)."""
    fitz = _fitz()
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as e:
        raise ValueError(f"Could not open PDF: {e}")

    total = doc.page_count
    title = (doc.metadata or {}).get("title", "").strip()
    limit = min(total, max_pages)
    logger.info(f"PDF: {total} pages, title={title!r}, processing {limit}")

    pages = []
    for i in range(limit):
        pg      = doc[i]
        raw     = pg.get_text("text")
        cleaned = _clean(raw)
        is_ocr  = False
        if len(cleaned) < MIN_TEXT_CHARS:
            cleaned, is_ocr = _ocr_page(pg)
        pages.append(PageResult(
            page_number = i + 1,
            text        = cleaned,
            word_count  = len(cleaned.split()) if cleaned else 0,
            is_ocr      = is_ocr,
        ))

    doc.close()
    return PDFResult(pages=pages, total_pages=total, title=title)


def extract_single_page(pdf_bytes: bytes, page_number: int) -> PageResult:
    """Extract text from one page (1-indexed)."""
    fitz = _fitz()
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as e:
        raise ValueError(f"Could not open PDF: {e}")

    if page_number < 1 or page_number > doc.page_count:
        doc.close()
        raise ValueError(
            f"Page {page_number} out of range — this PDF has {doc.page_count} page(s)."
        )

    pg      = doc[page_number - 1]
    raw     = pg.get_text("text")
    cleaned = _clean(raw)
    is_ocr  = False
    if len(cleaned) < MIN_TEXT_CHARS:
        cleaned, is_ocr = _ocr_page(pg)

    doc.close()
    return PageResult(
        page_number = page_number,
        text        = cleaned,
        word_count  = len(cleaned.split()) if cleaned else 0,
        is_ocr      = is_ocr,
    )


def get_page_count(pdf_bytes: bytes):
    """Return (total_pages, title) without extracting any text."""
    fitz = _fitz()
    try:
        doc   = fitz.open(stream=pdf_bytes, filetype="pdf")
        count = doc.page_count
        title = (doc.metadata or {}).get("title", "").strip()
        doc.close()
        return count, title
    except Exception as e:
        raise ValueError(f"Could not read PDF: {e}")
