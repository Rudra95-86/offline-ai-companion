"""
Router: POST /upload-image
Accepts an image file, runs OCR, returns extracted text.
"""

import logging
from fastapi import APIRouter, UploadFile, File, HTTPException

from models.schemas import OCRResponse
from services.ocr_service import extract_text_from_image, clean_extracted_text

router = APIRouter()
logger = logging.getLogger(__name__)

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"}
MAX_FILE_SIZE_MB = 10


@router.post("", response_model=OCRResponse, summary="Upload image and extract text via OCR")
async def upload_image(file: UploadFile = File(...)):
    """
    Accept a textbook/photo image, run OCR, and return the extracted text.

    - Supported formats: JPEG, PNG, WEBP, BMP, TIFF
    - Max size: 10 MB
    """
    # Validate content type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type '{file.content_type}'. Allowed: {', '.join(ALLOWED_TYPES)}",
        )

    # Read bytes
    image_bytes = await file.read()

    # Size check
    size_mb = len(image_bytes) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(
            status_code=413,
            detail=f"File too large ({size_mb:.1f} MB). Max allowed: {MAX_FILE_SIZE_MB} MB",
        )

    try:
        raw_text, engine = extract_text_from_image(image_bytes)
        cleaned = clean_extracted_text(raw_text)
        word_count = len(cleaned.split()) if cleaned else 0

        logger.info(f"OCR complete — engine={engine}, words={word_count}")

        if not cleaned:
            return OCRResponse(
                extracted_text="",
                word_count=0,
                success=False,
                error="No text could be extracted from this image. Try a clearer photo.",
            )

        return OCRResponse(
            extracted_text=cleaned,
            word_count=word_count,
        )

    except RuntimeError as e:
        logger.error(f"OCR engine error: {e}")
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("Unexpected OCR error")
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")
