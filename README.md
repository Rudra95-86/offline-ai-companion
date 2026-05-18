# Offline Multimodal AI Learning Companion

An AI-powered study assistant that works **fully offline** after setup.
Upload a textbook photo → extract text → get a simple explanation → take a quiz.
Supports **English**, **Hindi**, and **Gujarati** responses.

```
User → React UI → FastAPI → OCR (Tesseract) → Gemma 3 (Ollama) → Response
```

---

## Table of Contents

1. [What it does](#what-it-does)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Installation](#installation)
6. [Running the app](#running-the-app)
7. [API reference](#api-reference)
8. [Running tests](#running-tests)
9. [Demo flow](#demo-flow)
10. [Changing the model](#changing-the-model)
11. [Troubleshooting](#troubleshooting)

---

## What it does

| Feature | Description |
|---|---|
| 📷 Image upload | Drag-and-drop or click to upload a textbook photo |
| 🔍 OCR | Extracts text automatically using Tesseract |
| 💡 Explain | Simplifies the content for a beginner (like explaining to a 10-year-old) |
| ❓ Quiz | Generates MCQ questions with 4 options, correct answer, and explanation |
| 🌐 Languages | Toggle between English, Hindi (हिंदी), and Gujarati (ગુજરાતી) |
| ✈️ Offline | Zero internet required after initial setup — all inference is local |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Backend | Python 3.10+, FastAPI, Uvicorn |
| OCR | Tesseract (default) or EasyOCR (optional) |
| LLM | Gemma 3 4B via Ollama (local, quantized) |
| HTTP client | httpx |
| Image processing | Pillow |

---

## Project structure

```
offline-ai-companion/
├── backend/
│   ├── main.py                    # FastAPI app entry point
│   ├── requirements.txt
│   ├── .env.example               # Copy to .env and edit
│   ├── routers/
│   │   ├── image.py               # POST /upload-image
│   │   ├── explain.py             # POST /explain
│   │   ├── quiz.py                # POST /quiz
│   │   └── translate.py           # POST /translate
│   ├── services/
│   │   ├── ocr_service.py         # Tesseract / EasyOCR wrapper
│   │   ├── llm_service.py         # Ollama HTTP client
│   │   └── prompt_templates.py    # All prompts (English, Hindi, Gujarati)
│   └── models/
│       └── schemas.py             # Pydantic request/response models
│
├── frontend/
│   ├── index.html
│   ├── vite.config.js             # Dev proxy → localhost:8000
│   ├── package.json
│   └── src/
│       ├── App.jsx                # Main app + state management
│       ├── index.css              # Design system
│       ├── main.jsx
│       ├── services/
│       │   └── api.js             # All fetch calls
│       └── components/
│           ├── ImageUploader.jsx
│           ├── TextDisplay.jsx
│           ├── ExplanationPanel.jsx
│           ├── QuizPanel.jsx
│           └── LanguageToggle.jsx
│
├── scripts/
│   ├── setup.sh                   # One-shot setup (Linux/macOS)
│   ├── setup_windows.bat          # One-shot setup (Windows)
│   └── test_api.py                # Smoke tests for all endpoints
│
└── README.md
```

---

## Prerequisites

Install these before running the setup script:

| Tool | Min version | Download |
|---|---|---|
| Python | 3.10 | https://python.org/downloads |
| Node.js | 18 | https://nodejs.org |
| Tesseract | 5.x | See below |
| Ollama | Latest | https://ollama.com/download |

### Installing Tesseract

**Ubuntu / Debian:**
```bash
sudo apt update
sudo apt install tesseract-ocr tesseract-ocr-hin
```

**macOS (Homebrew):**
```bash
brew install tesseract tesseract-lang
```

**Windows:**
Download the installer from:
https://github.com/UB-Mannheim/tesseract/wiki

During install, check **"Additional language data"** and select Hindi.

---

## Installation

### Option A — One-shot script (Linux/macOS)

```bash
git clone https://github.com/yourname/offline-ai-companion.git
cd offline-ai-companion
bash scripts/setup.sh
```

This script will:
1. Check Python and Node are available
2. Install Tesseract (Debian/Ubuntu only; macOS needs Homebrew)
3. Create a Python virtual environment and install backend deps
4. Install and configure Ollama
5. Download the Gemma 3 4B model (~2.5 GB, one-time)
6. Install frontend npm dependencies

---

### Option B — Manual step-by-step

#### Step 1 — Clone the repo

```bash
git clone https://github.com/yourname/offline-ai-companion.git
cd offline-ai-companion
```

#### Step 2 — Backend Python environment

```bash
cd backend
python3 -m venv venv

# Linux/macOS:
source venv/bin/activate

# Windows:
venv\Scripts\activate

pip install --upgrade pip
pip install -r requirements.txt
```

#### Step 3 — Backend config

```bash
cp .env.example .env
```

Edit `.env` if needed (the defaults work out of the box):

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=gemma3:4b
OLLAMA_TIMEOUT=120
OCR_ENGINE=auto
```

#### Step 4 — Install Ollama

Download from https://ollama.com/download and install for your OS.

#### Step 5 — Download the Gemma model

```bash
# Start Ollama first (it must be running before you can pull)
ollama serve          # Leave this running in its own terminal

# In a new terminal:
ollama pull gemma3:4b
```

This downloads ~2.5 GB once and caches it locally. After this, no internet is needed.

**Alternative models (if you need less RAM):**

| Model | Size | RAM needed | Notes |
|---|---|---|---|
| `gemma3:1b` | ~0.8 GB | 4 GB | Faster, less accurate |
| `gemma3:4b` | ~2.5 GB | 6 GB | **Recommended** |
| `gemma3:12b` | ~7 GB | 12 GB | Smarter, slower |

To use a different model, change `OLLAMA_MODEL` in `backend/.env`.

#### Step 6 — Frontend dependencies

```bash
cd frontend
npm install
```

---

## Running the app

You need **three processes** running simultaneously. Open three terminals:

### Terminal 1 — Ollama (LLM server)

```bash
ollama serve
```

Leave this running. On macOS/Windows, Ollama may already be running as a tray app — check before starting.

### Terminal 2 — FastAPI backend

```bash
cd backend
source venv/bin/activate      # Linux/macOS
# venv\Scripts\activate       # Windows

uvicorn main:app --reload --port 8000
```

Expected output:
```
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
```

### Terminal 3 — React frontend

```bash
cd frontend
npm run dev
```

Expected output:
```
  VITE v5.x.x  ready in 300ms
  ➜  Local:   http://localhost:5173/
```

### Open the app

Navigate to **http://localhost:5173** in your browser.

---

## API reference

All endpoints are served at `http://localhost:8000`.
Interactive docs: http://localhost:8000/docs

### `POST /upload-image`

Upload an image and extract text via OCR.

**Request:** `multipart/form-data` with field `file` (JPEG, PNG, WEBP, BMP, TIFF — max 10 MB)

**Response:**
```json
{
  "extracted_text": "Photosynthesis is the process...",
  "word_count": 47,
  "success": true,
  "error": null
}
```

---

### `POST /explain`

Explain text in simple, beginner-friendly language.

**Request:**
```json
{
  "text": "Photosynthesis is the process used by plants...",
  "language": "english"
}
```

`language` options: `"english"` | `"hindi"` | `"gujarati"`

**Response:**
```json
{
  "explanation": "Plants are like little food factories! They use sunlight...",
  "language": "english",
  "success": true
}
```

---

### `POST /quiz`

Generate multiple-choice questions from text.

**Request:**
```json
{
  "text": "Photosynthesis is the process used by plants...",
  "num_questions": 3,
  "language": "english"
}
```

**Response:**
```json
{
  "questions": [
    {
      "question_number": 1,
      "question": "What do plants use to make food?",
      "options": [
        {"label": "A", "text": "Wind energy"},
        {"label": "B", "text": "Sunlight"},
        {"label": "C", "text": "Rain water only"},
        {"label": "D", "text": "Soil minerals"}
      ],
      "correct_answer": "B",
      "explanation": "Plants use sunlight as the energy source in photosynthesis."
    }
  ],
  "total_questions": 3,
  "language": "english",
  "success": true
}
```

---

### `POST /translate`

Translate English text to Hindi or Gujarati.

**Request:**
```json
{
  "text": "Plants use sunlight to make food.",
  "target_language": "hindi"
}
```

**Response:**
```json
{
  "translated_text": "पौधे भोजन बनाने के लिए सूर्य के प्रकाश का उपयोग करते हैं।",
  "source_language": "english",
  "target_language": "hindi",
  "success": true
}
```

---

### `GET /health`

```json
{ "status": "ok" }
```

---

## Running tests

With the **backend running** (Ollama + FastAPI):

```bash
cd backend
source venv/bin/activate

# Basic run:
python ../scripts/test_api.py

# With full response output:
python ../scripts/test_api.py --verbose

# Test with Hindi responses:
python ../scripts/test_api.py --language hindi --translate-to hindi --verbose
```

Expected output:
```
Offline AI Learning Companion — API Smoke Tests
  Target: http://localhost:8000
  Language: english  |  Translate to: hindi

── Health check
  ✓ PASS  GET /health  (12ms)

── OCR — /upload-image
  ✓ PASS  POST /upload-image  (340ms)
         Preview: Photosynthesis is the process used by plants to convert…

── Explain — /explain  [english]
  ✓ PASS  POST /explain  (4821ms)

── Quiz — /quiz  [english]
  ✓ PASS  POST /quiz  (6103ms)
         Q1: What is the main purpose of photosynthesis?…

── Translate — /translate  [→ hindi]
  ✓ PASS  POST /translate  (2984ms)

── Edge cases / error handling
  ✓ PASS  POST /explain (too-short text)  (8ms)
  ✓ PASS  POST /explain (bad language)  (6ms)
  ✓ PASS  POST /upload-image (PDF instead of image)  (5ms)

──────────────────────────────────────────────────
  Results: 8/8 passed  (0 failed, 0 skipped)
```

---

## Demo flow

Follow these steps to give a live demo with no internet:

### 1. Turn off WiFi / unplug ethernet

Everything below runs entirely on your machine.

### 2. Confirm all three processes are running

```bash
# Check Ollama
curl http://localhost:11434/api/tags

# Check backend
curl http://localhost:8000/health
```

### 3. Open the app

http://localhost:5173

The header shows **● Offline** and a green **Backend online** dot.

### 4. Upload a textbook photo

- Drag a photo of any textbook page onto the upload area, or click to browse.
- OCR runs automatically — the extracted text appears within a few seconds.
- Click **Edit text** to fix any OCR errors before proceeding.

### 5. Explain the content

- Make sure the language is set to **English** (or switch to हिंदी / ગુજરાતી).
- Click **💡 Explain**.
- A beginner-friendly explanation appears in the blue panel.

### 6. Generate a quiz

- Click **❓ Generate Quiz** (choose 2–5 questions from the dropdown).
- Click each option to select your answer.
- Once all questions are answered, click **Show answers**.
- Green = correct, red = wrong. Your score is shown at the top.

### 7. Switch language mid-demo

- Change the language toggle to **हिंदी**.
- Click **Explain** again — the explanation comes back in Hindi.
- Click **Generate Quiz** again — questions are in Hindi.

---

## Changing the model

Edit `backend/.env`:

```env
OLLAMA_MODEL=gemma3:1b   # smaller, faster
```

Then pull the model:

```bash
ollama pull gemma3:1b
```

Restart the backend. No other changes needed.

---

## Troubleshooting

### "Ollama is not running"

```bash
ollama serve
```

On macOS, Ollama runs as a menu-bar app — look for the llama icon.

---

### OCR returns empty or garbled text

- Make sure the image is well-lit and in focus.
- Try a higher-res photo (at least 1000px wide).
- Switch to EasyOCR in `backend/.env`:
  ```env
  OCR_ENGINE=easyocr
  ```
  Then install it: `pip install easyocr`

---

### Quiz JSON parse error (422 response)

This means the model returned malformed JSON. Try:
1. Use a shorter text input (under 300 words works best).
2. Switch to a smarter model: `OLLAMA_MODEL=gemma3:12b`
3. Reduce `num_questions` to 2.

---

### "Model not found" from Ollama

```bash
ollama pull gemma3:4b
```

Make sure the model name in `.env` exactly matches what was pulled.

---

### Frontend shows "Backend offline"

1. Check that FastAPI is running: `uvicorn main:app --reload`
2. Check it's on port 8000: `curl http://localhost:8000/health`
3. Check there are no firewall rules blocking localhost connections.

---

### Tesseract not found on Windows

Set the path explicitly in `backend/.env`:

```env
# Add this line:
TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
```

Then add to `backend/services/ocr_service.py` at the top:

```python
import os
pytesseract.pytesseract.tesseract_cmd = os.getenv(
    "TESSERACT_CMD", "tesseract"
)
```

---

## Offline verification checklist

Before a demo, confirm:

- [ ] `ollama serve` is running
- [ ] `uvicorn main:app --reload` is running  
- [ ] `npm run dev` is running
- [ ] http://localhost:5173 loads with "● Offline" badge
- [ ] http://localhost:8000/health returns `{"status":"ok"}`
- [ ] WiFi is OFF
- [ ] `python scripts/test_api.py` shows all green

---

*Built with FastAPI · React · Tesseract · Gemma 3 · Ollama*
