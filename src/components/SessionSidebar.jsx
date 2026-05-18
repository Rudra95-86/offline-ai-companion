import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchHistory, deleteSession } from '../services/api'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(dateStr) {
  if (!dateStr) return '—'
  const d   = new Date(dateStr)
  const now = new Date()
  const diffMs  = now - d
  const diffMin = Math.floor(diffMs / 60000)
  const diffHr  = Math.floor(diffMs / 3600000)
  const diffDay = Math.floor(diffMs / 86400000)
  if (diffMin < 1)  return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHr  < 24) return `${diffHr}h ago`
  if (diffDay < 7)  return `${diffDay}d ago`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function scoreColor(pct) {
  if (pct == null) return 'var(--ink-3)'
  if (pct >= 80)   return 'var(--green)'
  if (pct >= 50)   return 'var(--gold)'
  return '#e05252'
}

function scoreBg(pct) {
  if (pct == null)  return 'var(--paper-2)'
  if (pct >= 80)    return 'var(--green-pale)'
  if (pct >= 50)    return 'var(--gold-pale)'
  return '#fef0f0'
}

const TOPIC_ICONS = {
  science:     '🔬',
  mathematics: '📐',
  history:     '🏛',
  geography:   '🌍',
  english:     '📝',
  general:     '📖',
}
function topicIcon(topic) {
  return TOPIC_ICONS[(topic || '').toLowerCase()] || '📖'
}

const LANG_LABELS = { english: 'EN', hindi: 'HI', gujarati: 'GU' }

// ── Single session row ────────────────────────────────────────────────────────

