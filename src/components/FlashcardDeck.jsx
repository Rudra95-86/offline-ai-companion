import { useState, useEffect, useCallback } from 'react'
import ListenButton from './ListenButton'

// ── Hint colour map ───────────────────────────────────────────────────────────
const HINT_COLORS = {
  definition: { bg: '#e6eef9', color: '#1e4c8c', border: '#c0d4ee' },
  process:    { bg: '#e8f4ee', color: '#2d6a4f', border: '#b8dfc8' },
  formula:    { bg: '#fef6e4', color: '#b5860d', border: '#f0d88a' },
  date:       { bg: '#faeee6', color: '#c94f1e', border: '#f5c6a0' },
  person:     { bg: '#f3eeff', color: '#6b3fa0', border: '#d4b8f5' },
  default:    { bg: 'var(--paper-2)', color: 'var(--ink-3)', border: 'var(--paper-3)' },
}

function hintStyle(hint) {
  const key = (hint || '').toLowerCase().split(' ')[0]
  return HINT_COLORS[key] || HINT_COLORS.default
}

// ── Single flip card ──────────────────────────────────────────────────────────
function FlipCard({ card, isActive, flipped, onFlip, language }) {
  const hs = hintStyle(card.hint)

  return (
    <div
      onClick={onFlip}
      title="Click to flip"
      style={{
        perspective: '1000px',
        cursor: 'pointer',
        userSelect: 'none',
        width: '100%',
      }}
    >
      {/* Flip container */}
      <div style={{
        position: 'relative',
        width: '100%',
        minHeight: '200px',
        transformStyle: 'preserve-3d',
        transition: 'transform 0.45s cubic-bezier(.4,0,.2,1)',
        transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
      }}>

        {/* FRONT */}
        <div style={{
          position: 'absolute', inset: 0,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          background: '#fff',
          border: `1.5px solid ${hs.border}`,
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 20px rgba(26,20,16,.08)',
          minHeight: '200px',
        }}>
          {/* Hint badge */}
          {card.hint && (
            <div style={{
              position: 'absolute', top: '1rem', left: '1rem',
              fontSize: '.65rem', fontWeight: 700, letterSpacing: '.06em',
              textTransform: 'uppercase',
              background: hs.bg, color: hs.color,
              border: `1px solid ${hs.border}`,
              padding: '2px 8px', borderRadius: '99px',
            }}>
              {card.hint}
            </div>
          )}

          {/* Card counter */}
          <div style={{
            position: 'absolute', top: '1rem', right: '1rem',
            fontSize: '.7rem', color: 'var(--ink-3)', fontWeight: 600,
          }}>
            {card.card_number}
          </div>

          {/* Front text */}
          <div style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.1rem',
            fontWeight: 700,
            textAlign: 'center',
            color: 'var(--ink)',
            lineHeight: 1.45,
            padding: '0 .5rem',
          }}>
            {card.front}
          </div>

          {/* Flip hint */}
          <div style={{
            position: 'absolute', bottom: '1rem',
            fontSize: '.68rem', color: 'var(--ink-3)',
            display: 'flex', alignItems: 'center', gap: '.5rem',
          }}>
            <span>↩ tap to reveal</span>
            <div onClick={e => e.stopPropagation()}>
              <ListenButton text={card.front} language={language} label="Listen" size="sm" />
            </div>
          </div>
        </div>

        {/* BACK */}
        <div style={{
          position: 'absolute', inset: 0,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          transform: 'rotateY(180deg)',
          background: hs.bg,
          border: `1.5px solid ${hs.border}`,
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 20px rgba(26,20,16,.08)',
          minHeight: '200px',
        }}>
          <div style={{
            fontSize: '.68rem', fontWeight: 700, letterSpacing: '.06em',
            textTransform: 'uppercase', color: hs.color,
            marginBottom: '.75rem', opacity: .7,
          }}>
            Answer
          </div>
          <div style={{
            fontFamily: 'var(--font-body)',
            fontSize: '.95rem',
            lineHeight: 1.65,
            textAlign: 'center',
            color: 'var(--ink)',
            fontWeight: 400,
          }}>
            {card.back}
          </div>
          <div style={{
            position: 'absolute', bottom: '1rem',
            fontSize: '.68rem', color: hs.color, opacity: .6,
            display: 'flex', alignItems: 'center', gap: '.5rem',
          }}>
            <span>↩ flip back</span>
            <div onClick={e => e.stopPropagation()}>
              <ListenButton text={card.back} language={language} label="Listen" size="sm" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Progress dots ─────────────────────────────────────────────────────────────
