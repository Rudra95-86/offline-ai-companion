import { useState, useCallback } from 'react'
import ListenButton from './ListenButton'
import { translateText } from '../services/api'

// ── Language display names + script hints ─────────────────────────────────────
const LANG_META = {
  english:  { label: 'English',   flag: '🇬🇧', dir: 'ltr' },
  hindi:    { label: 'हिंदी',      flag: '🇮🇳', dir: 'ltr' },
  gujarati: { label: 'ગુજરાતી',   flag: '🇮🇳', dir: 'ltr' },
}

// Target language options for the second pane
// (excludes English since English is always the source pane)
const SECOND_LANG_OPTIONS = [
  { id: 'hindi',    label: 'हिंदी'    },
  { id: 'gujarati', label: 'ગુજરાતી' },
]

// ── Single pane ───────────────────────────────────────────────────────────────
function Pane({ title, flag, text, loading, error, language, accentColor }) {
  return (
    <div style={{
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: '.6rem',
    }}>
      {/* Pane header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: '.5rem',
        borderBottom: `2px solid ${accentColor}`,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '.4rem',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: '.78rem',
          letterSpacing: '.04em',
          textTransform: 'uppercase',
          color: accentColor,
        }}>
          <span>{flag}</span>
          <span>{title}</span>
        </div>
        {text && !loading && (
          <ListenButton text={text} language={language} label="Listen" size="sm" />
        )}
      </div>

      {/* Pane content */}
      {loading && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '.6rem',
          padding: '1.5rem', color: 'var(--ink-3)', fontSize: '.85rem',
          justifyContent: 'center',
        }}>
          <span className="spinner dark" />
          <span>Translating…</span>
        </div>
      )}
      {error && !loading && (
        <div className="status-bar error" style={{ fontSize: '.78rem' }}>⚠ {error}</div>
      )}
      {!loading && !error && text && (
        <div style={{
          background: 'var(--blue-pale)',
          border: '1px solid var(--paper-3)',
          borderRadius: 'var(--radius-md)',
          padding: '1.1rem 1.25rem',
          fontSize: '.88rem',
          lineHeight: 1.85,
          color: accentColor,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          flex: 1,
          animation: 'fadeSlideUp .3s ease',
        }}>
          {text}
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ExplanationPanel({
  explanation,
  loading,
  error,
  language = 'english',
}) {
  const [splitActive, setSplitActive]       = useState(false)
  const [secondLang, setSecondLang]         = useState('hindi')
  const [translated, setTranslated]         = useState('')
  const [transLoading, setTransLoading]     = useState(false)
  const [transError, setTransError]         = useState(null)
  const [lastFetchedFor, setLastFetchedFor] = useState(null) // tracks {explanation, lang}

  // Fetch translation when split view opens or second language changes
  const fetchTranslation = useCallback(async (text, targetLang) => {
    const key = `${targetLang}::${text.slice(0, 80)}`
    if (lastFetchedFor === key) return  // already fetched this combo

    setTransLoading(true)
    setTransError(null)
    setTranslated('')
    try {
      const res = await translateText(text, targetLang)
      setTranslated(res.translated_text)
      setLastFetchedFor(key)
    } catch (e) {
      setTransError(e.message)
    } finally {
      setTransLoading(false)
    }
  }, [lastFetchedFor])

  const handleOpenSplit = () => {
    setSplitActive(true)
    if (explanation) fetchTranslation(explanation, secondLang)
  }

  const handleCloseSplit = () => {
    setSplitActive(false)
    setTranslated('')
    setTransError(null)
    setLastFetchedFor(null)
  }

  const handleSecondLangChange = (lang) => {
    setSecondLang(lang)
    setTranslated('')
    setTransError(null)
    setLastFetchedFor(null)
    if (explanation && splitActive) fetchTranslation(explanation, lang)
  }

  // ── Loading / error / empty states ───────────────────────────────────────
  if (loading) return (
    <div className="loading-state">
      <span className="spinner dark" />
      <span>Generating explanation…</span>
    </div>
  )
  if (error)        return <div className="status-bar error">⚠ {error}</div>
  if (!explanation) return (
    <div className="empty-state">
      <div className="empty-state-icon">💡</div>
      <div className="empty-state-text">
        Click <strong>Explain</strong> to get a beginner-friendly breakdown.
      </div>
    </div>
  )

  const sourceMeta = LANG_META[language]   || LANG_META.english
  const secondMeta = LANG_META[secondLang] || LANG_META.hindi

  // ── Single-pane mode ──────────────────────────────────────────────────────
  if (!splitActive) return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '.6rem',
        flexWrap: 'wrap',
        gap: '.5rem',
      }}>
        <ListenButton text={explanation} language={language} label="Listen" variant="pill" />
        {/* Split view button — only available when response is English */}
        {language === 'english' && (
          <button
            onClick={handleOpenSplit}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '.35rem',
              fontFamily: 'var(--font-display)', fontWeight: 700,
              fontSize: '.7rem', letterSpacing: '.05em', textTransform: 'uppercase',
              padding: '.28rem .75rem', borderRadius: '5px',
              border: '1px solid var(--paper-3)',
              background: 'var(--paper-2)', color: 'var(--ink-3)',
              cursor: 'pointer', transition: 'all .15s',
              flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--paper-3)'; e.currentTarget.style.color = 'var(--ink-3)' }}
            title="Show English and a local language side by side"
          >
            ⊞ Split view
          </button>
        )}
      </div>

      <div className="explanation-box" role="region" aria-label="Explanation">
        {explanation}
      </div>
    </div>
  )

  // ── Split-pane mode ───────────────────────────────────────────────────────
  return (
    <div>
      {/* Split toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', marginBottom: '.875rem',
        flexWrap: 'wrap', gap: '.5rem',
      }}>
        {/* Second language selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <span style={{ fontSize: '.72rem', color: 'var(--ink-3)', fontWeight: 500 }}>
            Second pane:
          </span>
          <div style={{
            display: 'flex', background: 'var(--paper-2)',
            borderRadius: 'var(--radius-sm)', padding: '2px', gap: '2px',
            border: '1px solid var(--paper-3)',
          }}>
            {SECOND_LANG_OPTIONS.map(opt => (
              <button
                key={opt.id}
                onClick={() => handleSecondLangChange(opt.id)}
                style={{
                  fontFamily: 'var(--font-display)', fontWeight: 700,
                  fontSize: '.72rem', letterSpacing: '.03em',
                  padding: '.28rem .65rem', borderRadius: '4px', border: 'none',
                  cursor: 'pointer',
                  background: secondLang === opt.id ? 'var(--ink)'  : 'transparent',
                  color:      secondLang === opt.id ? 'var(--header-fg)' : 'var(--ink-3)',
                  transition: 'all .15s',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Close split */}
        <button
          onClick={handleCloseSplit}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '.3rem',
            fontFamily: 'var(--font-display)', fontWeight: 700,
            fontSize: '.7rem', letterSpacing: '.05em', textTransform: 'uppercase',
            padding: '.28rem .75rem', borderRadius: '5px',
            border: '1px solid var(--paper-3)',
            background: 'var(--paper-2)', color: 'var(--ink-3)',
            cursor: 'pointer',
          }}
        >
          ✕ Single view
        </button>
      </div>

      {/* Two panes */}
      <div style={{
        display: 'flex',
        gap: '1.25rem',
        alignItems: 'flex-start',
        // Stack on narrow screens
        flexDirection: 'row',
        flexWrap: 'wrap',
      }}>
        {/* Left pane — original language */}
        <Pane
          title={sourceMeta.label}
          flag={sourceMeta.flag}
          text={explanation}
          loading={false}
          error={null}
          language={language}
          accentColor="var(--blue)"
        />

        {/* Vertical divider (hidden on mobile when wrapped) */}
        <div style={{
          width: '1px',
          background: 'var(--paper-3)',
          alignSelf: 'stretch',
          flexShrink: 0,
          minHeight: '80px',
        }} />

        {/* Right pane — translated */}
        <Pane
          title={secondMeta.label}
          flag={secondMeta.flag}
          text={translated}
          loading={transLoading}
          error={transError}
          language={secondLang}
          accentColor="var(--accent)"
        />
      </div>

      {/* Mobile responsive note */}
      <style>{`
        @media (max-width: 600px) {
          .split-panes { flex-direction: column !important; }
          .split-divider { display: none !important; }
        }
      `}</style>
    </div>
  )
}
