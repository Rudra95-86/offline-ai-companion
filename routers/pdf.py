"""
Router: /upload-pdf
Two endpoints:

  POST /upload-pdf
      Upload a full PDF — returns page count, title, and text for
      the first page (or all pages up to max_pages).

  POST /upload-pdf/page
      Extract text from one specific page of an already-uploaded PDF.
      Accepts the raw PDF bytes again (stateless) + page_number.

  GET  /upload-pdf/info
      Return page count and title without extracting text.
      Useful for the frontend page-selector UI.
"""

import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from pydantic import BaseModel
from typing import List, Optional

from services.pdf_service import (
    extract_pdf,
    extract_single_page,
    get_page_count,
)

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_PDF_MB   = 50
MAX_PAGES    = 50


# ── Response models ───────────────────────────────────────────────────────────

class PageData(BaseModel):
    page_number: int
    text:        str
    word_count:  int
    is_ocr:      bool = False

class PDFUploadResponse(BaseModel):
    title:       str
    total_pages: int
    pages:       List[PageData]
    success:     bool        = True
    error:       Optional[str] = None

class PDFInfoResponse(BaseModel):
    total_pages: int
    title:       str
    success:     bool = True

class SinglePageResponse(BaseModel):
    page_number: int
    text:        str
    word_count:  int
    is_ocr:      bool        = False
    success:     bool        = True
    error:       Optional[str] = None


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _read_and_validate(file: UploadFile) -> bytes:
    """Read uploaded file, check type and size."""
    if file.content_type != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(
            status_code=415,
            detail="Only PDF files are accepted. For images use /upload-image instead.",
        )
    data = await file.read()
    size_mb = len(data) / (1024 * 1024)
    if size_mb > MAX_PDF_MB:
        raise HTTPException(
            status_code=413,
            detail=f"PDF too large ({size_mb:.1f} MB). Max allowed: {MAX_PDF_MB} MB.",
        )
    return data


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("", response_model=PDFUploadResponse,
             summary="Upload a PDF and extract text page by page")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Upload a PDF file and extract text from all pages (up to 50).

    - Text-based PDFs: direct extraction (fast, ~1s per page)
    - Scanned PDFs: automatic OCR fallback (slower, ~5s per page)
    - Returns page count, title, and extracted text per page
    """
    pdf_bytes = await _read_and_validate(file)

    try:
        result = extract_pdf(pdf_bytes, max_pages=MAX_PAGES)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("PDF extraction failed")
        raise HTTPException(status_code=500, detail=f"PDF processing failed: {e}")

    pages = [
        PageData(
            page_number=p.page_number,
            text=p.text,
            word_count=p.word_count,
            is_ocr=p.is_ocr,
        )
        for p in result.pages
    ]

    logger.info(
        f"PDF extracted: title={result.title!r}, "
        f"pages={result.total_pages}, "
        f"ocr_pages={sum(1 for p in result.pages if p.is_ocr)}"
    )

    return PDFUploadResponse(
        title=result.title or file.filename or "Untitled",
        total_pages=result.total_pages,
        pages=pages,
    )


@router.post("/page", response_model=SinglePageResponse,
             summary="Extract text from a single PDF page")
async def extract_page(
    file:        UploadFile = File(...),
    page_number: int        = Form(..., ge=1, description="1-indexed page number"),
):
    """
    Extract text from one specific page of a PDF.
    More efficient than re-uploading the full document when the student
    navigates to a different page.
    """
    pdf_bytes = await _read_and_validate(file)

    try:
        result = extract_single_page(pdf_bytes, page_number)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception(f"Single page extraction failed (page {page_number})")
        raise HTTPException(status_code=500, detail=str(e))

    if not result.text:
        return SinglePageResponse(
            page_number=page_number,
            text="",
            word_count=0,
            success=False,
            error=f"No text found on page {page_number}. The page may be blank or an image.",
        )

    return SinglePageResponse(
        page_number=result.page_number,
        text=result.text,
        word_count=result.word_count,
        is_ocr=result.is_ocr,
    )


@router.post("/info", response_model=PDFInfoResponse,
             summary="Get page count and title without extracting text")
async def pdf_info(file: UploadFile = File(...)):
    """
    Returns the total page count and document title of a PDF.
    Call this first to build the page-selector UI before extracting text.
    """
    pdf_bytes = await _read_and_validate(file)
    try:
        count, title = get_page_count(pdf_bytes)
        return PDFInfoResponse(
            total_pages=count,
            title=title or file.filename or "Untitled",
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
