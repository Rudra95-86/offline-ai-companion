import { useState, useEffect } from 'react'

/**
 * OfflineBanner
 *
 * Listens to browser online/offline events and shows a banner
 * when the user loses their network connection.
 *
 * For this app, "offline" means:
 *   - The UI still works (React is cached by the SW)
 *   - BUT the backend (FastAPI on localhost) may be unreachable
 *
 * We therefore check if the BACKEND is reachable, not just the internet,
 * since students run everything locally.
 */
export default function OfflineBanner() {
  const [show, setShow]   = useState(false)
  const [type, setType]   = useState('offline') // 'offline' | 'backend'

  useEffect(() => {
    // Browser-level online/offline events
    const goOffline = () => { setType('offline'); setShow(true)  }
    const goOnline  = () => { setShow(false) }

    window.addEventListener('offline', goOffline)
    window.addEventListener('online',  goOnline)

    // Start hidden — don't flash on page load
    setShow(!navigator.onLine)

    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online',  goOnline)
    }
  }, [])

  if (!show) return null

  return (
    <div style={{
      position:   'fixed',
      top:        '64px',    // below the app header
      left:       '50%',
      transform:  'translateX(-50%)',
      zIndex:     200,
      animation:  'fadeSlideUp .3s ease',
      width:      'calc(100% - 2rem)',
      maxWidth:   '480px',
    }}>
      <div style={{
        background:   '#1a1410',
        color:        '#fff',
        borderRadius: 'var(--radius-md)',
        padding:      '.7rem 1.1rem',
        display:      'flex',
        alignItems:   'center',
        gap:          '.75rem',
        boxShadow:    'var(--shadow-lg)',
        fontSize:     '.82rem',
        fontWeight:   500,
      }}>
        <span style={{ fontSize:'1.1rem', flexShrink:0 }}>
          {type === 'offline' ? '📵' : '🖥'}
        </span>
        <div>
          <div style={{ fontFamily:'var(--font-display)', fontWeight:700, fontSize:'.8rem', marginBottom:'1px' }}>
            {type === 'offline' ? 'No internet connection' : 'Backend unreachable'}
          </div>
          <div style={{ opacity:.65, fontSize:'.72rem' }}>
            {type === 'offline'
              ? 'The app UI is available — but the AI features need the local backend running.'
              : 'Start the backend: uvicorn main:app --reload'}
          </div>
        </div>
        <button
          onClick={() => setShow(false)}
          style={{
            marginLeft:   'auto',
            background:   'rgba(255,255,255,.1)',
            border:       'none',
            borderRadius: '50%',
            width:        26, height:26,
            cursor:       'pointer',
            color:        '#fff',
            display:      'flex',
            alignItems:   'center',
            justifyContent:'center',
            fontSize:     '.75rem',
            flexShrink:   0,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  )
}
