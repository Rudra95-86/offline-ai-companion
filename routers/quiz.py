"""
Router: POST /quiz
Generates MCQs with difficulty-aware prompts.
"""

import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional

from services.llm_service import generate_quiz_json, check_ollama_running
from services.prompt_templates import get_quiz_prompt, VALID_DIFFICULTIES, DEFAULT_DIFFICULTY

router = APIRouter()
logger = logging.getLogger(__name__)

SUPPORTED_LANGUAGES = {"english", "hindi", "gujarati"}


class MCQOption(BaseModel):
    label: str
    text:  str

class MCQQuestion(BaseModel):
    question_number: int
    question:        str
    options:         List[MCQOption]
    correct_answer:  str
    explanation:     str

class QuizRequest(BaseModel):
    text:          str           = Field(..., min_length=10)
    num_questions: int           = Field(default=3, ge=1, le=10)
    language:      Optional[str] = Field(default="english")
    difficulty:    Optional[str] = Field(default=DEFAULT_DIFFICULTY)

class QuizResponse(BaseModel):
    questions:       List[MCQQuestion]
    total_questions: int
    language:        str
    difficulty:      str
    success:         bool          = True
    error:           Optional[str] = None


def _parse(raw: dict, expected: int) -> List[MCQQuestion]:
    data = raw.get("questions", [])
    if not isinstance(data, list) or len(data) == 0:
        raise ValueError("'questions' list missing or empty in LLM response.")
    parsed = []
    for i, q in enumerate(data[:expected]):
        try:
            options = [MCQOption(label=o["label"], text=o["text"]) for o in q.get("options", [])]
            parsed.append(MCQQuestion(
                question_number = q.get("question_number", i+1),
                question        = q["question"],
                options         = options,
                correct_answer  = q["correct_answer"],
                explanation     = q.get("explanation", ""),
            ))
        except KeyError as e:
            raise ValueError(f"Question {i+1} missing field: {e}")
    return parsed


@router.post("", response_model=QuizResponse, summary="Generate MCQ quiz with difficulty control")
def generate_quiz(req: QuizRequest):
    language   = (req.language   or "english").lower()
    difficulty = (req.difficulty or DEFAULT_DIFFICULTY).lower()

    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400,
            detail=f"Unsupported language '{language}'.")

    if difficulty not in VALID_DIFFICULTIES:
        raise HTTPException(status_code=400,
            detail=f"Unsupported difficulty '{difficulty}'. Choose: {', '.join(VALID_DIFFICULTIES)}")

    if not check_ollama_running():
        raise HTTPException(status_code=503, detail="Ollama is not running. Start: ollama serve")

    prompt = get_quiz_prompt(req.text, req.num_questions, language, difficulty)

    try:
        raw_json  = generate_quiz_json(prompt)
        questions = _parse(raw_json, req.num_questions)
        return QuizResponse(
            questions       = questions,
            total_questions = len(questions),
            language        = language,
            difficulty      = difficulty,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except Exception as e:
        logger.exception("Quiz generation failed")
        raise HTTPException(status_code=500, detail=f"LLM error: {e}")
