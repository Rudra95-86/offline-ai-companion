"""
TTS Service — offline text-to-speech using pyttsx3.

pyttsx3 uses the OS built-in engine:
  Windows → SAPI5  (built-in, no install needed)
  macOS   → NSSpeechSynthesizer
  Linux   → espeak (sudo apt install espeak)

No internet required. Works fully offline.
"""

import os
import time
import logging
import tempfile
import threading
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

TTS_RATE   = int(os.getenv("TTS_RATE",    "165"))
TTS_VOLUME = float(os.getenv("TTS_VOLUME", "1.0"))
TTS_VOICE  = os.getenv("TTS_VOICE",       "auto")

_tts_lock = threading.Lock()
_engine   = None


def _get_engine():
    global _engine
    if _engine is not None:
        return _engine
    try:
        import pyttsx3
        _engine = pyttsx3.init()
        _engine.setProperty("rate",   TTS_RATE)
        _engine.setProperty("volume", TTS_VOLUME)
        logger.info(f"pyttsx3 initialised (rate={TTS_RATE})")
        return _engine
    except ImportError:
        raise RuntimeError("pyttsx3 not installed. Run: pip install pyttsx3")
    except Exception as e:
        raise RuntimeError(f"TTS init failed: {e}")


def _reset_engine():
    global _engine
    try:
        if _engine:
            _engine.stop()
    except Exception:
        pass
    _engine = None


def _pick_voice(engine, language: str):
    """Select best available voice for the requested language."""
    if TTS_VOICE != "auto":
        try:
            engine.setProperty("voice", TTS_VOICE)
            return TTS_VOICE
        except Exception:
            pass

    try:
        voices = engine.getProperty("voices") or []
    except Exception:
        return None

    KEYWORDS = {
        "hindi":    ["hindi", "hi-in", "hi_in", "india"],
        "gujarati": ["gujarati", "gu-in", "gu_in"],
        "english":  ["english", "en-us", "en_us", "en-gb", "en_gb",
                     "zira", "david", "mark", "hazel", "susan"],
    }
    lang = language.lower()
    for kw in KEYWORDS.get(lang, KEYWORDS["english"]):
        for v in voices:
            haystack = f"{v.name} {v.id} {' '.join(v.languages or [])}".lower()
            if kw in haystack:
                engine.setProperty("voice", v.id)
                logger.info(f"Voice: {v.name!r} for {language!r}")
                return v.id

    # Fallback for Hindi/Gujarati: use any English voice
    if lang != "english":
        logger.warning(f"No {language!r} voice found, falling back to English.")
        for kw in KEYWORDS["english"]:
            for v in voices:
                if kw in f"{v.name} {v.id}".lower():
                    engine.setProperty("voice", v.id)
                    return v.id
    return None


def list_voices() -> list:
    try:
        eng = _get_engine()
        voices = eng.getProperty("voices") or []
        return [{"id": v.id, "name": v.name, "languages": v.languages} for v in voices]
    except Exception as e:
        logger.error(f"list_voices: {e}")
        return []


def speak_text(text: str, language: str = "english") -> dict:
    """Speak text aloud through system speakers. Blocks until done."""
    if not text or not text.strip():
        return {"success": False, "error": "Empty text"}
    text = text[:2000]  # truncate long explanations

    with _tts_lock:
        try:
            eng      = _get_engine()
            voice_id = _pick_voice(eng, language)
            t0       = time.perf_counter()
            eng.say(text)
            eng.runAndWait()
            elapsed  = time.perf_counter() - t0
            logger.info(f"TTS done: {len(text)} chars, {elapsed:.1f}s")
            return {
                "success":          True,
                "duration_seconds": round(elapsed, 2),
                "voice_used":       voice_id or "default",
                "chars_spoken":     len(text),
            }
        except Exception as e:
            logger.error(f"TTS speak error: {e}")
            _reset_engine()
            return {"success": False, "error": str(e)}


def speak_to_file(text: str, language: str = "english") -> Optional[bytes]:
    """Render speech to WAV bytes (for streaming to browser)."""
    if not text or not text.strip():
        return None
    text = text[:1000]

    with _tts_lock:
        tmp_path = None
        try:
            eng = _get_engine()
            _pick_voice(eng, language)
            tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
            tmp.close()
            tmp_path = tmp.name
            eng.save_to_file(text, tmp_path)
            eng.runAndWait()
            data = Path(tmp_path).read_bytes()
            return data if len(data) > 100 else None
        except Exception as e:
            logger.error(f"TTS file error: {e}")
            _reset_engine()
            return None
        finally:
            if tmp_path:
                Path(tmp_path).unlink(missing_ok=True)


def is_available() -> bool:
    try:
        _get_engine()
        return True
    except Exception:
        return False
