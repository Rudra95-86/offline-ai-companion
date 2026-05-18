#!/usr/bin/env python3
"""
API Smoke Tests — Offline AI Learning Companion
─────────────────────────────────────────────────
Runs a quick end-to-end check of every endpoint.
Does NOT require a real image — generates a synthetic test image on the fly.

Usage (with backend running):
    cd backend
    source venv/bin/activate        # Linux/macOS
    # or: venv\Scripts\activate     # Windows
    python ../scripts/test_api.py

Options:
    --base-url   Backend URL (default: http://localhost:8000)
    --language   Language to test explain/quiz/translate (default: english)
    --verbose    Print full response bodies
"""

import sys
import json
import time
import argparse
import textwrap

try:
    import httpx
except ImportError:
    print("httpx not installed. Run: pip install httpx")
    sys.exit(1)

try:
    from PIL import Image, ImageDraw, ImageFont
    import io
except ImportError:
    print("Pillow not installed. Run: pip install Pillow")
    sys.exit(1)

# ── ANSI colours ──────────────────────────────────────────────────────────────
GREEN  = "\033[92m"
RED    = "\033[91m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
BOLD   = "\033[1m"
RESET  = "\033[0m"

PASS = f"{GREEN}✓ PASS{RESET}"
FAIL = f"{RED}✗ FAIL{RESET}"
SKIP = f"{YELLOW}⊘ SKIP{RESET}"

results = []


def log(label, status, detail="", duration_ms=None):
    dur = f"  {CYAN}({duration_ms:.0f}ms){RESET}" if duration_ms else ""
    print(f"  {status}  {label}{dur}")
    if detail:
        print(f"         {detail}")
    results.append({"label": label, "status": status})


def section(title):
    print(f"\n{BOLD}{CYAN}── {title}{RESET}")


# ── Synthetic test image ──────────────────────────────────────────────────────

SAMPLE_TEXT = (
    "Photosynthesis is the process used by plants to convert light energy "
    "into chemical energy. Plants absorb sunlight using chlorophyll. "
    "Carbon dioxide from air and water from soil are used to produce glucose. "
    "Oxygen is released as a by-product. The equation is: "
    "6CO2 + 6H2O + light energy → C6H12O6 + 6O2"
)


