"""
Router: POST /flashcards
Generates flashcard pairs with difficulty-aware prompts.
"""

import json
import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional

from services.llm_service import _call_ollama, check_ollama_running
from services.prompt_templates import get_flashcard_prompt, VALID_DIFFICULTIES, DEFAULT_DIFFICULTY

router = APIRouter()
logger = logging.getLogger(__name__)

SUPPORTED_LANGUAGES = {"english", "hindi", "gujarati"}


class Flashcard(BaseModel):
    card_number: int
    front:       str
    back:        str
    hint:        Optional[str] = ""

class FlashcardRequest(BaseModel):
    text:       str           = Field(..., min_length=10)
    num_cards:  int           = Field(default=6, ge=2, le=20)
    language:   Optional[str] = Field(default="english")
    difficulty: Optional[str] = Field(default=DEFAULT_DIFFICULTY)

class FlashcardResponse(BaseModel):
    flashcards:  List[Flashcard]
    total_cards: int
    language:    str
    difficulty:  str
    success:     bool          = True
    error:       Optional[str] = None


def _parse(raw: dict, expected: int) -> List[Flashcard]:
    data = raw.get("flashcards", [])
    if not isinstance(data, list) or len(data) == 0:
        raise ValueError("'flashcards' list missing or empty.")
    parsed = []
    for i, c in enumerate(data[:expected]):
        try:
            parsed.append(Flashcard(
                card_number = c.get("card_number", i+1),
                front       = c["front"].strip(),
                back        = c["back"].strip(),
                hint        = c.get("hint", "").strip(),
            ))
        except KeyError as e:
            raise ValueError(f"Card {i+1} missing field: {e}")
    return parsed


@router.post("", response_model=FlashcardResponse, summary="Generate flashcards with difficulty control")
def generate_flashcards(req: FlashcardRequest):
    language   = (req.language   or "english").lower()
    difficulty = (req.difficulty or DEFAULT_DIFFICULTY).lower()

    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail=f"Unsupported language '{language}'.")

    if difficulty not in VALID_DIFFICULTIES:
        raise HTTPException(status_code=400,
            detail=f"Unsupported difficulty '{difficulty}'. Choose: {', '.join(VALID_DIFFICULTIES)}")

    if not check_ollama_running():
        raise HTTPException(status_code=503, detail="Ollama is not running. Start: ollama serve")

    prompt = get_flashcard_prompt(req.text, req.num_cards, language, difficulty)

    try:
        raw_str = _call_ollama(prompt, temperature=0.3, max_tokens=2000, json_mode=True)
        raw_str = raw_str.strip()
        if raw_str.startswith("```"):
            raw_str = raw_str.split("```")[1]
            if raw_str.startswith("json"):
                raw_str = raw_str[4:]
            raw_str = raw_str.strip()
        raw_json = json.loads(raw_str)
        cards    = _parse(raw_json, req.num_cards)
        return FlashcardResponse(
            flashcards  = cards,
            total_cards = len(cards),
            language    = language,
            difficulty  = difficulty,
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=422, detail="Model returned invalid JSON. Try shorter text.")
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except Exception as e:
        logger.exception("Flashcard generation failed")
        raise HTTPException(status_code=500, detail=f"LLM error: {e}")
