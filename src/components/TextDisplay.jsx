export default function TextDisplay({ text, wordCount, onEdit }) {
  if (!text) return (
    <div className="empty-state">
      <div className="empty-state-icon">📄</div>
      <div className="empty-state-text">
        Upload an image above to extract text automatically.
      </div>
    </div>
  )

  return (
    <div>
      <div className="text-box" aria-label="Extracted text">{text}</div>
      <div className="text-meta">
        <span>📝 {wordCount} words detected</span>
        {onEdit && (
          <button
            className="btn btn-ghost"
            style={{ padding: '.2rem .7rem', fontSize: '.75rem' }}
            onClick={onEdit}
          >
            Edit text
          </button>
        )}
      </div>
    </div>
  )
}
