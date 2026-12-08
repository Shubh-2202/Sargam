import { usePlayerStore } from '../../store/playerStore'

/**
 * Volume control used in the persistent bottom PlayerBar. A white, clearly
 * visible custom slider (the global native-range styling hides thumbs, so we
 * render our own rail + thumb here).
 */
export default function VolumeControl() {
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  const shown = muted ? 0 : volume
  const pct = Math.max(0, Math.min(1, shown)) * 100
  const icon = muted || volume === 0 ? 'volume_off' : volume < 0.5 ? 'volume_down' : 'volume_up'

  const onKeyDown = (e) => {
    const step = 0.05
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      setVolume(Math.min(1, volume + step))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      setVolume(Math.max(0, volume - step))
    }
  }

  const seekFromEvent = (e, rect) => {
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left
    setVolume(Math.max(0, Math.min(1, x / rect.width)))
  }

  return (
    <div className="flex items-center gap-gutter-xs">
      <button
        type="button"
        aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
        onClick={toggleMute}
        className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors"
      >
        <span className="material-symbols-outlined text-title-md">{icon}</span>
      </button>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          seekFromEvent(e, e.currentTarget.getBoundingClientRect())
        }}
        onPointerMove={(e) => {
          if (e.buttons) seekFromEvent(e, e.currentTarget.getBoundingClientRect())
        }}
        className="relative w-20 h-4 flex items-center cursor-pointer group focus:outline-none"
      >
        <div className="relative w-full h-1 rounded-full bg-white/25 group-hover:bg-white/40 transition-colors">
          <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${pct}%` }} />
          <span
            className="absolute top-1/2 w-3 h-3 rounded-full bg-white -translate-y-1/2 -translate-x-1/2 shadow"
            style={{ left: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  )
}
