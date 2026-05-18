"""
Router: POST /translate
Translates English text into Hindi or Gujarati using the local LLM.
"""

import logging
from fastapi import APIRouter, HTTPException

from models.schemas import TranslateRequest, TranslateResponse
from services.llm_service import generate_translation, check_ollama_running
from services.prompt_templates import get_translate_prompt

router = APIRouter()
logger = logging.getLogger(__name__)

SUPPORTED_TARGET_LANGUAGES = {"hindi", "gujarati"}


@router.post("", response_model=TranslateResponse, summary="Translate text to Hindi or Gujarati")
def translate_text(req: TranslateRequest):
    """
    Translate English text into Hindi or Gujarati using the local LLM.

    - `target_language`: 'hindi' | 'gujarati'
    """
    target = req.target_language.lower()

    if target not in SUPPORTED_TARGET_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported target language '{target}'. Choose from: {', '.join(SUPPORTED_TARGET_LANGUAGES)}",
        )

    if not check_ollama_running():
        raise HTTPException(
            status_code=503,
            detail="Ollama is not running. Start it with: ollama serve",
        )

    prompt = get_translate_prompt(req.text, target)

    try:
        translated = generate_translation(prompt)
        return TranslateResponse(
            translated_text=translated,
            target_language=target,
        )

    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except Exception as e:
        logger.exception("Translation failed")
        raise HTTPException(status_code=500, detail=f"LLM error: {str(e)}")
