"""
Router: POST /transcribe
Accepts WAV audio (from browser Web Audio API) and returns transcript.
GET  /transcribe/status - check Whisper model status.
"""

import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from pydantic import BaseModel
from typing import Optional

from services.whisper_service import transcribe, is_loaded, WHISPER_MODEL

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_AUDIO_MB = 25


class TranscribeResponse(BaseModel):
    text:                 str
    language:             str
    language_probability: float
    duration_seconds:     float
    word_count:           int
    success:              bool          = True
    error:                Optional[str] = None

class StatusResponse(BaseModel):
    model_loaded: bool
    model_name:   str
    ready:        bool


@router.get("/status", response_model=StatusResponse)
def transcribe_status():
    return StatusResponse(model_loaded=is_loaded(), model_name=WHISPER_MODEL, ready=is_loaded())


@router.post("", response_model=TranscribeResponse,
             summary="Transcribe audio to text using local Whisper model")
async def transcribe_audio(
    file:     UploadFile     = File(...),
    language: Optional[str]  = Form(default=None),
):
    audio_bytes = await file.read()
    size_mb = len(audio_bytes) / (1024 * 1024)

    logger.info(
        f"Transcribe request: filename={file.filename!r} "
        f"content_type={file.content_type!r} "
        f"size={size_mb:.2f}MB bytes={len(audio_bytes)}"
    )

    if size_mb > MAX_AUDIO_MB:
        raise HTTPException(status_code=413, detail=f"Audio too large ({size_mb:.1f}MB). Max {MAX_AUDIO_MB}MB.")

    if len(audio_bytes) < 500:
        raise HTTPException(status_code=422, detail="Audio too short or empty. Please record at least 1 second.")

    # Determine file suffix from filename or content type
    fname = (file.filename or "recording.wav").lower()
    if fname.endswith(".wav"):    suffix = ".wav"
    elif fname.endswith(".webm"): suffix = ".webm"
    elif fname.endswith(".mp3"):  suffix = ".mp3"
    elif fname.endswith(".ogg"):  suffix = ".ogg"
    elif fname.endswith(".mp4"):  suffix = ".mp4"
    else:                         suffix = ".wav"   # default to WAV from our recorder

    try:
        result = transcribe(audio_bytes, suffix=suffix, language=language or None)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.exception("Transcription error")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {e}")

    if not result.text:
        return TranscribeResponse(
            text="", language=result.language,
            language_probability=result.lang_prob,
            duration_seconds=result.duration, word_count=0,
            success=False,
            error="No speech detected. Speak clearly and try again.",
        )

    return TranscribeResponse(**result.to_dict())
