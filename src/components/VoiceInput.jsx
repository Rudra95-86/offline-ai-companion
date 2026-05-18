import { useState, useRef, useEffect, useCallback } from 'react'
import { transcribeAudio, checkWhisperStatus } from '../services/api'

const LANG_ISO = { english: 'en', hindi: 'hi', gujarati: 'gu' }

// ── Waveform ──────────────────────────────────────────────────────────────────
function Waveform({ active }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:'3px', height:'24px' }}>
      {[0,1,2,3,4].map(i => (
        <div key={i} style={{
          width:'3px', borderRadius:'2px',
          background: active ? 'var(--accent)' : 'var(--paper-3)',
          height: active ? undefined : '5px',
          animation: active
            ? `voiceWave .8s ease-in-out ${i*.13}s infinite alternate`
            : 'none',
          minHeight:'4px', maxHeight:'22px',
        }}/>
      ))}
      <style>{`@keyframes voiceWave{from{height:4px}to{height:20px}}`}</style>
    </div>
  )
}

function Timer({ seconds }) {
  const m = Math.floor(seconds/60).toString().padStart(2,'0')
  const s = (seconds%60).toString().padStart(2,'0')
  return (
    <span style={{
      fontFamily:'monospace', fontSize:'.8rem', fontWeight:600,
      color: seconds>=55 ? '#e05252' : 'var(--ink-2)',
      letterSpacing:'.05em', transition:'color .3s',
    }}>
      {m}:{s}
    </span>
  )
}

