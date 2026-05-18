"""
Whisper Service - offline speech-to-text using faster-whisper.
Windows-safe version: reads WAV directly using soundfile/scipy,
no ffmpeg or pydub needed.
"""

import os
import io
import time
import struct
import logging
import tempfile
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

WHISPER_MODEL    = os.getenv("WHISPER_MODEL",    "base")
WHISPER_DEVICE   = os.getenv("WHISPER_DEVICE",   "cpu")
WHISPER_LANGUAGE = os.getenv("WHISPER_LANGUAGE", None)
WHISPER_THREADS  = int(os.getenv("WHISPER_THREADS", "4"))

MODELS_DIR = Path(__file__).parent.parent.parent / "models" / "whisper"
MODELS_DIR.mkdir(parents=True, exist_ok=True)

_model = None


def _load():
    global _model
    if _model is not None:
        return _model
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        raise RuntimeError("faster-whisper not installed. Run: pip install faster-whisper")
    logger.info(f"Loading Whisper '{WHISPER_MODEL}' on {WHISPER_DEVICE}...")
    t0 = time.perf_counter()
    _model = WhisperModel(
        WHISPER_MODEL,
        device=WHISPER_DEVICE,
        compute_type="int8",
        cpu_threads=WHISPER_THREADS,
        download_root=str(MODELS_DIR),
    )
    logger.info(f"Whisper loaded in {time.perf_counter()-t0:.1f}s")
    return _model


class TranscriptResult:
    def __init__(self, text, language, lang_prob, duration):
        self.text      = text
        self.language  = language
        self.lang_prob = lang_prob
        self.duration  = duration

    def to_dict(self):
        return {
            "text":                 self.text,
            "language":             self.language,
            "language_probability": round(self.lang_prob, 3),
            "duration_seconds":     round(self.duration, 2),
            "word_count":           len(self.text.split()) if self.text else 0,
        }


# ── WAV inspector ─────────────────────────────────────────────────────────────

