"""
Router: /progress
All endpoints for saving and retrieving student progress.

POST  /progress/session      — save a study session
POST  /progress/quiz         — save a quiz attempt
GET   /progress/history      — recent session list
GET   /progress/stats        — aggregate stats + chart data
GET   /progress/session/{id} — single session detail
DELETE /progress/session/{id} — delete a session
DELETE /progress/all         — clear everything
"""

import logging
from fastapi import APIRouter, HTTPException, Query

from models.progress_schemas import (
    SaveSessionRequest,  SaveSessionResponse,
    SaveQuizRequest,     SaveQuizResponse,
    HistoryResponse,     SessionSummary,
    StatsResponse,       DailyScore, TopicStat,
    DeleteResponse,
)
from services.db_service import (
    save_session, save_quiz_attempt,
    get_recent_sessions, get_session_detail,
    get_stats, delete_session, clear_all_progress,
)

router  = APIRouter()
logger  = logging.getLogger(__name__)


# ── Save a session ────────────────────────────────────────────────────────────

@router.post("/session", response_model=SaveSessionResponse,
             summary="Save a study session to the progress tracker")
def create_session(req: SaveSessionRequest):
    try:
        sid = save_session(
            topic=req.topic,
            extracted_text=req.extracted_text,
            explanation=req.explanation,
            language=req.language,
            word_count=req.word_count,
        )
        logger.info(f"Session saved: id={sid} topic={req.topic!r}")
        return SaveSessionResponse(session_id=sid)
    except Exception as e:
        logger.exception("Failed to save session")
        raise HTTPException(status_code=500, detail=str(e))


# ── Save a quiz attempt ───────────────────────────────────────────────────────

@router.post("/quiz", response_model=SaveQuizResponse,
             summary="Record a quiz attempt score")
def record_quiz(req: SaveQuizRequest):
    if req.correct > req.total_questions:
        raise HTTPException(
            status_code=400,
            detail=f"correct ({req.correct}) cannot exceed total_questions ({req.total_questions})"
        )
    try:
        attempt_id = save_quiz_attempt(
            session_id=req.session_id,
            total_questions=req.total_questions,
            correct=req.correct,
            language=req.language,
        )
        score_pct = round(req.correct / req.total_questions * 100, 1)
        logger.info(f"Quiz attempt saved: id={attempt_id} score={score_pct}%")
        return SaveQuizResponse(attempt_id=attempt_id, score_pct=score_pct)
    except Exception as e:
        logger.exception("Failed to save quiz attempt")
        raise HTTPException(status_code=500, detail=str(e))


# ── Session history ───────────────────────────────────────────────────────────

@router.get("/history", response_model=HistoryResponse,
            summary="Get recent study session history")
def session_history(limit: int = Query(default=20, ge=1, le=100)):
    try:
        raw = get_recent_sessions(limit=limit)
        sessions = [SessionSummary(**r) for r in raw]
        return HistoryResponse(sessions=sessions, total=len(sessions))
    except Exception as e:
        logger.exception("Failed to fetch history")
        raise HTTPException(status_code=500, detail=str(e))


# ── Aggregate stats ───────────────────────────────────────────────────────────

@router.get("/stats", response_model=StatsResponse,
            summary="Get aggregate progress statistics and chart data")
def progress_stats():
    try:
        raw = get_stats()
        return StatsResponse(
            total_sessions=raw["total_sessions"],
            total_quizzes=raw["total_quizzes"],
            avg_score=raw["avg_score"],
            best_score=raw["best_score"],
            total_words=raw["total_words"],
            daily_scores=[DailyScore(**d) for d in raw["daily_scores"]],
            topic_breakdown=[TopicStat(**t) for t in raw["topic_breakdown"]],
        )
    except Exception as e:
        logger.exception("Failed to fetch stats")
        raise HTTPException(status_code=500, detail=str(e))


# ── Single session detail ─────────────────────────────────────────────────────

@router.get("/session/{session_id}", summary="Get full detail for one session")
def session_detail(session_id: int):
    detail = get_session_detail(session_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Session {session_id} not found.")
    return detail


# ── Delete one session ────────────────────────────────────────────────────────

@router.delete("/session/{session_id}", response_model=DeleteResponse,
               summary="Delete a session and its quiz attempts")
def remove_session(session_id: int):
    found = delete_session(session_id)
    if not found:
        raise HTTPException(status_code=404, detail=f"Session {session_id} not found.")
    return DeleteResponse(success=True, message=f"Session {session_id} deleted.")


# ── Clear all progress ────────────────────────────────────────────────────────

@router.delete("/all", response_model=DeleteResponse,
               summary="Wipe all progress data (irreversible)")
def wipe_all():
    try:
        clear_all_progress()
        return DeleteResponse(success=True, message="All progress data cleared.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