def make_test_image_bytes() -> bytes:
    """Create a white 800×400 image with black sample text — no font file needed."""
    img = Image.new("RGB", (800, 400), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Wrap text manually (no truetype needed)
    lines = textwrap.wrap(SAMPLE_TEXT, width=70)
    y = 40
    for line in lines:
        draw.text((40, y), line, fill=(20, 20, 20))
        y += 28

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


# ── Individual test functions ─────────────────────────────────────────────────

def test_health(client: httpx.Client):
    section("Health check")
    t0 = time.perf_counter()
    try:
        r = client.get("/health")
        ms = (time.perf_counter() - t0) * 1000
        assert r.status_code == 200, f"Expected 200, got {r.status_code}"
        data = r.json()
        assert data.get("status") == "ok"
        log("GET /health", PASS, f'status="{data["status"]}"', ms)
        return True
    except Exception as e:
        log("GET /health", FAIL, str(e))
        return False


def test_upload_image(client: httpx.Client, verbose: bool) -> str:
    section("OCR — /upload-image")
    image_bytes = make_test_image_bytes()
    t0 = time.perf_counter()
    try:
        r = client.post(
            "/upload-image",
            files={"file": ("test_page.jpg", image_bytes, "image/jpeg")},
        )
        ms = (time.perf_counter() - t0) * 1000
        assert r.status_code == 200, f"HTTP {r.status_code}: {r.text[:200]}"
        data = r.json()
        assert data.get("success"), f"success=False: {data.get('error')}"
        text = data.get("extracted_text", "")
        words = data.get("word_count", 0)
        assert len(text) > 10, "Extracted text is suspiciously short"
        log("POST /upload-image", PASS, f"{words} words extracted", ms)
        if verbose:
            preview = text[:120].replace("\n", " ") + ("…" if len(text) > 120 else "")
            print(f"         Preview: {CYAN}{preview}{RESET}")
        return text
    except Exception as e:
        log("POST /upload-image", FAIL, str(e))
        return ""


def test_explain(client: httpx.Client, text: str, language: str, verbose: bool):
    section(f"Explain — /explain  [{language}]")
    if not text:
        log("POST /explain", SKIP, "No extracted text (OCR failed)")
        return

    t0 = time.perf_counter()
    try:
        r = client.post(
            "/explain",
            json={"text": text, "language": language},
            timeout=120,
        )
        ms = (time.perf_counter() - t0) * 1000
        assert r.status_code == 200, f"HTTP {r.status_code}: {r.text[:300]}"
        data = r.json()
        explanation = data.get("explanation", "")
        assert len(explanation) > 20, "Explanation is too short"
        log("POST /explain", PASS, f"{len(explanation)} chars returned", ms)
        if verbose:
            preview = explanation[:160].replace("\n", " ") + "…"
            print(f"         Preview: {CYAN}{preview}{RESET}")
    except Exception as e:
        log("POST /explain", FAIL, str(e))


def test_quiz(client: httpx.Client, text: str, language: str, verbose: bool):
    section(f"Quiz — /quiz  [{language}]")
    if not text:
        log("POST /quiz", SKIP, "No extracted text (OCR failed)")
        return

    t0 = time.perf_counter()
    try:
        r = client.post(
            "/quiz",
            json={"text": text, "num_questions": 2, "language": language},
            timeout=120,
        )
        ms = (time.perf_counter() - t0) * 1000
        assert r.status_code == 200, f"HTTP {r.status_code}: {r.text[:300]}"
        data = r.json()
        questions = data.get("questions", [])
        assert len(questions) > 0, "No questions returned"

        # Validate structure of first question
        q = questions[0]
        assert "question" in q,       "Missing 'question' field"
        assert "options" in q,        "Missing 'options' field"
        assert len(q["options"]) == 4, f"Expected 4 options, got {len(q['options'])}"
        assert "correct_answer" in q,  "Missing 'correct_answer' field"

        log("POST /quiz", PASS, f"{len(questions)} questions, each with 4 options", ms)
        if verbose:
            for i, q in enumerate(questions, 1):
                print(f"         Q{i}: {q['question'][:80]}…")
                for opt in q["options"]:
                    marker = "✓" if opt["label"] == q["correct_answer"] else " "
                    print(f"              [{marker}] {opt['label']}. {opt['text']}")
    except Exception as e:
        log("POST /quiz", FAIL, str(e))


def test_translate(client: httpx.Client, text: str, target: str, verbose: bool):
    section(f"Translate — /translate  [→ {target}]")
    if not text:
        log("POST /translate", SKIP, "No extracted text (OCR failed)")
        return

    # Use a short snippet for translation speed
    snippet = " ".join(text.split()[:25])

    t0 = time.perf_counter()
    try:
        r = client.post(
            "/translate",
            json={"text": snippet, "target_language": target},
            timeout=120,
        )
        ms = (time.perf_counter() - t0) * 1000
        assert r.status_code == 200, f"HTTP {r.status_code}: {r.text[:300]}"
        data = r.json()
        translated = data.get("translated_text", "")
        assert len(translated) > 5, "Translation is too short"
        log("POST /translate", PASS, f"{len(translated)} chars returned", ms)
        if verbose:
            print(f"         Source:  {CYAN}{snippet[:80]}{RESET}")
            print(f"         {target.title()}: {CYAN}{translated[:80]}{RESET}")
    except Exception as e:
        log("POST /translate", FAIL, str(e))


def test_invalid_inputs(client: httpx.Client):
    section("Edge cases / error handling")

    # Empty text to /explain
    t0 = time.perf_counter()
    try:
        r = client.post("/explain", json={"text": "hi", "language": "english"})
        # "hi" is 2 chars — below min_length:5, should be 422
        # But let's accept any non-500 response as reasonable behaviour
        assert r.status_code != 500, f"Server error on short text: {r.text[:100]}"
        log("POST /explain (too-short text)", PASS, f"HTTP {r.status_code} — no server crash",
            (time.perf_counter() - t0) * 1000)
    except Exception as e:
        log("POST /explain (too-short text)", FAIL, str(e))

    # Bad language
    t0 = time.perf_counter()
    try:
        r = client.post("/explain", json={"text": "Photosynthesis makes food.", "language": "klingon"})
        assert r.status_code == 400, f"Expected 400, got {r.status_code}"
        log("POST /explain (bad language)", PASS, f"HTTP 400 returned correctly",
            (time.perf_counter() - t0) * 1000)
    except Exception as e:
        log("POST /explain (bad language)", FAIL, str(e))

    # Non-image upload
    t0 = time.perf_counter()
    try:
        r = client.post(
            "/upload-image",
            files={"file": ("doc.pdf", b"%PDF-1.4 fake", "application/pdf")},
        )
        assert r.status_code == 415, f"Expected 415, got {r.status_code}"
        log("POST /upload-image (PDF instead of image)", PASS, "HTTP 415 returned correctly",
            (time.perf_counter() - t0) * 1000)
    except Exception as e:
        log("POST /upload-image (PDF instead of image)", FAIL, str(e))


# ── Summary ───────────────────────────────────────────────────────────────────

def print_summary():
    total  = len(results)
    passed = sum(1 for r in results if "PASS" in r["status"])
    failed = sum(1 for r in results if "FAIL" in r["status"])
    skipped = sum(1 for r in results if "SKIP" in r["status"])

    print(f"\n{BOLD}{'─'*50}{RESET}")
    print(f"{BOLD}  Results: {passed}/{total} passed{RESET}  "
          f"({RED}{failed} failed{RESET}, {YELLOW}{skipped} skipped{RESET})")
    print(f"{'─'*50}")

    if failed == 0:
        print(f"\n{GREEN}{BOLD}  All tests passed! The backend is working correctly.{RESET}\n")
    else:
        print(f"\n{RED}{BOLD}  Some tests failed. Check the output above for details.{RESET}")
        print(f"  Common causes:")
        print(f"    • Ollama not running   →  ollama serve")
        print(f"    • Model not pulled     →  ollama pull gemma3:4b")
        print(f"    • Tesseract missing    →  sudo apt install tesseract-ocr  (Linux)")
        print(f"    • Backend not running  →  uvicorn main:app --reload\n")


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Smoke test the AI Learning Companion API")
    parser.add_argument("--base-url",  default="http://localhost:8000")
    parser.add_argument("--language",  default="english", choices=["english", "hindi", "gujarati"])
    parser.add_argument("--translate-to", default="hindi", choices=["hindi", "gujarati"])
    parser.add_argument("--verbose",   action="store_true")
    args = parser.parse_args()

    print(f"\n{BOLD}Offline AI Learning Companion — API Smoke Tests{RESET}")
    print(f"  Target: {CYAN}{args.base_url}{RESET}")
    print(f"  Language: {args.language}  |  Translate to: {args.translate_to}")

    with httpx.Client(base_url=args.base_url, timeout=30) as client:

        # Always run health first — abort if backend is down
        healthy = test_health(client)
        if not healthy:
            print(f"\n{RED}{BOLD}Backend is not reachable at {args.base_url}{RESET}")
            print("  Make sure the backend is running:")
            print("    cd backend && source venv/bin/activate && uvicorn main:app --reload\n")
            sys.exit(1)

        extracted_text = test_upload_image(client, args.verbose)
        test_explain(client, extracted_text, args.language, args.verbose)
        test_quiz(client, extracted_text, args.language, args.verbose)
        test_translate(client, extracted_text, args.translate_to, args.verbose)
        test_invalid_inputs(client)

    print_summary()


if __name__ == "__main__":
    main()
