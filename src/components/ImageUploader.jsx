import { useState, useRef, useCallback } from 'react'

export default function ImageUploader({ onImageSelected, disabled }) {
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState(null)
  const inputRef = useRef()

  const handleFile = useCallback((file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPEG, PNG, WEBP, etc.)')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    onImageSelected(file)
  }, [onImageSelected])

  const onInputChange = (e) => handleFile(e.target.files?.[0])

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const clearImage = () => {
    setPreview(null)
    onImageSelected(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div>
      {preview ? (
        <div className="image-preview-wrap">
          <img src={preview} alt="Uploaded textbook page" />
          <button className="image-preview-clear" onClick={clearImage} title="Remove image">✕</button>
        </div>
      ) : (
        <div
          className={`upload-zone${dragOver ? ' drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={onInputChange}
            disabled={disabled}
            style={{ display: 'none' }}
          />
          <div className="upload-icon">📷</div>
          <div className="upload-title">Drop a textbook photo here</div>
          <div className="upload-sub">or click to browse — JPEG, PNG, WEBP supported</div>
        </div>
      )}
    </div>
  )
}
