import { useState, useEffect, useCallback } from 'react'
import { fetchStats, fetchHistory, deleteSession, clearAllProgress } from '../services/api'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtShort(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function scoreColor(pct) {
  if (pct === null || pct === undefined) return 'var(--ink-3)'
  if (pct >= 80) return 'var(--green)'
  if (pct >= 50) return 'var(--gold)'
  return '#e05252'
}

function scoreBg(pct) {
  if (pct === null || pct === undefined) return 'var(--paper-2)'
  if (pct >= 80) return 'var(--green-pale)'
  if (pct >= 50) return 'var(--gold-pale)'
  return '#fef0f0'
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid var(--paper-3)',
      borderRadius: 'var(--radius-md)',
      padding: '1.1rem 1.25rem',
      display: 'flex', flexDirection: 'column', gap: '.3rem',
    }}>
      <div style={{ fontSize: '1.25rem' }}>{icon}</div>
      <div style={{ fontSize: '1.5rem', fontFamily: 'var(--font-display)', fontWeight: 800, letterSpacing: '-.02em', color: 'var(--ink)' }}>
        {value}
      </div>
      <div style={{ fontSize: '.78rem', fontWeight: 600, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>
        {label}
      </div>
      {sub && <div style={{ fontSize: '.75rem', color: 'var(--ink-3)' }}>{sub}</div>}
    </div>
  )
}

// ── Mini bar chart ─────────────────────────────────────────────────────────────

