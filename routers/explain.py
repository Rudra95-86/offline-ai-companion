"""
Router: POST /explain
Takes extracted text + language + difficulty, returns an explanation.
"""

import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from services.llm_service import generate_explanation, check_ollama_running
from services.prompt_templates import get_explain_prompt, VALID_DIFFICULTIES, DEFAULT_DIFFICULTY

router = APIRouter()
logger = logging.getLogger(__name__)

SUPPORTED_LANGUAGES = {"english", "hindi", "gujarati"}


class ExplainRequest(BaseModel):
    text:       str            = Field(..., min_length=5)
    language:   Optional[str]  = Field(default="english")
    difficulty: Optional[str]  = Field(default=DEFAULT_DIFFICULTY,
        description="beginner | intermediate | advanced")

class ExplainResponse(BaseModel):
    explanation: str
    language:    str
    difficulty:  str
    success:     bool         = True
    error:       Optional[str] = None


@router.post("", response_model=ExplainResponse, summary="Explain text with difficulty control")
def explain_text(req: ExplainRequest):
    language   = (req.language   or "english").lower()
    difficulty = (req.difficulty or DEFAULT_DIFFICULTY).lower()

    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400,
            detail=f"Unsupported language '{language}'. Choose: {', '.join(SUPPORTED_LANGUAGES)}")

    if difficulty not in VALID_DIFFICULTIES:
        raise HTTPException(status_code=400,
            detail=f"Unsupported difficulty '{difficulty}'. Choose: {', '.join(VALID_DIFFICULTIES)}")

    if not check_ollama_running():
        raise HTTPException(status_code=503, detail="Ollama is not running. Start: ollama serve")

    prompt = get_explain_prompt(req.text, language, difficulty)

    try:
        explanation = generate_explanation(prompt)
        return ExplainResponse(explanation=explanation, language=language, difficulty=difficulty)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except Exception as e:
        logger.exception("Explanation generation failed")
        raise HTTPException(status_code=500, detail=f"LLM error: {e}")
