import { useState, useRef, useCallback } from 'react'

export default function ProgressBar({ currentTime, duration, onSeek, className = '' }) {
  const trackRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(0)

  const ratio = duration > 0 ? (dragging ? preview : currentTime) / duration : 0
  const pct = Math.max(0, Math.min(1, ratio)) * 100

  const computeFromEvent = useCallback(
    (clientX) => {
      const rect = trackRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0) return 0
      const ratio = (clientX - rect.left) / rect.width
      return Math.max(0, Math.min(1, ratio)) * duration
    },
    [duration]
  )

  const startDrag = (e) => {
    if (!duration) return
    setDragging(true)
    setPreview(computeFromEvent(e.clientX))
  }

  const onMove = (e) => {
    if (!dragging) return
    setPreview(computeFromEvent(e.clientX))
  }

  const endDrag = (e) => {
    if (!dragging) return
    const seconds = computeFromEvent(e.clientX)
    setDragging(false)
    onSeek?.(seconds)
  }

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Playback progress"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration || 0)}
      aria-valuenow={Math.round(currentTime || 0)}
      className={`relative h-1.5 rounded-full bg-surface-elevated overflow-hidden cursor-pointer group ${className}`}
      onMouseDown={startDrag}
      onMouseMove={onMove}
      onMouseUp={endDrag}
      onMouseLeave={(e) => dragging && endDrag(e)}
    >
      <div
        className="h-full bg-primary rounded-full relative"
        style={{ width: `${pct}%` }}
      >
        <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-on-surface opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </div>
  )
}
