import { useState, useEffect } from 'react'

/**
 * PWAInstallPrompt
 *
 * Shows a smart "Add to Home Screen" banner when:
 *   1. The browser fires beforeinstallprompt (Chrome/Edge on Android/desktop)
 *   2. The user hasn't already dismissed or installed the app
 *
 * On iOS Safari (which doesn't fire beforeinstallprompt), shows manual
 * installation instructions instead.
 *
 * Dismissed state persists in localStorage for 7 days.
 */

const DISMISS_KEY  = 'pwa-install-dismissed'
const DISMISS_DAYS = 7

function isDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    const { until } = JSON.parse(raw)
    return Date.now() < until
  } catch (_) {
    return false
  }
}

function dismissFor(days) {
  localStorage.setItem(
    DISMISS_KEY,
    JSON.stringify({ until: Date.now() + days * 86400000 })
  )
}

function isIOS() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !window.MSStream
  )
}

function isInStandaloneMode() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

// ── iOS instruction sheet ─────────────────────────────────────────────────────
function IOSInstructions({ onDismiss }) {
  return (
    <div style={{
      position:     'fixed',
      bottom:       '1rem',
      left:         '50%',
      transform:    'translateX(-50%)',
      width:        'calc(100% - 2rem)',
      maxWidth:     '420px',
      background:   'var(--card-bg)',
      border:       '1.5px solid var(--paper-3)',
      borderRadius: 'var(--radius-lg)',
      boxShadow:    'var(--shadow-lg)',
      padding:      '1.25rem',
      zIndex:       400,
      animation:    'fadeSlideUp .35s ease',
    }}>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:'.875rem' }}>
        <div>
          <div style={{ fontFamily:'var(--font-display)', fontWeight:800, fontSize:'.95rem', color:'var(--ink)', marginBottom:'2px' }}>
            📲 Install on iPhone / iPad
          </div>
          <div style={{ fontSize:'.75rem', color:'var(--ink-3)' }}>
            Use offline without the browser
          </div>
        </div>
        <button onClick={onDismiss} style={closeBtn}>✕</button>
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:'.6rem' }}>
        {[
          { step:'1', icon:'⬆️', text: <>Tap the <strong>Share</strong> button in the Safari toolbar</> },
          { step:'2', icon:'➕', text: <>Scroll down and tap <strong>Add to Home Screen</strong></> },
          { step:'3', icon:'✅', text: <>Tap <strong>Add</strong> — the app appears on your home screen</> },
        ].map(({ step, icon, text }) => (
          <div key={step} style={{ display:'flex', alignItems:'flex-start', gap:'.65rem' }}>
            <div style={{
              width:24, height:24, borderRadius:'50%',
              background:'var(--accent)', color:'#fff',
              display:'flex', alignItems:'center', justifyContent:'center',
              fontFamily:'var(--font-display)', fontWeight:800, fontSize:'.72rem',
              flexShrink:0,
            }}>
              {step}
            </div>
            <div style={{ fontSize:'.82rem', color:'var(--ink-2)', lineHeight:1.5, paddingTop:'3px' }}>
              {icon} {text}
            </div>
          </div>
        ))}
      </div>

      {/* Arrow pointing to Safari share button */}
      <div style={{
        position:'absolute', bottom:'-10px', left:'50%',
        transform:'translateX(-50%)',
        width:0, height:0,
        borderLeft:'10px solid transparent',
        borderRight:'10px solid transparent',
        borderTop:'10px solid var(--paper-3)',
      }}/>
    </div>
  )
}

// ── Android/Desktop install banner ────────────────────────────────────────────
function InstallBanner({ onInstall, onDismiss, installing }) {
  return (
    <div style={{
      position:     'fixed',
      bottom:       '1rem',
      left:         '50%',
      transform:    'translateX(-50%)',
      width:        'calc(100% - 2rem)',
      maxWidth:     '480px',
      background:   'var(--ink)',
      border:       '1.5px solid var(--paper-3)',
      borderRadius: 'var(--radius-lg)',
      boxShadow:    'var(--shadow-lg)',
      padding:      '1rem 1.25rem',
      zIndex:       400,
      animation:    'fadeSlideUp .35s ease',
      display:      'flex',
      alignItems:   'center',
      gap:          '1rem',
    }}>
      {/* App icon */}
      <div style={{
        width:44, height:44, borderRadius:'12px',
        background:'var(--accent)', flexShrink:0,
        display:'flex', alignItems:'center', justifyContent:'center',
        fontSize:'1.4rem',
      }}>
        📚
      </div>

      {/* Text */}
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{
          fontFamily:'var(--font-display)', fontWeight:800,
          fontSize:'.88rem', color:'#fff', marginBottom:'2px',
        }}>
          Install AI Learning Companion
        </div>
        <div style={{ fontSize:'.72rem', color:'rgba(255,255,255,.55)', lineHeight:1.4 }}>
          Works offline · no browser needed · installs in seconds
        </div>
      </div>

      {/* Buttons */}
      <div style={{ display:'flex', gap:'.4rem', flexShrink:0 }}>
        <button
          onClick={onInstall}
          disabled={installing}
          style={{
            fontFamily:'var(--font-display)', fontWeight:700,
            fontSize:'.75rem', letterSpacing:'.04em', textTransform:'uppercase',
            padding:'.4rem .9rem', borderRadius:'6px', border:'none',
            background:installing ? 'rgba(255,255,255,.3)' : '#fff',
            color:installing ? 'rgba(0,0,0,.4)' : 'var(--ink)',
            cursor:installing ? 'wait' : 'pointer',
            transition:'all .15s',
          }}
        >
          {installing ? 'Installing…' : 'Install'}
        </button>
        <button onClick={onDismiss} style={closeBtn}>✕</button>
      </div>
    </div>
  )
}

const closeBtn = {
  background:   'rgba(255,255,255,.1)',
  border:       '1px solid rgba(255,255,255,.15)',
  borderRadius: '50%',
  width:        28, height:28,
  display:      'flex', alignItems:'center', justifyContent:'center',
  cursor:       'pointer',
  color:        '#fff',
  fontSize:     '.8rem',
  flexShrink:   0,
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [show, setShow]                     = useState(false)
  const [showIOS, setShowIOS]               = useState(false)
  const [installing, setInstalling]         = useState(false)
  const [installed, setInstalled]           = useState(false)

  useEffect(() => {
    // Already installed or dismissed recently — do nothing
    if (isInStandaloneMode() || isDismissed()) return

    // iOS: show manual instructions
    if (isIOS()) {
      // Delay slightly so the UI settles first
      const t = setTimeout(() => setShowIOS(true), 3000)
      return () => clearTimeout(t)
    }

    // Chrome/Edge: listen for beforeinstallprompt
    const handler = (e) => {
      e.preventDefault()             // stop the default mini-infobar
      setDeferredPrompt(e)
      setShow(true)
    }

    window.addEventListener('beforeinstallprompt', handler)

    // Already installed
    window.addEventListener('appinstalled', () => {
      setShow(false)
      setInstalled(true)
      setDeferredPrompt(null)
    })

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    setInstalling(true)
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setShow(false)
      setInstalled(true)
    } else {
      setInstalling(false)
    }
    setDeferredPrompt(null)
  }

  const handleDismiss = () => {
    setShow(false)
    setShowIOS(false)
    dismissFor(DISMISS_DAYS)
  }

  if (installed)  return null
  if (showIOS)    return <IOSInstructions   onDismiss={handleDismiss} />
  if (show)       return <InstallBanner     onInstall={handleInstall} onDismiss={handleDismiss} installing={installing} />
  return null
}
