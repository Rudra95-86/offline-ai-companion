/**
 * API service — all calls to the FastAPI backend.
 */
const BASE = ''

async function handleResponse(res) {
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try { const body = await res.json(); detail = body.detail || JSON.stringify(body) } catch (_) {}
    throw new Error(detail)
  }
  return res.json()
}

export async function uploadImage(file) {
  const form = new FormData()
  form.append('file', file)
  return handleResponse(await fetch(`${BASE}/upload-image`, { method: 'POST', body: form }))
}

export async function explainText(text, language = 'english', difficulty = 'beginner') {
  return handleResponse(await fetch(`${BASE}/explain`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language, difficulty }),
  }))
}

export async function generateQuiz(text, numQuestions = 3, language = 'english', difficulty = 'beginner') {
  return handleResponse(await fetch(`${BASE}/quiz`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, num_questions: numQuestions, language, difficulty }),
  }))
}

export async function translateText(text, targetLanguage) {
  return handleResponse(await fetch(`${BASE}/translate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target_language: targetLanguage }),
  }))
}

export async function checkHealth() {
  try { return (await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(3000) })).ok }
  catch (_) { return false }
}

// ── Progress tracker ──────────────────────────────────────────────────────────

export async function saveSession({ topic, extractedText, explanation, language, wordCount }) {
  return handleResponse(await fetch(`${BASE}/progress/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, extracted_text: extractedText, explanation, language, word_count: wordCount }),
  }))
}

export async function saveQuizResult({ sessionId, totalQuestions, correct, language }) {
  return handleResponse(await fetch(`${BASE}/progress/quiz`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, total_questions: totalQuestions, correct, language }),
  }))
}

export async function fetchHistory(limit = 20) {
  return handleResponse(await fetch(`${BASE}/progress/history?limit=${limit}`))
}

export async function fetchStats() {
  return handleResponse(await fetch(`${BASE}/progress/stats`))
}

export async function deleteSession(sessionId) {
  return handleResponse(await fetch(`${BASE}/progress/session/${sessionId}`, { method: 'DELETE' }))
}

export async function clearAllProgress() {
  return handleResponse(await fetch(`${BASE}/progress/all`, { method: 'DELETE' }))
}

// ── Flashcards ────────────────────────────────────────────────────────────────

/**
 * Generate flashcard pairs from text.
 * @param {string} text
 * @param {number} numCards  2-20 (default 6)
 * @param {string} language  english | hindi | gujarati
 */
export async function generateFlashcards(text, numCards = 6, language = 'english', difficulty = 'beginner') {
  return handleResponse(await fetch(`${BASE}/flashcards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, num_cards: numCards, language, difficulty }),
  }))
}

// ── Session detail ────────────────────────────────────────────────────────────

/**
 * Fetch full session detail including extracted_text and explanation.
 * @param {number} sessionId
 */
export async function fetchSessionDetail(sessionId) {
  return handleResponse(await fetch(`${BASE}/progress/session/${sessionId}`))
}

// ── Voice / Whisper ───────────────────────────────────────────────────────────

/**
 * Transcribe an audio Blob to text using local Whisper.
 * @param {Blob} audioBlob
 * @param {string|null} language  ISO code e.g. 'en', 'hi', null = auto
 */
export async function transcribeAudio(audioBlob, language = null) {
  const form = new FormData()
  form.append('file', audioBlob, 'recording.webm')
  if (language) form.append('language', language)
  return handleResponse(await fetch(`${BASE}/transcribe`, { method: 'POST', body: form }))
}

/**
 * Check if Whisper model is loaded in backend memory.
 */
export async function checkWhisperStatus() {
  try {
    return handleResponse(await fetch(`${BASE}/transcribe/status`))
  } catch (_) {
    return { ready: false, model_loaded: false, model_name: '' }
  }
}

// ── Text to Speech ────────────────────────────────────────────────────────────

/**
 * Speak text through the server speakers (plays on the local machine).
 * @param {string} text
 * @param {string} language  english | hindi | gujarati
 */
export async function speakText(text, language = 'english') {
  return handleResponse(await fetch(`${BASE}/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  }))
}

/**
 * Get WAV audio bytes from the backend and play in the browser.
 * More reliable than speakText() — audio plays in the browser tab.
 * @param {string} text
 * @param {string} language
 * @returns {Promise<HTMLAudioElement>}  the playing audio element
 */
export async function speakTextAudio(text, language = 'english') {
  const res = await fetch(`${BASE}/speak/audio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  const blob = await res.blob()
  const url  = URL.createObjectURL(blob)
  const audio = new Audio(url)
  audio.onended = () => URL.revokeObjectURL(url)
  audio.play()
  return audio
}

/**
 * Check TTS engine availability and voice count.
 */
export async function checkTTSStatus() {
  try {
    return handleResponse(await fetch(`${BASE}/speak/status`))
  } catch (_) {
    return { available: false, engine: 'unavailable', voice_count: 0 }
  }
}
