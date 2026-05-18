#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Offline AI Learning Companion — Setup Script (Linux / macOS)
# Run once after cloning the repo:  bash scripts/setup.sh
# ─────────────────────────────────────────────────────────────────────────────

set -e  # Exit immediately on any error

# ── Colours ──────────────────────────────────────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${GREEN}[INFO]${NC} $1"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }
section() { echo -e "\n${GREEN}━━━ $1 ━━━${NC}"; }

# ─────────────────────────────────────────────────────────────────────────────
section "1 / 6 — Checking prerequisites"
# ─────────────────────────────────────────────────────────────────────────────

command -v python3 &>/dev/null || error "Python 3 not found. Install Python 3.10+ first."
PY_VER=$(python3 -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
info "Python $PY_VER found."

command -v node &>/dev/null || error "Node.js not found. Install Node 18+ first."
NODE_VER=$(node -v)
info "Node $NODE_VER found."

command -v npm &>/dev/null || error "npm not found."
info "npm $(npm -v) found."

# ─────────────────────────────────────────────────────────────────────────────
section "2 / 6 — Installing Tesseract OCR (system package)"
# ─────────────────────────────────────────────────────────────────────────────

if command -v tesseract &>/dev/null; then
  info "Tesseract already installed: $(tesseract --version 2>&1 | head -1)"
else
  if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    info "Installing Tesseract via apt..."
    sudo apt-get update -qq
    sudo apt-get install -y tesseract-ocr tesseract-ocr-hin
    # tesseract-ocr-hin = Hindi language pack
  elif [[ "$OSTYPE" == "darwin"* ]]; then
    if command -v brew &>/dev/null; then
      info "Installing Tesseract via Homebrew..."
      brew install tesseract tesseract-lang
    else
      warn "Homebrew not found. Install Tesseract manually: https://brew.sh then 'brew install tesseract'"
    fi
  else
    warn "Unsupported OS for auto-install. Install Tesseract manually: https://tesseract-ocr.github.io/tessdoc/Installation.html"
  fi
fi

# ─────────────────────────────────────────────────────────────────────────────
section "3 / 6 — Setting up Python virtual environment & backend deps"
# ─────────────────────────────────────────────────────────────────────────────

cd "$(dirname "$0")/.."   # Move to project root

if [ ! -d "backend/venv" ]; then
  info "Creating virtual environment at backend/venv ..."
  python3 -m venv backend/venv
fi

info "Activating virtual environment..."
source backend/venv/bin/activate

info "Installing Python dependencies..."
pip install --upgrade pip -q
pip install -r backend/requirements.txt -q

info "Copying .env.example → backend/.env"
if [ ! -f "backend/.env" ]; then
  cp backend/.env.example backend/.env
  info "Created backend/.env — edit it to change model or OCR engine."
else
  warn "backend/.env already exists, skipping copy."
fi

deactivate

# ─────────────────────────────────────────────────────────────────────────────
section "4 / 6 — Installing Ollama"
# ─────────────────────────────────────────────────────────────────────────────

if command -v ollama &>/dev/null; then
  info "Ollama already installed: $(ollama -v 2>/dev/null || echo 'version unknown')"
else
  info "Downloading and installing Ollama..."
  if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    curl -fsSL https://ollama.com/install.sh | sh
  elif [[ "$OSTYPE" == "darwin"* ]]; then
    warn "On macOS, download Ollama from https://ollama.com/download and install the .app"
    warn "Then come back and re-run this script, or run step 5 manually."
    exit 0
  fi
fi

# ─────────────────────────────────────────────────────────────────────────────
section "5 / 6 — Downloading Gemma model"
# ─────────────────────────────────────────────────────────────────────────────

info "Starting Ollama server in background..."
ollama serve &>/tmp/ollama.log &
OLLAMA_PID=$!
sleep 3   # Give it a moment to start

MODEL="gemma3:4b"
info "Pulling model: $MODEL  (this may take several minutes on first run ~2-3 GB)"
ollama pull "$MODEL"

info "Model downloaded. Stopping temporary Ollama server..."
kill $OLLAMA_PID 2>/dev/null || true

# ─────────────────────────────────────────────────────────────────────────────
section "6 / 6 — Installing frontend dependencies"
# ─────────────────────────────────────────────────────────────────────────────

info "Installing React / Vite dependencies..."
cd frontend
npm install --silent
cd ..

# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  ✓  Setup complete!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "  To start the app, open TWO terminal windows:"
echo ""
echo "  Terminal 1 — Start Ollama:"
echo "    ollama serve"
echo ""
echo "  Terminal 2 — Start backend + frontend:"
echo "    cd backend && source venv/bin/activate && uvicorn main:app --reload"
echo "    (new tab) cd frontend && npm run dev"
echo ""
echo "  Then open: http://localhost:5173"
echo ""