function ScoreChart({ dailyScores }) {
  if (!dailyScores || dailyScores.length === 0) return (
    <div className="empty-state" style={{ padding: '2rem 0' }}>
      <div className="empty-state-icon">📈</div>
      <div className="empty-state-text">No quiz data yet. Take a quiz to see your progress chart.</div>
    </div>
  )

  const max = 100
  const barW = Math.min(36, Math.floor(520 / dailyScores.length) - 6)

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        width="100%"
        viewBox={`0 0 ${Math.max(560, dailyScores.length * (barW + 8) + 60)} 180`}
        style={{ display: 'block', minWidth: '320px' }}
      >
        {/* Y-axis guide lines */}
        {[0, 50, 100].map(v => (
          <g key={v}>
            <line
              x1="40" y1={140 - (v / max) * 100}
              x2="99%" y2={140 - (v / max) * 100}
              stroke="var(--paper-3)" strokeWidth="1"
            />
            <text
              x="36" y={140 - (v / max) * 100 + 4}
              textAnchor="end"
              style={{ fontSize: '10px', fill: 'var(--ink-3)', fontFamily: 'var(--font-body)' }}
            >
              {v}
            </text>
          </g>
        ))}

        {/* Bars */}
        {dailyScores.map((d, i) => {
          const x = 48 + i * (barW + 8)
          const barH = Math.max(4, (d.avg_score / max) * 100)
          const y = 140 - barH
          const col = scoreColor(d.avg_score)

          return (
            <g key={d.day}>
              <rect
                x={x} y={y}
                width={barW} height={barH}
                rx="3"
                fill={col}
                opacity=".85"
              />
              {/* Score label on top of bar */}
              <text
                x={x + barW / 2} y={y - 4}
                textAnchor="middle"
                style={{ fontSize: '10px', fill: col, fontFamily: 'var(--font-display)', fontWeight: 700 }}
              >
                {Math.round(d.avg_score)}%
              </text>
              {/* Date label below */}
              <text
                x={x + barW / 2} y={156}
                textAnchor="middle"
                style={{ fontSize: '10px', fill: 'var(--ink-3)', fontFamily: 'var(--font-body)' }}
              >
                {fmtShort(d.day)}
              </text>
              {/* Attempt count */}
              <text
                x={x + barW / 2} y={170}
                textAnchor="middle"
                style={{ fontSize: '9px', fill: 'var(--ink-3)', fontFamily: 'var(--font-body)' }}
              >
                {d.attempts}q
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ── Topic breakdown bars ───────────────────────────────────────────────────────

function TopicBreakdown({ topics }) {
  if (!topics || topics.length === 0) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.65rem' }}>
      {topics.map(t => (
        <div key={t.topic}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '.3rem' }}>
            <span style={{ fontSize: '.82rem', fontWeight: 500 }}>{t.topic}</span>
            <span style={{ fontSize: '.78rem', color: scoreColor(t.avg_score), fontWeight: 700 }}>
              {t.avg_score > 0 ? `${Math.round(t.avg_score)}% avg` : `${t.sessions} session${t.sessions > 1 ? 's' : ''}`}
            </span>
          </div>
          <div style={{ height: '6px', background: 'var(--paper-2)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${Math.min(100, t.avg_score || 10)}%`,
              background: scoreColor(t.avg_score),
              borderRadius: '3px',
              transition: 'width .5s ease',
            }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Session row ────────────────────────────────────────────────────────────────

function SessionRow({ session, onDelete }) {
  const [confirming, setConfirming] = useState(false)

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: '1rem',
      padding: '1rem 0',
      borderBottom: '1px solid var(--paper-2)',
    }}>
      {/* Score badge */}
      <div style={{
        minWidth: '48px', height: '48px',
        borderRadius: 'var(--radius-sm)',
        background: scoreBg(session.best_score),
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {session.best_score !== null && session.best_score !== undefined ? (
          <>
            <span style={{ fontSize: '.75rem', fontWeight: 800, color: scoreColor(session.best_score), fontFamily: 'var(--font-display)' }}>
              {Math.round(session.best_score)}%
            </span>
            <span style={{ fontSize: '.6rem', color: scoreColor(session.best_score) }}>best</span>
          </>
        ) : (
          <span style={{ fontSize: '1rem' }}>📖</span>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.25rem' }}>
          <span style={{ fontWeight: 600, fontSize: '.88rem', fontFamily: 'var(--font-display)' }}>
            {session.topic}
          </span>
          <span style={{
            fontSize: '.65rem', padding: '1px 6px', borderRadius: '99px',
            background: 'var(--paper-2)', color: 'var(--ink-3)',
            textTransform: 'uppercase', letterSpacing: '.04em',
          }}>
            {session.language}
          </span>
        </div>
        <div style={{
          fontSize: '.78rem', color: 'var(--ink-3)',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          marginBottom: '.25rem',
        }}>
          {session.preview || 'No text preview'}
        </div>
        <div style={{ fontSize: '.72rem', color: 'var(--ink-3)', display: 'flex', gap: '.75rem' }}>
          <span>📅 {fmt(session.created_at)}</span>
          <span>📝 {session.word_count} words</span>
          {session.quiz_count > 0 && <span>❓ {session.quiz_count} quiz attempt{session.quiz_count > 1 ? 's' : ''}</span>}
        </div>
      </div>

      {/* Delete */}
      <div style={{ flexShrink: 0 }}>
        {confirming ? (
          <div style={{ display: 'flex', gap: '.35rem' }}>
            <button className="btn btn-ghost" style={{ padding: '.25rem .6rem', fontSize: '.72rem' }}
              onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" style={{ padding: '.25rem .6rem', fontSize: '.72rem', background: '#e05252' }}
              onClick={() => { setConfirming(false); onDelete(session.id) }}>
              Delete
            </button>
          </div>
        ) : (
          <button
            className="btn btn-ghost"
            style={{ padding: '.25rem .6rem', fontSize: '.72rem', color: 'var(--ink-3)' }}
            onClick={() => setConfirming(true)}
          >
            ✕
          </button>
        )}
      </div>
    </div>
  )
}

// ── Main dashboard ─────────────────────────────────────────────────────────────

export default function ProgressDashboard() {
  const [stats,   setStats]   = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const [clearing, setClearing] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [s, h] = await Promise.all([fetchStats(), fetchHistory(30)])
      setStats(s)
      setHistory(h.sessions || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleDelete = async (id) => {
    try {
      await deleteSession(id)
      setHistory(prev => prev.filter(s => s.id !== id))
      load() // refresh stats
    } catch (e) {
      alert('Failed to delete: ' + e.message)
    }
  }

  const handleClearAll = async () => {
    setClearing(true)
    try {
      await clearAllProgress()
      setConfirmClear(false)
      await load()
    } catch (e) {
      alert('Failed to clear: ' + e.message)
    } finally {
      setClearing(false)
    }
  }

  if (loading) return (
    <div className="loading-state" style={{ padding: '3rem' }}>
      <span className="spinner dark" />
      <span>Loading progress data…</span>
    </div>
  )

  if (error) return (
    <div className="status-bar error">⚠ {error}</div>
  )

  const hasData = stats && stats.total_sessions > 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>

      {/* ── Stat cards ──────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px' }}>
        <StatCard icon="📚" label="Sessions" value={stats?.total_sessions ?? 0} />
        <StatCard icon="❓" label="Quizzes taken" value={stats?.total_quizzes ?? 0} />
        <StatCard
          icon="🎯"
          label="Avg score"
          value={stats?.total_quizzes > 0 ? `${stats.avg_score}%` : '—'}
          sub={stats?.total_quizzes > 0 ? `Best: ${stats.best_score}%` : 'No quizzes yet'}
        />
        <StatCard icon="📖" label="Words read" value={(stats?.total_words ?? 0).toLocaleString('en-IN')} />
      </div>

      {!hasData && (
        <div className="empty-state">
          <div className="empty-state-icon">🌱</div>
          <div className="empty-state-text">
            No study sessions yet.<br />
            Upload a textbook image, explain it, and take a quiz — your progress will appear here.
          </div>
        </div>
      )}

      {hasData && (
        <>
          {/* ── Score chart ───────────────────────────────────────────────── */}
          <div className="card">
            <div className="card-title" style={{ marginBottom: '.5rem' }}>
              📈 Quiz scores — last 14 days
            </div>
            <ScoreChart dailyScores={stats.daily_scores} />
          </div>

          {/* ── Topics ────────────────────────────────────────────────────── */}
          {stats.topic_breakdown?.length > 0 && (
            <div className="card">
              <div className="card-title" style={{ marginBottom: '1rem' }}>
                🏷 Topics studied
              </div>
              <TopicBreakdown topics={stats.topic_breakdown} />
            </div>
          )}

          {/* ── Session history ───────────────────────────────────────────── */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <div className="card-title" style={{ marginBottom: 0 }}>
                🕐 Session history
              </div>
              {!confirmClear ? (
                <button
                  className="btn btn-ghost"
                  style={{ fontSize: '.72rem', padding: '.3rem .7rem', color: '#e05252' }}
                  onClick={() => setConfirmClear(true)}
                >
                  Clear all
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '.75rem', color: 'var(--ink-3)' }}>Sure?</span>
                  <button className="btn btn-ghost" style={{ fontSize: '.72rem', padding: '.3rem .6rem' }}
                    onClick={() => setConfirmClear(false)}>
                    Cancel
                  </button>
                  <button
                    className="btn btn-primary"
                    style={{ fontSize: '.72rem', padding: '.3rem .6rem', background: '#e05252' }}
                    disabled={clearing}
                    onClick={handleClearAll}
                  >
                    {clearing ? 'Clearing…' : 'Yes, clear all'}
                  </button>
                </div>
              )}
            </div>

            {history.length === 0 ? (
              <div style={{ color: 'var(--ink-3)', fontSize: '.875rem', textAlign: 'center', padding: '1.5rem 0' }}>
                No sessions yet.
              </div>
            ) : (
              <div>
                {history.map(s => (
                  <SessionRow key={s.id} session={s} onDelete={handleDelete} />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