// ── WAV encoder ───────────────────────────────────────────────────────────────
// Encodes a Float32Array as a valid 16-bit PCM WAV.
// IMPORTANT: the sampleRate written to the header MUST match the actual
// sample rate of the data — we let the browser pick whatever it wants
// and tell the backend the real rate so it can resample to 16kHz itself.
function encodeWav(samples, sampleRate) {
  const numSamples  = samples.length
  const byteCount   = numSamples * 2          // 16-bit = 2 bytes per sample
  const buffer      = new ArrayBuffer(44 + byteCount)
  const view        = new DataView(buffer)

  const str  = (off, s) => { for (let i=0;i<s.length;i++) view.setUint8(off+i, s.charCodeAt(i)) }
  const u32  = (off, v) => view.setUint32(off, v, true)
  const u16  = (off, v) => view.setUint16(off, v, true)

  str(0,  'RIFF')
  u32(4,  36 + byteCount)          // file size - 8
  str(8,  'WAVE')
  str(12, 'fmt ')
  u32(16, 16)                      // PCM chunk size
  u16(20, 1)                       // PCM format
  u16(22, 1)                       // mono
  u32(24, sampleRate)              // ← actual sample rate from AudioContext
  u32(28, sampleRate * 2)          // byte rate
  u16(32, 2)                       // block align
  u16(34, 16)                      // bits per sample
  str(36, 'data')
  u32(40, byteCount)

  // Float32 → Int16
  let off = 44
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(off, clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF, true)
    off += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function VoiceInput({ onTranscript, language = 'english', disabled = false }) {
  const [status, setStatus]             = useState('idle')
  const [whisperReady, setWhisperReady] = useState(null)
  const [error, setError]               = useState(null)
  const [seconds, setSeconds]           = useState(0)
  const [lastTranscript, setLastTranscript] = useState('')
  const [debugInfo, setDebugInfo]       = useState('')

  const audioCtxRef  = useRef(null)
  const processorRef = useRef(null)
  const streamRef    = useRef(null)
  const chunksRef    = useRef([])       // Float32Array chunks
  const sampleRateRef = useRef(44100)  // updated when AudioContext opens
  const timerRef     = useRef(null)

  const MAX_SECONDS = 60

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) { setStatus('no-support'); return }
    checkWhisperStatus()
      .then(r => { setWhisperReady(r.ready); setStatus('ready') })
      .catch(() => setStatus('ready'))
  }, [])

  useEffect(() => () => {
    clearInterval(timerRef.current)
    processorRef.current?.disconnect()
    audioCtxRef.current?.close()
    streamRef.current?.getTracks().forEach(t => t.stop())
  }, [])

  useEffect(() => {
    if (seconds >= MAX_SECONDS && status === 'recording') stopRecording()
  }, [seconds, status]) // eslint-disable-line

  // ── Start ──────────────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    setError(null); setLastTranscript(''); setDebugInfo('')
    chunksRef.current = []

    // Request mic — do NOT force sampleRate here, let browser pick
    // We'll read ctx.sampleRate after and embed it correctly in the WAV
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount:1, echoCancellation:true, noiseSuppression:true }
      })
      streamRef.current = stream
    } catch (e) {
      setError(e.name === 'NotAllowedError'
        ? 'Microphone permission denied. Click the lock icon in the browser URL bar → allow microphone → refresh.'
        : `Mic error: ${e.message}`)
      setStatus('error'); return
    }

    try {
      // Let the browser choose its native sample rate
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      audioCtxRef.current  = ctx
      sampleRateRef.current = ctx.sampleRate   // remember the REAL rate
      console.log(`AudioContext sampleRate: ${ctx.sampleRate}`)

      const source    = ctx.createMediaStreamSource(stream)
      // bufferSize 4096, 1 input channel, 1 output channel
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      processor.onaudioprocess = (e) => {
        const data = e.inputBuffer.getChannelData(0)
        chunksRef.current.push(new Float32Array(data))
      }

      source.connect(processor)
      processor.connect(ctx.destination)

      setStatus('recording'); setSeconds(0)
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)

    } catch (e) {
      stream.getTracks().forEach(t => t.stop())
      setError(`Audio setup failed: ${e.message}`)
      setStatus('error')
    }
  }, [])

  // ── Stop ───────────────────────────────────────────────────────────────────
  const stopRecording = useCallback(async () => {
    clearInterval(timerRef.current)
    processorRef.current?.disconnect()
    audioCtxRef.current?.close()
    streamRef.current?.getTracks().forEach(t => t.stop())
    setStatus('processing')

    const chunks = chunksRef.current
    if (!chunks || chunks.length === 0) {
      setError('No audio captured. Please try again.')
      setStatus('ready'); setSeconds(0); return
    }

    // Merge all Float32 chunks
    const totalLen = chunks.reduce((a, b) => a + b.length, 0)
    const merged   = new Float32Array(totalLen)
    let off = 0
    for (const c of chunks) { merged.set(c, off); off += c.length }

    // Use the ACTUAL AudioContext sample rate — crucial on Windows
    const sr          = sampleRateRef.current
    const durationSec = totalLen / sr
    setDebugInfo(`${durationSec.toFixed(1)}s · ${sr}Hz · ${totalLen} samples`)
    console.log(`Recording: ${durationSec.toFixed(2)}s at ${sr}Hz, ${totalLen} samples`)

    if (durationSec < 0.5) {
      setError('Too short (< 0.5s). Hold the button a bit longer and speak.')
      setStatus('ready'); setSeconds(0); return
    }

    // Encode WAV with the REAL sample rate in the header
    const wavBlob = encodeWav(merged, sr)
    const isoLang = LANG_ISO[language] || null

    console.log(`Sending WAV: ${wavBlob.size} bytes, lang=${isoLang}`)

    try {
      const res = await transcribeAudio(wavBlob, isoLang)
      console.log('Transcribe response:', res)
      if (!res.success || !res.text) {
        setError(res.error || 'No speech detected. Try speaking louder and closer to the mic.')
        setStatus('ready')
      } else {
        setLastTranscript(res.text)
        onTranscript(res.text)
        setStatus('done')
        setTimeout(() => setStatus('ready'), 3500)
      }
    } catch (e) {
      setError(e.message)
      setStatus('error')
    }

    setSeconds(0)
    chunksRef.current = []
  }, [language, onTranscript])

  const handleClick = () => {
    if (disabled) return
    if (status === 'recording')                            stopRecording()
    else if (['ready','done','error'].includes(status))    startRecording()
  }

  if (status === 'no-support') return (
    <div className="status-bar info" style={{ fontSize:'.78rem' }}>
      ℹ Voice input needs Chrome, Edge, or Firefox. Make sure you are on localhost.
    </div>
  )

  const isRecording  = status === 'recording'
  const isProcessing = status === 'processing'
  const isDone       = status === 'done'
  const btnDisabled  = disabled || isProcessing || status === 'checking'

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'.65rem' }}>

      {/* Button row */}
      <div style={{ display:'flex', alignItems:'center', gap:'.875rem', flexWrap:'wrap' }}>
        <button
          onClick={handleClick}
          disabled={btnDisabled}
          title={isRecording ? 'Click to stop' : 'Click to start recording'}
          style={{
            width:52, height:52, borderRadius:'50%', border:'none',
            cursor: btnDisabled ? 'not-allowed' : 'pointer',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:'1.3rem', flexShrink:0, transition:'all .2s ease',
            background: isRecording ? '#e05252'
                       : isDone      ? 'var(--green)'
                       : isProcessing ? 'var(--gold)'
                       : 'var(--ink)',
            color:'#fff',
            boxShadow: isRecording
              ? '0 0 0 7px rgba(224,82,82,.2), 0 0 0 14px rgba(224,82,82,.08)'
              : 'var(--shadow-md)',
            opacity: btnDisabled && !isRecording ? .5 : 1,
            animation: isRecording ? 'micPulse 1.6s ease-in-out infinite' : 'none',
          }}
        >
          {isProcessing
            ? <span className="spinner" style={{ width:18,height:18,borderWidth:2 }}/>
            : isDone      ? '✓'
            : isRecording ? '⏹'
            : '🎤'}
        </button>

        <div style={{ display:'flex', flexDirection:'column', gap:'3px' }}>
          {isRecording && (
            <div style={{ display:'flex', alignItems:'center', gap:'.65rem' }}>
              <Waveform active />
              <Timer seconds={seconds} />
              {seconds>=50 && (
                <span style={{ fontSize:'.68rem',color:'#e05252',fontWeight:600 }}>
                  auto-stops at 1:00
                </span>
              )}
            </div>
          )}
          {isProcessing && (
            <span style={{ fontSize:'.82rem',color:'var(--gold)',fontWeight:500 }}>
              Transcribing with Whisper…
            </span>
          )}
          {isDone && (
            <span style={{ fontSize:'.82rem',color:'var(--green)',fontWeight:600 }}>
              ✓ Done — text is ready below
            </span>
          )}
          {!isRecording && !isProcessing && !isDone && !error && (
            <span style={{ fontSize:'.78rem',color:'var(--ink-3)' }}>
              Click mic · speak clearly · click again to stop
            </span>
          )}
          {!isRecording && !isProcessing && !isDone && whisperReady === false && (
            <span style={{ fontSize:'.72rem',color:'var(--gold)' }}>
              First use downloads Whisper model (~280 MB)
            </span>
          )}
        </div>
      </div>

      {/* Idle waveform */}
      {!isRecording && !isProcessing && <Waveform active={false} />}

      {/* Debug info */}
      {debugInfo && (
        <span style={{ fontSize:'.68rem', color:'var(--ink-3)', fontStyle:'italic' }}>
          Recorded: {debugInfo}
        </span>
      )}

      {/* Error */}
      {error && (
        <div className="status-bar error" style={{ fontSize:'.78rem',padding:'.5rem .875rem' }}>
          ⚠ {error}
          <button
            onClick={() => { setError(null); setStatus('ready') }}
            style={{ marginLeft:'auto',background:'none',border:'none',cursor:'pointer',fontSize:'.75rem',color:'#9b2020' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Transcript preview */}
      {lastTranscript && !isRecording && (
        <div style={{
          background:'var(--green-pale)', border:'1px solid #b8dfc8',
          borderRadius:'var(--radius-sm)', padding:'.65rem .875rem',
          fontSize:'.82rem', color:'var(--green)', lineHeight:1.55,
        }}>
          <div style={{ fontWeight:700,fontSize:'.68rem',textTransform:'uppercase',
            letterSpacing:'.05em',opacity:.7,marginBottom:'3px' }}>
            Heard:
          </div>
          {lastTranscript}
        </div>
      )}

      <style>{`
        @keyframes micPulse {
          0%,100% { box-shadow: 0 0 0 7px rgba(224,82,82,.2), 0 0 0 14px rgba(224,82,82,.08); }
          50%      { box-shadow: 0 0 0 11px rgba(224,82,82,.12), 0 0 0 22px rgba(224,82,82,.04); }
        }
      `}</style>
    </div>
  )
}
