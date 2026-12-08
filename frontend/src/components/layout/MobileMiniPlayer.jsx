import { usePlayerStore } from '../../store/playerStore'
import { useUiStore } from '../../store/uiStore'
import Artwork from '../ui/Artwork'

export default function MobileMiniPlayer() {
  const current = usePlayerStore((s) => s.current)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const toggle = usePlayerStore((s) => s.toggle)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)

  if (!current) return null
  const pct = duration > 0 ? Math.min(1, currentTime / duration) * 100 : 0

  return (
    <div className="lg:hidden bg-surface border-t border-outline-variant">
      <div className="mx-gutter-sm mt-gutter-sm rounded bg-surface-card border border-outline-variant px-gutter-sm py-gutter-xs flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={openNowPlaying}
          className="flex items-center gap-gutter-sm flex-1 min-w-0 text-left"
        >
          <Artwork src={current.artwork} mirrors={current.mirrors} alt={current.title} className="w-10 h-10" rounded="rounded-sm" />
          <div className="min-w-0 flex-1">
            <p className="font-body text-label-lg text-on-surface truncate">{current.title}</p>
            <p className="font-body text-label-sm text-on-surface-muted truncate">{current.artist}</p>
          </div>
        </button>
        <button
          type="button"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          onClick={toggle}
          className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface"
        >
          <span className="material-symbols-outlined text-headline-md ms-fill">
            {isPlaying ? 'pause' : 'play_arrow'}
          </span>
        </button>
      </div>
      <div className="mx-gutter-md h-0.5 bg-surface-elevated overflow-hidden mt-gutter-xs">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
