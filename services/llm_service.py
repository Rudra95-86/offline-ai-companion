"""
LLM Service — connects to a locally running Ollama instance.

Ollama exposes a simple HTTP API on localhost:11434.
This service wraps it with:
  - Configurable model name (default: gemma3:4b)
  - Temperature and max_token controls
  - JSON-mode helper for structured outputs (quiz)
  - Retry logic for transient failures
  - Clear error messages when Ollama isn't running
"""

import os
import json
import logging
import time
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

# ── Configuration (override via .env) ─────────────────────────────────────────

OLLAMA_BASE_URL  = os.getenv("OLLAMA_BASE_URL",  "http://localhost:11434")
OLLAMA_MODEL     = os.getenv("OLLAMA_MODEL",     "gemma3:4b")
OLLAMA_TIMEOUT   = float(os.getenv("OLLAMA_TIMEOUT", "120"))   # seconds
MAX_RETRIES      = int(os.getenv("OLLAMA_MAX_RETRIES", "2"))


# ── Health check ──────────────────────────────────────────────────────────────

def check_ollama_running() -> bool:
    """Returns True if Ollama is reachable on localhost."""
    try:
        r = httpx.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        return r.status_code == 200
    except Exception:
        return False


def list_available_models() -> list:
    """Returns a list of model names available in the local Ollama instance."""
    try:
        r = httpx.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        data = r.json()
        return [m["name"] for m in data.get("models", [])]
    except Exception:
        return []


# ── Core inference ────────────────────────────────────────────────────────────

def _call_ollama(
    prompt: str,
    temperature: float = 0.7,
    max_tokens: int = 1024,
    json_mode: bool = False,
) -> str:
    """
    Send a prompt to the Ollama /api/generate endpoint.
    Returns the model's response as a plain string.
    """
    payload = {
        "model":  OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": temperature,
            "num_predict": max_tokens,
            "top_p": 0.9,
            "repeat_penalty": 1.1,
        },
    }

    # Ask Ollama to return JSON when we need structured output
    if json_mode:
        payload["format"] = "json"

    for attempt in range(1, MAX_RETRIES + 2):
        try:
            with httpx.Client(timeout=OLLAMA_TIMEOUT) as client:
                response = client.post(
                    f"{OLLAMA_BASE_URL}/api/generate",
                    json=payload,
                )
            response.raise_for_status()
            data = response.json()
            return data.get("response", "").strip()

        except httpx.ConnectError:
            raise ConnectionError(
                "Cannot reach Ollama. Make sure it is running: ollama serve"
            )
        except httpx.TimeoutException:
            if attempt <= MAX_RETRIES:
                logger.warning(f"Ollama timeout (attempt {attempt}/{MAX_RETRIES}), retrying...")
                time.sleep(2)
                continue
            raise TimeoutError(
                f"Ollama did not respond within {OLLAMA_TIMEOUT}s. "
                "Try a smaller/faster model or increase OLLAMA_TIMEOUT in .env"
            )
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"Ollama HTTP error {e.response.status_code}: {e.response.text}")

    raise RuntimeError("LLM inference failed after all retries.")


# ── Task-specific wrappers ────────────────────────────────────────────────────

def generate_explanation(prompt: str) -> str:
    """
    Generate a student-friendly explanation.
    Uses moderate temperature for natural, readable prose.
    """
    logger.info(f"Generating explanation with model={OLLAMA_MODEL}")
    return _call_ollama(prompt, temperature=0.6, max_tokens=512)


def generate_quiz_json(prompt: str) -> dict:
    """
    Generate MCQ quiz questions as structured JSON.
    Uses low temperature + JSON mode for reliable structure.

    Returns parsed dict with a 'questions' key.
    Raises ValueError if the model output cannot be parsed as JSON.
    """
    logger.info(f"Generating quiz JSON with model={OLLAMA_MODEL}")
    raw = _call_ollama(prompt, temperature=0.3, max_tokens=1500, json_mode=True)

    # Strip any accidental markdown code fences the model might add
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
        raw = raw.strip()

    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse quiz JSON: {e}\nRaw output:\n{raw}")
        raise ValueError(
            f"Model returned invalid JSON. Raw output (first 300 chars): {raw[:300]}"
        )


def generate_translation(prompt: str) -> str:
    """
    Translate text to a target language.
    Uses low temperature for accuracy over creativity.
    """
    logger.info(f"Generating translation with model={OLLAMA_MODEL}")
    return _call_ollama(prompt, temperature=0.2, max_tokens=1024)