function ProgressDots({ total, current, known }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', justifyContent: 'center' }}>
      {Array.from({ length: total }).map((_, i) => {
        const isKnown   = known.has(i)
        const isCurrent = i === current
        return (
          <div key={i} style={{
            width: isCurrent ? 20 : 8,
            height: 8,
            borderRadius: 4,
            background: isCurrent
              ? 'var(--accent)'
              : isKnown
                ? 'var(--green)'
                : 'var(--paper-3)',
            transition: 'all .25s ease',
          }} />
        )
      })}
    </div>
  )
}

// ── Main deck ─────────────────────────────────────────────────────────────────
export default function FlashcardDeck({ cards, loading, error, language = 'english' }) {
  const [deck, setDeck]       = useState([])     // shuffled or original order
  const [index, setIndex]     = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown]     = useState(new Set())
  const [shuffled, setShuffled] = useState(false)
  const [finished, setFinished] = useState(false)

  // Initialise deck when cards arrive
  useEffect(() => {
    if (cards && cards.length > 0) {
      setDeck([...cards])
      setIndex(0)
      setFlipped(false)
      setKnown(new Set())
      setShuffled(false)
      setFinished(false)
    }
  }, [cards])

  // Keyboard nav: space=flip, →=next, ←=prev, g=got it, n=need practice
  useEffect(() => {
    const handler = (e) => {
      if (!deck.length || finished) return
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.code === 'Space')       { e.preventDefault(); setFlipped(f => !f) }
      if (e.code === 'ArrowRight')  goNext()
      if (e.code === 'ArrowLeft')   goPrev()
      if (e.code === 'KeyG')        markKnown(true)
      if (e.code === 'KeyN')        markKnown(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [deck, index, finished, flipped]) // eslint-disable-line

  const goNext = useCallback(() => {
    if (index < deck.length - 1) {
      setIndex(i => i + 1)
      setFlipped(false)
    } else {
      setFinished(true)
    }
  }, [index, deck.length])

  const goPrev = useCallback(() => {
    if (index > 0) { setIndex(i => i - 1); setFlipped(false) }
  }, [index])

  const markKnown = useCallback((isKnown) => {
    setKnown(prev => {
      const next = new Set(prev)
      if (isKnown) next.add(index); else next.delete(index)
      return next
    })
    goNext()
  }, [index, goNext])

  const handleShuffle = () => {
    const shuffledDeck = [...deck].sort(() => Math.random() - 0.5)
    setDeck(shuffledDeck)
    setIndex(0); setFlipped(false); setFinished(false)
    setShuffled(true)
  }

  const handleReset = () => {
    setDeck(cards ? [...cards] : [])
    setIndex(0); setFlipped(false)
    setKnown(new Set()); setShuffled(false); setFinished(false)
  }

  const handleRestartUnknown = () => {
    const unknown = deck.filter((_, i) => !known.has(i))
    if (unknown.length === 0) { handleReset(); return }
    setDeck(unknown)
    setIndex(0); setFlipped(false); setFinished(false)
    setKnown(new Set())
  }

  // ── Loading / error / empty states ────────────────────────────────────────

  if (loading) return (
    <div className="loading-state">
      <span className="spinner dark" />
      <span>Generating flashcards…</span>
    </div>
  )

  if (error) return (
    <div className="status-bar error">⚠ {error}</div>
  )

  if (!cards || cards.length === 0) return (
    <div className="empty-state">
      <div className="empty-state-icon">🃏</div>
      <div className="empty-state-text">
        Click <strong>Flashcards</strong> to generate study cards from the extracted text.
      </div>
    </div>
  )

  if (!deck.length) return null

  const card        = deck[index]
  const knownCount  = known.size
  const total       = deck.length

  // ── Finished screen ───────────────────────────────────────────────────────

  if (finished) {
    const unknownCount = total - knownCount
    return (
      <div style={{ textAlign: 'center', padding: '1.5rem 1rem' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '.75rem' }}>
          {knownCount === total ? '🎉' : knownCount >= total * 0.7 ? '👍' : '📚'}
        </div>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: '1.2rem',
          fontWeight: 800, marginBottom: '.5rem',
        }}>
          Deck complete!
        </div>
        <div style={{ fontSize: '.9rem', color: 'var(--ink-3)', marginBottom: '1.5rem' }}>
          You knew <strong style={{ color: 'var(--green)' }}>{knownCount}</strong> of {total} cards
          {unknownCount > 0 && <>, with <strong style={{ color: 'var(--accent)' }}>{unknownCount}</strong> to review</>}
        </div>

        {/* Score bar */}
        <div style={{ height: 8, background: 'var(--paper-2)', borderRadius: 4, marginBottom: '1.5rem', overflow: 'hidden' }}>
          <div style={{
            height: '100%',
            width: `${Math.round(knownCount / total * 100)}%`,
            background: 'var(--green)', borderRadius: 4,
            transition: 'width .6s ease',
          }} />
        </div>

        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={handleReset}>Start over</button>
          {unknownCount > 0 && (
            <button className="btn btn-secondary" onClick={handleRestartUnknown}>
              Review {unknownCount} missed card{unknownCount > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>
    )
  }

  // ── Active deck ───────────────────────────────────────────────────────────

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* Top bar: progress + controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem' }}>
        <div style={{ fontSize: '.8rem', color: 'var(--ink-3)', fontWeight: 500 }}>
          Card {index + 1} of {total}
          {knownCount > 0 && (
            <span style={{ color: 'var(--green)', marginLeft: '.6rem' }}>
              ✓ {knownCount} known
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '.4rem' }}>
          <button
            className="btn btn-ghost"
            style={{ padding: '.3rem .75rem', fontSize: '.75rem' }}
            onClick={handleShuffle}
            title="Shuffle deck"
          >
            🔀 {shuffled ? 'Re-shuffle' : 'Shuffle'}
          </button>
          <button
            className="btn btn-ghost"
            style={{ padding: '.3rem .75rem', fontSize: '.75rem' }}
            onClick={handleReset}
            title="Reset to start"
          >
            ↺ Reset
          </button>
        </div>
      </div>

      {/* Progress dots */}
      <ProgressDots total={total} current={index} known={known} />

      {/* The card */}
      <FlipCard
        card={card}
        isActive={true}
        flipped={flipped}
        onFlip={() => setFlipped(f => !f)}
        language={language}
      />

      {/* Navigation + mark buttons */}
      <div style={{ display: 'flex', gap: '.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          className="btn btn-ghost"
          onClick={goPrev}
          disabled={index === 0}
          title="Previous (←)"
          style={{ padding: '.5rem 1rem', fontSize: '.85rem' }}
        >
          ← Prev
        </button>

        <button
          className="btn btn-ghost"
          onClick={() => markKnown(false)}
          title="Still learning (N)"
          style={{
            padding: '.5rem 1rem', fontSize: '.82rem',
            borderColor: '#e05252', color: '#e05252',
          }}
        >
          ✗ Still learning
        </button>

        <button
          className="btn btn-ghost"
          onClick={() => markKnown(true)}
          title="Got it! (G)"
          style={{
            padding: '.5rem 1rem', fontSize: '.82rem',
            borderColor: 'var(--green)', color: 'var(--green)',
          }}
        >
          ✓ Got it!
        </button>

        <button
          className="btn btn-ghost"
          onClick={goNext}
          title="Next (→)"
          style={{ padding: '.5rem 1rem', fontSize: '.85rem' }}
        >
          Next →
        </button>
      </div>

      {/* Keyboard hint */}
      <div style={{
        textAlign: 'center', fontSize: '.68rem', color: 'var(--ink-3)',
        display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap',
      }}>
        <span><kbd style={kbdStyle}>Space</kbd> flip</span>
        <span><kbd style={kbdStyle}>←</kbd><kbd style={kbdStyle}>→</kbd> navigate</span>
        <span><kbd style={kbdStyle}>G</kbd> got it</span>
        <span><kbd style={kbdStyle}>N</kbd> still learning</span>
      </div>
    </div>
  )
}

const kbdStyle = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--paper-2)', border: '1px solid var(--paper-3)',
  borderRadius: '4px', padding: '1px 5px', fontSize: '.65rem',
  fontFamily: 'monospace', color: 'var(--ink-2)', marginRight: '2px',
}
