"""
Router: /speak

POST /speak          — speak text through system speakers (server-side audio)
POST /speak/audio    — return WAV audio bytes to play in the browser
GET  /speak/voices   — list available TTS voices on this system
GET  /speak/status   — check TTS availability
"""

import logging
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from typing import Optional, List

from services.tts_service import (
    speak_text, speak_to_file, list_voices, is_available,
)

router = APIRouter()
logger = logging.getLogger(__name__)

SUPPORTED_LANGUAGES = {"english", "hindi", "gujarati"}


# ── Schemas ───────────────────────────────────────────────────────────────────

class SpeakRequest(BaseModel):
    text:     str = Field(..., min_length=1, description="Text to speak.")
    language: str = Field(default="english",  description="english | hindi | gujarati")

class SpeakResponse(BaseModel):
    success:          bool
    duration_seconds: Optional[float] = None
    voice_used:       Optional[str]   = None
    chars_spoken:     Optional[int]   = None
    error:            Optional[str]   = None

class VoiceInfo(BaseModel):
    id:        str
    name:      str
    languages: Optional[List] = None

class StatusResponse(BaseModel):
    available:   bool
    engine:      str
    voice_count: int


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/status", response_model=StatusResponse,
            summary="Check TTS availability")
def tts_status():
    avail  = is_available()
    voices = list_voices() if avail else []
    return StatusResponse(
        available   = avail,
        engine      = "pyttsx3/SAPI5" if avail else "unavailable",
        voice_count = len(voices),
    )


@router.get("/voices", summary="List available TTS voices on this system")
def tts_voices():
    voices = list_voices()
    return {"voices": voices, "total": len(voices)}


@router.post("", response_model=SpeakResponse,
             summary="Speak text through the server's system speakers")
def speak(req: SpeakRequest):
    """
    Speaks text aloud through the speakers of the machine running the backend.
    For students running everything locally, this plays through their speakers.

    - Blocks until speech is complete (usually 1–15 seconds depending on length)
    - Language selection chooses the appropriate OS voice
    - Falls back to English if the requested language voice isn't installed
    """
    lang = req.language.lower()
    if lang not in SUPPORTED_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language: {lang!r}. Choose: english, hindi, gujarati"
        )

    if not is_available():
        raise HTTPException(
            status_code=503,
            detail="TTS engine not available. Run: pip install pyttsx3"
        )

    result = speak_text(req.text, lang)
    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error", "TTS failed"))

    return SpeakResponse(**result)


@router.post("/audio", summary="Return spoken audio as WAV bytes for browser playback")
def speak_audio(req: SpeakRequest):
    """
    Renders text to speech and returns the WAV audio file.
    The browser can play this directly using the Web Audio API.

    Better for production use than /speak since audio plays in the browser
    rather than through the server's speakers.
    """
    lang = req.language.lower()
    if lang not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail=f"Unsupported language: {lang!r}")

    if not is_available():
        raise HTTPException(
            status_code=503,
            detail="TTS engine not available. Run: pip install pyttsx3"
        )

    wav_bytes = speak_to_file(req.text, lang)
    if not wav_bytes:
        raise HTTPException(status_code=500, detail="TTS audio generation failed.")

    return Response(
        content     = wav_bytes,
        media_type  = "audio/wav",
        headers     = {"Content-Disposition": "inline; filename=speech.wav"},
    )