function SessionRow({ session, isActive, onSelect, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <div
      onClick={() => onSelect(session)}
      style={{
        padding: '.75rem .875rem',
        borderRadius: 'var(--radius-md)',
        border: `1.5px solid ${isActive ? 'var(--accent)' : 'transparent'}`,
        background: isActive ? 'var(--accent-pale)' : '#fff',
        cursor: 'pointer',
        transition: 'all .15s',
        position: 'relative',
        marginBottom: '6px',
      }}
      onMouseEnter={e => {
        if (!isActive) e.currentTarget.style.background = 'var(--paper)'
      }}
      onMouseLeave={e => {
        if (!isActive) e.currentTarget.style.background = '#fff'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '.6rem' }}>

        {/* Score badge */}
        <div style={{
          width: 38, height: 38, borderRadius: '8px', flexShrink: 0,
          background: scoreBg(session.best_score),
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          {session.best_score != null ? (
            <>
              <span style={{ fontSize: '.7rem', fontWeight: 800, color: scoreColor(session.best_score), fontFamily: 'var(--font-display)', lineHeight: 1 }}>
                {Math.round(session.best_score)}%
              </span>
              <span style={{ fontSize: '.55rem', color: scoreColor(session.best_score), opacity: .8 }}>quiz</span>
            </>
          ) : (
            <span style={{ fontSize: '.95rem' }}>{topicIcon(session.topic)}</span>
          )}
        </div>

        {/* Text content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: 'var(--font-display)', fontWeight: 700,
            fontSize: '.82rem', color: 'var(--ink)',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            marginBottom: '2px',
          }}>
            {topicIcon(session.topic)} {session.topic}
          </div>
          <div style={{
            fontSize: '.72rem', color: 'var(--ink-3)',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            marginBottom: '3px',
          }}>
            {session.preview || 'No preview available'}
          </div>
          <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '.65rem', color: 'var(--ink-3)' }}>{fmt(session.created_at)}</span>
            <span style={{
              fontSize: '.62rem', padding: '1px 5px', borderRadius: '4px',
              background: 'var(--paper-2)', color: 'var(--ink-3)',
              fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase',
            }}>
              {LANG_LABELS[session.language] || session.language}
            </span>
            {session.word_count > 0 && (
              <span style={{ fontSize: '.65rem', color: 'var(--ink-3)' }}>
                {session.word_count}w
              </span>
            )}
          </div>
        </div>

        {/* Delete button */}
        <div
          style={{ flexShrink: 0 }}
          onClick={e => e.stopPropagation()}
        >
          {confirmDelete ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <button
                style={miniBtn('#e05252', '#fff')}
                onClick={() => { setConfirmDelete(false); onDelete(session.id) }}
              >
                ✕ Yes
              </button>
              <button
                style={miniBtn('var(--paper-3)', 'var(--ink-3)')}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              style={miniBtn('transparent', 'var(--ink-3)', true)}
              onClick={() => setConfirmDelete(true)}
              title="Delete session"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const miniBtn = (bg, color, ghost = false) => ({
  background: bg,
  color,
  border: ghost ? '1px solid var(--paper-3)' : 'none',
  borderRadius: '4px',
  padding: '2px 6px',
  fontSize: '.65rem',
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
})

// ── Main sidebar ──────────────────────────────────────────────────────────────

export default function SessionSidebar({ isOpen, onClose, activeSessionId, onSelectSession }) {
  const [sessions, setSessions]       = useState([])
  const [filtered, setFiltered]       = useState([])
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState(null)
  const [search, setSearch]           = useState('')
  const [topicFilter, setTopicFilter] = useState('all')
  const [langFilter, setLangFilter]   = useState('all')
  const searchRef = useRef()

  // Load history whenever sidebar opens
  useEffect(() => {
    if (!isOpen) return
    load()
    // Auto-focus search after open animation
    setTimeout(() => searchRef.current?.focus(), 300)
  }, [isOpen])

  // Apply filters whenever sessions, search, or filters change
  useEffect(() => {
    let result = [...sessions]
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(s =>
        s.topic.toLowerCase().includes(q) ||
        (s.preview || '').toLowerCase().includes(q)
      )
    }
    if (topicFilter !== 'all') {
      result = result.filter(s => s.topic.toLowerCase() === topicFilter)
    }
    if (langFilter !== 'all') {
      result = result.filter(s => s.language === langFilter)
    }
    setFiltered(result)
  }, [sessions, search, topicFilter, langFilter])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await fetchHistory(50)
      setSessions(res.sessions || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleDelete = async (id) => {
    try {
      const { deleteSession } = await import('../services/api')
      await deleteSession(id)
      setSessions(prev => prev.filter(s => s.id !== id))
    } catch (e) {
      alert('Delete failed: ' + e.message)
    }
  }

  // Derive unique topics + languages for filter dropdowns
  const topics = ['all', ...new Set(sessions.map(s => s.topic.toLowerCase()).filter(Boolean))]
  const langs  = ['all', ...new Set(sessions.map(s => s.language).filter(Boolean))]

  // Group sessions by date for visual separation
  function groupByDate(list) {
    const groups = {}
    list.forEach(s => {
      const d   = new Date(s.created_at)
      const now = new Date()
      const diffDay = Math.floor((now - d) / 86400000)
      const key = diffDay === 0 ? 'Today'
                : diffDay === 1 ? 'Yesterday'
                : diffDay < 7  ? 'This week'
                : diffDay < 30 ? 'This month'
                : 'Older'
      if (!groups[key]) groups[key] = []
      groups[key].push(s)
    })
    return groups
  }

  const grouped = groupByDate(filtered)
  const GROUP_ORDER = ['Today', 'Yesterday', 'This week', 'This month', 'Older']

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(26,20,16,.35)',
            zIndex: 99,
            animation: 'fadeIn .2s ease',
          }}
        />
      )}

      {/* Sidebar panel */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0,
        width: '320px',
        height: '100vh',
        background: '#fff',
        boxShadow: 'var(--shadow-lg)',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        transform: isOpen ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform .3s cubic-bezier(.4,0,.2,1)',
      }}>

        {/* Header */}
        <div style={{
          padding: '1rem 1.25rem .875rem',
          borderBottom: '1px solid var(--paper-3)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'var(--ink)', color: '#fff', flexShrink: 0,
        }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '.95rem' }}>
              Session History
            </div>
            <div style={{ fontSize: '.7rem', opacity: .6, marginTop: '1px' }}>
              {sessions.length} session{sessions.length !== 1 ? 's' : ''} saved
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,.12)', border: 'none', color: '#fff', borderRadius: '8px', width: 32, height: 32, cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            ✕
          </button>
        </div>

        {/* Search */}
        <div style={{ padding: '.875rem 1.25rem .5rem', flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <span style={{
              position: 'absolute', left: '.7rem', top: '50%', transform: 'translateY(-50%)',
              fontSize: '.85rem', pointerEvents: 'none', opacity: .5,
            }}>🔍</span>
            <input
              ref={searchRef}
              type="text"
              placeholder="Search topic or text…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%', padding: '.55rem .75rem .55rem 2rem',
                border: '1.5px solid var(--paper-3)', borderRadius: 'var(--radius-sm)',
                fontFamily: 'var(--font-body)', fontSize: '.82rem',
                outline: 'none', background: 'var(--paper)',
                transition: 'border-color .15s',
              }}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--paper-3)'}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                style={{ position: 'absolute', right: '.6rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '.75rem', color: 'var(--ink-3)', padding: '2px' }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div style={{ padding: '0 1.25rem .75rem', display: 'flex', gap: '.4rem', flexShrink: 0, flexWrap: 'wrap' }}>
          {/* Topic filter */}
          <select
            value={topicFilter}
            onChange={e => setTopicFilter(e.target.value)}
            style={selectStyle}
          >
            {topics.map(t => (
              <option key={t} value={t}>
                {t === 'all' ? 'All topics' : `${topicIcon(t)} ${t.charAt(0).toUpperCase() + t.slice(1)}`}
              </option>
            ))}
          </select>

          {/* Language filter */}
          <select
            value={langFilter}
            onChange={e => setLangFilter(e.target.value)}
            style={selectStyle}
          >
            {langs.map(l => (
              <option key={l} value={l}>
                {l === 'all' ? 'All languages' : LANG_LABELS[l] || l}
              </option>
            ))}
          </select>

          {/* Refresh */}
          <button
            onClick={load}
            disabled={loading}
            style={{ ...selectStyle, cursor: 'pointer', border: '1px solid var(--paper-3)', background: 'var(--paper-2)' }}
            title="Refresh history"
          >
            {loading ? '…' : '↺'}
          </button>
        </div>

        {/* Session list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 1.25rem 1.25rem' }}>

          {loading && (
            <div className="loading-state">
              <span className="spinner dark" /><span>Loading history…</span>
            </div>
          )}

          {error && !loading && (
            <div className="status-bar error" style={{ marginBottom: '.75rem' }}>⚠ {error}</div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="empty-state" style={{ paddingTop: '2rem' }}>
              <div className="empty-state-icon">{search ? '🔎' : '🌱'}</div>
              <div className="empty-state-text">
                {search
                  ? `No sessions matching "${search}"`
                  : sessions.length === 0
                    ? 'No sessions yet.\nUpload a textbook and click Explain\nto create your first session.'
                    : 'No sessions match these filters.'}
              </div>
              {search && (
                <button
                  className="btn btn-ghost"
                  style={{ marginTop: '.75rem', fontSize: '.78rem', padding: '.35rem .8rem' }}
                  onClick={() => { setSearch(''); setTopicFilter('all'); setLangFilter('all') }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!loading && GROUP_ORDER.map(group => {
            if (!grouped[group]) return null
            return (
              <div key={group}>
                <div style={{
                  fontSize: '.68rem', fontWeight: 700, letterSpacing: '.07em',
                  textTransform: 'uppercase', color: 'var(--ink-3)',
                  padding: '.6rem 0 .35rem',
                  borderTop: '1px solid var(--paper-2)',
                  marginBottom: '4px',
                }}>
                  {group} · {grouped[group].length}
                </div>
                {grouped[group].map(s => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    isActive={s.id === activeSessionId}
                    onSelect={onSelectSession}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div style={{
          padding: '.75rem 1.25rem',
          borderTop: '1px solid var(--paper-3)',
          fontSize: '.7rem', color: 'var(--ink-3)', textAlign: 'center',
          flexShrink: 0,
        }}>
          Stored locally · no data leaves your device
        </div>
      </div>
    </>
  )
}

const selectStyle = {
  padding: '.35rem .65rem',
  border: '1px solid var(--paper-3)',
  borderRadius: 'var(--radius-sm)',
  fontSize: '.75rem',
  fontFamily: 'var(--font-body)',
  background: 'var(--paper)',
  color: 'var(--ink)',
  cursor: 'pointer',
  outline: 'none',
}
