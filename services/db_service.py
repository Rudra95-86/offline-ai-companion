"""
Database Service — SQLite progress tracker
Creates and manages a local SQLite database at backend/data/progress.db

Tables:
  sessions   — one row per study session (image upload)
  quiz_attempts — one row per quiz taken
"""

import os
import sqlite3
import logging
from datetime import datetime
from pathlib import Path

logger = logging.getLogger(__name__)

# ── Database path ──────────────────────────────────────────────────────────────
DB_DIR  = Path(__file__).parent.parent / "data"
DB_PATH = DB_DIR / "progress.db"


def get_connection() -> sqlite3.Connection:
    """Return a SQLite connection with row_factory set for dict-like rows."""
    DB_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")   # Better concurrent read performance
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


# ── Schema creation ────────────────────────────────────────────────────────────

def init_db():
    """Create tables if they don't exist. Safe to call on every startup."""
    with get_connection() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS sessions (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
                topic         TEXT    NOT NULL DEFAULT 'General',
                extracted_text TEXT   NOT NULL DEFAULT '',
                explanation   TEXT    NOT NULL DEFAULT '',
                language      TEXT    NOT NULL DEFAULT 'english',
                word_count    INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS quiz_attempts (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id    INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
                total_questions INTEGER NOT NULL DEFAULT 0,
                correct         INTEGER NOT NULL DEFAULT 0,
                language        TEXT    NOT NULL DEFAULT 'english',
                score_pct       REAL    NOT NULL DEFAULT 0.0
            );

            CREATE INDEX IF NOT EXISTS idx_sessions_created   ON sessions(created_at);
            CREATE INDEX IF NOT EXISTS idx_quiz_session        ON quiz_attempts(session_id);
        """)
    logger.info(f"Database initialised at {DB_PATH}")


# ── Sessions ───────────────────────────────────────────────────────────────────

def save_session(
    topic: str,
    extracted_text: str,
    explanation: str,
    language: str,
    word_count: int,
) -> int:
    """Insert a new session row. Returns the new session ID."""
    with get_connection() as conn:
        cur = conn.execute(
            """INSERT INTO sessions (topic, extracted_text, explanation, language, word_count)
               VALUES (?, ?, ?, ?, ?)""",
            (topic, extracted_text, explanation, language, word_count),
        )
        return cur.lastrowid


def save_quiz_attempt(
    session_id: int,
    total_questions: int,
    correct: int,
    language: str,
) -> int:
    """Insert a quiz attempt linked to a session. Returns attempt ID."""
    score_pct = round((correct / total_questions * 100) if total_questions > 0 else 0.0, 1)
    with get_connection() as conn:
        cur = conn.execute(
            """INSERT INTO quiz_attempts (session_id, total_questions, correct, language, score_pct)
               VALUES (?, ?, ?, ?, ?)""",
            (session_id, total_questions, correct, language, score_pct),
        )
        return cur.lastrowid


# ── History ────────────────────────────────────────────────────────────────────

def get_recent_sessions(limit: int = 20) -> list[dict]:
    """Return the most recent sessions with their best quiz score."""
    with get_connection() as conn:
        rows = conn.execute(
            """SELECT
                 s.id,
                 s.created_at,
                 s.topic,
                 s.language,
                 s.word_count,
                 substr(s.extracted_text, 1, 120) AS preview,
                 COUNT(q.id)                       AS quiz_count,
                 MAX(q.score_pct)                  AS best_score
               FROM sessions s
               LEFT JOIN quiz_attempts q ON q.session_id = s.id
               GROUP BY s.id
               ORDER BY s.created_at DESC
               LIMIT ?""",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def get_session_detail(session_id: int) -> dict | None:
    """Return full session data plus all quiz attempts for that session."""
    with get_connection() as conn:
        session = conn.execute(
            "SELECT * FROM sessions WHERE id = ?", (session_id,)
        ).fetchone()
        if not session:
            return None

        attempts = conn.execute(
            """SELECT id, created_at, total_questions, correct, score_pct, language
               FROM quiz_attempts WHERE session_id = ? ORDER BY created_at""",
            (session_id,),
        ).fetchall()

        return {
            **dict(session),
            "quiz_attempts": [dict(a) for a in attempts],
        }


# ── Stats ──────────────────────────────────────────────────────────────────────

def get_stats() -> dict:
    """Aggregate stats across all sessions and quiz attempts."""
    with get_connection() as conn:
        totals = conn.execute(
            """SELECT
                 COUNT(DISTINCT s.id)   AS total_sessions,
                 COUNT(q.id)            AS total_quizzes,
                 COALESCE(AVG(q.score_pct), 0)  AS avg_score,
                 COALESCE(MAX(q.score_pct), 0)  AS best_score,
                 COALESCE(SUM(s.word_count), 0) AS total_words
               FROM sessions s
               LEFT JOIN quiz_attempts q ON q.session_id = s.id"""
        ).fetchone()

        # Last 14 days of quiz scores for the chart
        daily = conn.execute(
            """SELECT
                 substr(q.created_at, 1, 10) AS day,
                 ROUND(AVG(q.score_pct), 1)  AS avg_score,
                 COUNT(q.id)                  AS attempts
               FROM quiz_attempts q
               WHERE q.created_at >= datetime('now', '-14 days')
               GROUP BY substr(q.created_at, 1, 10)
               ORDER BY day"""
        ).fetchall()

        # Topic breakdown
        topics = conn.execute(
            """SELECT
                 s.topic,
                 COUNT(DISTINCT s.id)          AS sessions,
                 COALESCE(AVG(q.score_pct), 0) AS avg_score
               FROM sessions s
               LEFT JOIN quiz_attempts q ON q.session_id = s.id
               GROUP BY s.topic
               ORDER BY sessions DESC
               LIMIT 8"""
        ).fetchall()

        return {
            "total_sessions":  totals["total_sessions"],
            "total_quizzes":   totals["total_quizzes"],
            "avg_score":       round(totals["avg_score"],  1),
            "best_score":      round(totals["best_score"], 1),
            "total_words":     totals["total_words"],
            "daily_scores":    [dict(r) for r in daily],
            "topic_breakdown": [dict(r) for r in topics],
        }


def delete_session(session_id: int) -> bool:
    """Delete a session and its quiz attempts (cascade). Returns True if found."""
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
        return cur.rowcount > 0


def clear_all_progress() -> None:
    """Wipe all sessions and quiz attempts."""
    with get_connection() as conn:
        conn.execute("DELETE FROM quiz_attempts")
        conn.execute("DELETE FROM sessions")
        conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('sessions','quiz_attempts')")
    logger.warning("All progress data cleared.")
