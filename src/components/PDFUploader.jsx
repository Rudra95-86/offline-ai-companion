import { useState, useRef, useCallback } from 'react'

// ── Page pill selector ────────────────────────────────────────────────────────
function PageSelector({ total, current, onSelect, loadingPage }) {
  const MAX_VISIBLE = 10
  const pages = Array.from({ length: Math.min(total, MAX_VISIBLE) }, (_, i) => i + 1)
  const showEllipsis = total > MAX_VISIBLE

  return (
    <div style={{ marginTop: '1rem' }}>
      <div style={{
        fontSize: '.75rem', fontWeight: 600, color: 'var(--ink-3)',
        textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.5rem',
      }}>
        Pages ({total} total) — click to load
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
        {pages.map(p => {
          const active   = p === current
          const spinning = p === loadingPage
          return (
            <button
              key={p}
              onClick={() => onSelect(p)}
              disabled={spinning}
              style={{
                width: '36px', height: '36px',
                borderRadius: '8px',
                border: active ? '2px solid var(--accent)' : '1.5px solid var(--paper-3)',
                background: active ? 'var(--accent-pale)' : '#fff',
                color: active ? 'var(--accent)' : 'var(--ink-2)',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '.78rem',
                cursor: spinning ? 'wait' : 'pointer',
                transition: 'all .15s',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {spinning ? <span className="spinner dark" style={{ width: 12, height: 12, borderWidth: 1.5 }} /> : p}
            </button>
          )
        })}
        {showEllipsis && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: 'var(--ink-3)', fontSize: '.8rem' }}>…</span>
            <input
              type="number"
              min={1}
              max={total}
              placeholder={`1–${total}`}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  const v = parseInt(e.target.value)
                  if (v >= 1 && v <= total) onSelect(v)
                }
              }}
              style={{
                width: '64px', height: '36px',
                border: '1.5px solid var(--paper-3)',
                borderRadius: '8px', textAlign: 'center',
                fontFamily: 'var(--font-display)', fontWeight: 600,
                fontSize: '.78rem', outline: 'none',
                background: '#fff', color: 'var(--ink)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

// ── OCR badge ─────────────────────────────────────────────────────────────────
function OCRBadge() {
  return (
    <span style={{
      fontSize: '.68rem', fontWeight: 600,
      background: 'var(--gold-pale)', color: 'var(--gold)',
      border: '1px solid #f0d88a',
      padding: '2px 7px', borderRadius: '99px',
      letterSpacing: '.04em', textTransform: 'uppercase',
    }}>
      OCR (scanned page)
    </span>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PDFUploader({ onPageExtracted, disabled }) {
  const [pdfFile, setPdfFile]         = useState(null)    // File object kept in memory
  const [pdfBytes, setPdfBytes]       = useState(null)    // ArrayBuffer for re-uploads
  const [totalPages, setTotalPages]   = useState(0)
  const [pdfTitle, setPdfTitle]       = useState('')
  const [currentPage, setCurrentPage] = useState(null)
  const [loadingPage, setLoadingPage] = useState(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [error, setError]             = useState(null)
  const [pageIsOCR, setPageIsOCR]     = useState(false)
  const [dragOver, setDragOver]       = useState(false)
  const inputRef = useRef()

  // Convert File → ArrayBuffer once for re-use across page selections
  const readFileBytes = (file) =>
    new Promise((res, rej) => {
      const r = new FileReader()
      r.onload  = () => res(r.result)
      r.onerror = () => rej(new Error('File read failed'))
      r.readAsArrayBuffer(file)
    })

  const handleFile = useCallback(async (file) => {
    if (!file) return
    if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a PDF file.')
      return
    }

    setPdfFile(file)
    setError(null)
    setCurrentPage(null)
    setTotalPages(0)
    setPdfTitle('')
    onPageExtracted(null)
    setUploadLoading(true)

    try {
      // Read bytes once — reused for every subsequent page request
      const buffer = await readFileBytes(file)
      setPdfBytes(buffer)

      // Call /upload-pdf/info first to get page count cheaply
      const form = new FormData()
      form.append('file', new Blob([buffer], { type: 'application/pdf' }), file.name)
      const res  = await fetch('/upload-pdf/info', { method: 'POST', body: form })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }
      const info = await res.json()
      setTotalPages(info.total_pages)
      setPdfTitle(info.title || file.name)

      // Auto-load page 1
      await loadPage(buffer, file.name, 1)
    } catch (e) {
      setError(e.message)
    } finally {
      setUploadLoading(false)
    }
  }, [onPageExtracted]) // eslint-disable-line

  const loadPage = useCallback(async (bytes, filename, pageNum) => {
    setLoadingPage(pageNum)
    setError(null)

    try {
      const blob = new Blob([bytes], { type: 'application/pdf' })
      const form = new FormData()
      form.append('file', blob, filename)
      form.append('page_number', String(pageNum))

      const res  = await fetch('/upload-pdf/page', { method: 'POST', body: form })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }
      const data = await res.json()

      if (!data.success || !data.text) {
        setError(data.error || `No text found on page ${pageNum}.`)
        onPageExtracted(null)
      } else {
        setCurrentPage(pageNum)
        setPageIsOCR(data.is_ocr || false)
        onPageExtracted({
          text:       data.text,
          wordCount:  data.word_count,
          pageNumber: data.page_number,
          isOCR:      data.is_ocr,
          pdfTitle,
        })
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingPage(null)
    }
  }, [onPageExtracted, pdfTitle])

  const handlePageSelect = (pageNum) => {
    if (!pdfBytes || !pdfFile || pageNum === currentPage) return
    loadPage(pdfBytes, pdfFile.name, pageNum)
  }

  const clearPDF = () => {
    setPdfFile(null); setPdfBytes(null); setTotalPages(0)
    setPdfTitle(''); setCurrentPage(null); setError(null)
    onPageExtracted(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!pdfFile) return (
    <div
      className={`upload-zone${dragOver ? ' drag-over' : ''}`}
      onDragOver={e => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]) }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        style={{ display: 'none' }}
        onChange={e => handleFile(e.target.files?.[0])}
        disabled={disabled}
      />
      <div className="upload-icon">📄</div>
      <div className="upload-title">Drop a PDF textbook here</div>
      <div className="upload-sub">or click to browse — PDF only, max 50 MB</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.875rem' }}>

      {/* PDF info bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--paper-2)', borderRadius: 'var(--radius-sm)',
        padding: '.65rem 1rem', gap: '.75rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', minWidth: 0 }}>
          <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>📄</span>
          <div style={{ minWidth: 0 }}>
            <div style={{
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '.85rem',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {pdfTitle}
            </div>
            <div style={{ fontSize: '.72rem', color: 'var(--ink-3)' }}>
              {totalPages} page{totalPages !== 1 ? 's' : ''}
              {currentPage && ` — viewing page ${currentPage}`}
              {pageIsOCR && <>&nbsp;<OCRBadge /></>}
            </div>
          </div>
        </div>
        <button
          className="btn btn-ghost"
          style={{ padding: '.25rem .7rem', fontSize: '.75rem', flexShrink: 0 }}
          onClick={clearPDF}
        >
          ✕ Remove
        </button>
      </div>

      {/* Loading state */}
      {(uploadLoading || loadingPage) && (
        <div className="loading-state">
          <span className="spinner dark" />
          <span>
            {uploadLoading
              ? 'Reading PDF…'
              : `Loading page ${loadingPage}…`}
          </span>
        </div>
      )}

      {/* Error */}
      {error && !uploadLoading && (
        <div className="status-bar error">⚠ {error}</div>
      )}

      {/* Page selector */}
      {totalPages > 0 && !uploadLoading && (
        <PageSelector
          total={totalPages}
          current={currentPage}
          onSelect={handlePageSelect}
          loadingPage={loadingPage}
        />
      )}
    </div>
  )
}
