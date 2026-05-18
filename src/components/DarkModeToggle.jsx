import { useState, useEffect } from 'react'

/**
 * DarkModeToggle
 * - Reads saved preference from localStorage on mount
 * - Falls back to OS preference (prefers-color-scheme)
 * - Applies/removes `dark` class on <html>
 * - Saves choice to localStorage
 */
export default function DarkModeToggle() {
  const [dark, setDark] = useState(() => {
    // 1. Check saved preference
    const saved = localStorage.getItem('theme')
    if (saved === 'dark')  return true
    if (saved === 'light') return false
    // 2. Fall back to OS preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  // Apply class to <html> whenever `dark` changes
  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('theme', 'light')
    }
  }, [dark])

  const toggle = () => setDark(d => !d)

  return (
    <button
      onClick={toggle}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      style={{
        display:        'inline-flex',
        alignItems:     'center',
        justifyContent: 'center',
        width:          36,
        height:         36,
        borderRadius:   '50%',
        border:         '1px solid rgba(255,255,255,.18)',
        background:     dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.08)',
        color:          '#fff',
        cursor:         'pointer',
        fontSize:       '1rem',
        flexShrink:     0,
        transition:     'background 200ms ease, transform 200ms ease',
      }}
      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,.2)'}
      onMouseLeave={e => e.currentTarget.style.background = dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.08)'}
    >
      {/* Animate icon swap with a small scale bounce */}
      <span
        key={dark ? 'sun' : 'moon'}
        style={{ animation: 'iconPop .2s ease', display: 'inline-block' }}
      >
        {dark ? '☀️' : '🌙'}
      </span>
      <style>{`
        @keyframes iconPop {
          0%   { transform: scale(0.6) rotate(-20deg); opacity: 0; }
          60%  { transform: scale(1.2) rotate(5deg);  opacity: 1; }
          100% { transform: scale(1)   rotate(0deg);  opacity: 1; }
        }
      `}</style>
    </button>
  )
}
