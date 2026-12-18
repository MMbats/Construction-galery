import { useEffect, useRef } from 'react'

// Full-screen photo viewer. photos: [{ url, label }]. Swipe, arrow keys or buttons to move.
export default function Lightbox({ photos, index, onClose, onIndex }) {
  const startX = useRef(null)
  const go = (d) => onIndex((index + d + photos.length) % photos.length)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const p = photos[index]
  if (!p) return null
  return (
    <div
      className="lightbox"
      onClick={onClose}
      onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - startX.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <img src={p.url} alt={p.label} onClick={(e) => e.stopPropagation()} />
      <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
        <span>{p.label} · {index + 1}/{photos.length}</span>
        {photos.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous">‹</button>
            <button onClick={() => go(1)} aria-label="Next">›</button>
          </>
        )}
        <button onClick={onClose} aria-label="Close">✕</button>
      </div>
    </div>
  )
}
