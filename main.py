"""
Offline Multimodal AI Learning Companion — FastAPI Backend
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import image, explain, quiz, translate
from routers.progress import router as progress_router
from routers.pdf import router as pdf_router
from routers.flashcards import router as flashcards_router
from routers.transcribe import router as transcribe_router
from routers.speak import router as speak_router
from services.db_service import init_db

app = FastAPI(
    title="Offline AI Learning Companion",
    description="Locally-running AI assistant for students — OCR + LLM, no internet required.",
    version="6.0.0",
)

# Allow React dev server (localhost:5173) and production (localhost:4173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()

app.include_router(image.router,       prefix="/upload-image", tags=["OCR"])
app.include_router(pdf_router,         prefix="/upload-pdf",   tags=["PDF"])
app.include_router(explain.router,     prefix="/explain",      tags=["Explain"])
app.include_router(quiz.router,        prefix="/quiz",         tags=["Quiz"])
app.include_router(flashcards_router,  prefix="/flashcards",   tags=["Flashcards"])
app.include_router(transcribe_router,  prefix="/transcribe",   tags=["Voice"])
app.include_router(speak_router,       prefix="/speak",        tags=["TTS"])
app.include_router(translate.router,   prefix="/translate",    tags=["Translate"])
app.include_router(progress_router,    prefix="/progress",     tags=["Progress"])


@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "message": "Offline AI Learning Companion is running."}


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok"}
