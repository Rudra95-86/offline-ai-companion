import { useState, useRef, useCallback } from 'react'
import { speakTextAudio } from '../services/api'

/**
 * ListenButton — a reusable 🔊 button that speaks any text aloud.
 *
 * Props:
 *   text       {string}   Text to speak
 *   language   {string}   english | hindi | gujarati
 *   label      {string}   Button label (default: "Listen")
 *   size       {string}   "sm" | "md" (default: "sm")
 *   variant    {string}   "ghost" | "pill" (default: "ghost")
 */
export default function ListenButton({
  text,
  language = 'english',
  label    = 'Listen',
  size     = 'sm',
  variant  = 'ghost',
}) {
  const [state, setState] = useState('idle')  // idle | loading | playing | error
  const audioRef = useRef(null)

  const handleClick = useCallback(async () => {
    if (!text?.trim()) return

    // If already playing, stop it
    if (state === 'playing' && audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
      setState('idle')
      return
    }

    setState('loading')
    try {
      const audio = await speakTextAudio(text, language)
      audioRef.current = audio
      setState('playing')

      audio.onended = () => {
        setState('idle')
        audioRef.current = null
      }
      audio.onerror = () => {
        setState('error')
        audioRef.current = null
        setTimeout(() => setState('idle'), 2500)
      }
    } catch (e) {
      console.error('TTS error:', e)
      setState('error')
      setTimeout(() => setState('idle'), 2500)
    }
  }, [text, language, state])

  const isLoading = state === 'loading'
  const isPlaying = state === 'playing'
  const isError   = state === 'error'

  // ── Styles ─────────────────────────────────────────────────────────────────

  const baseStyle = {
    display:        'inline-flex',
    alignItems:     'center',
    gap:            '.3rem',
    cursor:         isLoading ? 'wait' : 'pointer',
    border:         'none',
    fontFamily:     'var(--font-display)',
    fontWeight:     700,
    letterSpacing:  '.03em',
    textTransform:  'uppercase',
    transition:     'all .15s',
    whiteSpace:     'nowrap',
    flexShrink:     0,
  }

  const sizeStyle = size === 'md'
    ? { fontSize: '.8rem',  padding: '.45rem 1rem',  borderRadius: '6px' }
    : { fontSize: '.7rem',  padding: '.28rem .7rem', borderRadius: '5px' }

  const variantStyle = variant === 'pill'
    ? {
        background: isPlaying ? 'var(--accent)' : isError ? '#fef0f0' : 'var(--paper-2)',
        color:      isPlaying ? '#fff'          : isError ? '#e05252' : 'var(--ink-3)',
        border:     `1px solid ${isPlaying ? 'var(--accent)' : isError ? '#f5c6c6' : 'var(--paper-3)'}`,
      }
    : {
        background: isPlaying ? 'var(--blue-pale)' : isError ? '#fef0f0' : 'transparent',
        color:      isPlaying ? 'var(--blue)'       : isError ? '#e05252' : 'var(--ink-3)',
        border:     `1px solid ${isPlaying ? '#c0d4ee' : isError ? '#f5c6c6' : 'var(--paper-3)'}`,
      }

  const icon = isLoading ? null
             : isPlaying ? '⏹'
             : isError   ? '⚠'
             : '🔊'

  return (
    <button
      onClick={handleClick}
      disabled={isLoading}
      title={isPlaying ? 'Click to stop' : `Listen in ${language}`}
      style={{ ...baseStyle, ...sizeStyle, ...variantStyle }}
    >
      {isLoading
        ? <span className="spinner dark" style={{ width:10, height:10, borderWidth:1.5 }}/>
        : <span>{icon}</span>
      }
      {isPlaying ? 'Stop' : isError ? 'Error' : label}
    </button>
  )
}