def _inspect_wav(data: bytes) -> dict:
    """
    Parse WAV header to verify it is valid and log its properties.
    Returns a dict with fields, or {'valid': False} on failure.
    """
    try:
        if len(data) < 44:
            return {"valid": False, "reason": f"too short ({len(data)} bytes)"}
        riff = data[0:4]
        if riff != b"RIFF":
            return {"valid": False, "reason": f"not RIFF (got {riff!r})"}
        wave = data[8:12]
        if wave != b"WAVE":
            return {"valid": False, "reason": f"not WAVE (got {wave!r})"}
        # fmt chunk
        channels   = struct.unpack_from("<H", data, 22)[0]
        sample_rate = struct.unpack_from("<I", data, 24)[0]
        bits        = struct.unpack_from("<H", data, 34)[0]
        data_size   = len(data) - 44
        duration    = data_size / (sample_rate * channels * (bits // 8)) if sample_rate else 0
        return {
            "valid": True,
            "channels": channels,
            "sample_rate": sample_rate,
            "bits": bits,
            "total_bytes": len(data),
            "data_bytes": data_size,
            "duration_sec": round(duration, 2),
        }
    except Exception as e:
        return {"valid": False, "reason": str(e)}


# ── Audio to numpy (no ffmpeg) ────────────────────────────────────────────────

def _wav_bytes_to_numpy(wav_bytes: bytes):
    """
    Convert WAV bytes directly to a float32 numpy array at 16kHz.
    Uses only soundfile + scipy — no ffmpeg required.
    Returns (numpy_array, sample_rate) or raises ValueError.
    """
    import numpy as np

    # Try soundfile first (handles PCM WAV perfectly)
    try:
        import soundfile as sf
        buf = io.BytesIO(wav_bytes)
        data, sr = sf.read(buf, dtype="float32")
        logger.info(f"soundfile read: shape={data.shape} sr={sr}")

        # Mono
        if len(data.shape) > 1:
            data = data.mean(axis=1)

        # Resample to 16kHz if needed
        if sr != 16000:
            from scipy.signal import resample as scipy_resample
            n    = int(len(data) * 16000 / sr)
            data = scipy_resample(data, n).astype(np.float32)
            sr   = 16000

        return data, sr

    except Exception as e:
        logger.warning(f"soundfile failed: {e}")

    # Fallback: raw struct parsing for standard 16-bit PCM WAV
    try:
        info = _inspect_wav(wav_bytes)
        if not info["valid"]:
            raise ValueError(f"Invalid WAV: {info.get('reason','unknown')}")

        sr   = info["sample_rate"]
        bits = info["bits"]
        ch   = info["channels"]

        if bits == 16:
            n_samples = (len(wav_bytes) - 44) // 2
            raw = struct.unpack_from(f"<{n_samples}h", wav_bytes, 44)
            data = np.array(raw, dtype=np.float32) / 32768.0
        elif bits == 32:
            n_samples = (len(wav_bytes) - 44) // 4
            raw = struct.unpack_from(f"<{n_samples}f", wav_bytes, 44)
            data = np.array(raw, dtype=np.float32)
        else:
            raise ValueError(f"Unsupported bit depth: {bits}")

        if ch == 2:
            data = data.reshape(-1, 2).mean(axis=1)

        if sr != 16000:
            from scipy.signal import resample as scipy_resample
            n    = int(len(data) * 16000 / sr)
            data = scipy_resample(data, n).astype(np.float32)

        logger.info(f"struct-parsed WAV: {len(data)} samples at 16kHz")
        return data, 16000

    except Exception as e:
        raise ValueError(f"Could not parse audio: {e}")


def _write_whisper_wav(audio_np, sample_rate: int) -> str:
    """
    Write a numpy float32 array as a clean 16kHz mono WAV file
    that faster-whisper can always read. Returns the temp file path.
    """
    import numpy as np
    import soundfile as sf

    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    sf.write(tmp.name, audio_np.astype(np.float32), sample_rate, subtype="PCM_16")
    return tmp.name


# ── Hallucination filter ──────────────────────────────────────────────────────

_HALLUCINATIONS = {
    "", ".", "thank you", "thanks", "thanks for watching",
    "thank you.", "thank you very much.", "thank you for watching.",
    "[music]", "[silence]", "(music)", "you", "bye", "bye.",
    "hello", "hello.", "hi", "hi.", "okay", "okay.",
}

def _is_hallucination(text: str) -> bool:
    return text.lower().strip(" .,!?") in _HALLUCINATIONS


# ── Main transcription ────────────────────────────────────────────────────────

def transcribe(
    audio_bytes: bytes,
    suffix: str = ".wav",
    language: Optional[str] = None,
) -> TranscriptResult:
    """
    Transcribe audio bytes to text using local Whisper.
    Decodes WAV to numpy internally — no ffmpeg needed.
    """
    model = _load()

    # ── Log what arrived ──────────────────────────────────────────────────────
    info = _inspect_wav(audio_bytes)
    logger.info(f"Incoming audio: suffix={suffix!r} size={len(audio_bytes)} wav_info={info}")

    clean_path = None
    try:
        # Decode WAV → numpy float32 at 16kHz
        audio_np, sr = _wav_bytes_to_numpy(audio_bytes)
        logger.info(f"Decoded audio: {len(audio_np)} samples, {sr}Hz, {len(audio_np)/sr:.2f}s")

        if len(audio_np) / sr < 0.3:
            return TranscriptResult(
                text="", language="en", lang_prob=0.0, duration=len(audio_np)/sr
            )

        # Write clean WAV for Whisper
        clean_path = _write_whisper_wav(audio_np, sr)
        logger.info(f"Wrote clean WAV: {clean_path}")

        lang_override = language or WHISPER_LANGUAGE

        segments_iter, winfo = model.transcribe(
            clean_path,
            language=lang_override,
            task="transcribe",
            beam_size=5,
            best_of=5,
            temperature=[0.0, 0.2, 0.4, 0.6],
            vad_filter=False,
            no_speech_threshold=0.6,
            log_prob_threshold=-1.0,
            compression_ratio_threshold=2.4,
            condition_on_previous_text=False,
        )

        segments  = list(segments_iter)
        full_text = " ".join(s.text.strip() for s in segments if s.text.strip()).strip()

        if _is_hallucination(full_text):
            logger.info(f"Hallucination filtered: {full_text!r}")
            full_text = ""

        logger.info(
            f"Whisper: {len(full_text)} chars | "
            f"lang={winfo.language}({winfo.language_probability:.0%}) | "
            f"dur={winfo.duration:.2f}s | segs={len(segments)}"
        )

        return TranscriptResult(
            text      = full_text,
            language  = winfo.language,
            lang_prob = winfo.language_probability,
            duration  = winfo.duration,
        )

    except Exception as e:
        logger.error(f"Transcription error: {e}", exc_info=True)
        raise ValueError(f"Transcription failed: {e}")
    finally:
        if clean_path:
            Path(clean_path).unlink(missing_ok=True)


def is_loaded() -> bool:
    return _model is not None
