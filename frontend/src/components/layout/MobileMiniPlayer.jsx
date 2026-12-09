import { usePlayerStore } from '../../store/playerStore'
import { useUiStore } from '../../store/uiStore'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import '../mobile/mobile.css'

/**
 * Stitch mini-player. Reads the single global player store — it never owns an
 * audio element or playback state, so it stays in sync across navigation.
 */
export default function MobileMiniPlayer() {
  const current = usePlayerStore((s) => s.current)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const loadingTrack = usePlayerStore((s) => s.loadingTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const toggle = usePlayerStore((s) => s.toggle)

  const openNowPlaying = useUiStore((s) => s.openNowPlaying)
  const toggleQueue = useUiStore((s) => s.toggleQueue)
  const queueOpen = useUiStore((s) => s.queueOpen)

  if (!current) return null

  const pct = duration > 0 ? Math.min(1, currentTime / duration) * 100 : 0

  return (
    <div className="sgm sgm-mini lg:hidden">
      <div className="sgm-mini__progress">
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="sgm-mini__body">
        <button
          type="button"
          className="sgm-mini__track"
          onClick={openNowPlaying}
          aria-label={`Open player for ${current.title}`}
        >
          <span className="sgm-mini__art">
            <Artwork
              src={current.artwork}
              mirrors={current.mirrors}
              alt={current.title}
              className="w-full h-full"
              rounded="rounded-none"
            />
          </span>
          <span className="sgm-mini__meta">
            <span className="sgm-mini__title">{current.title}</span>
            <span className="sgm-mini__sub">{current.artist}</span>
          </span>
        </button>

        <div className="sgm-mini__actions">
          <button
            type="button"
            className="sgm-mini__btn"
            onClick={toggleQueue}
            aria-label="Open queue"
            aria-pressed={queueOpen}
            style={queueOpen ? { color: 'var(--sgm-primary)' } : undefined}
          >
            <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
          </button>
          <button
            type="button"
            className="sgm-mini__btn sgm-mini__btn--primary"
            onClick={toggle}
            aria-label={isPlaying ? 'Pause playback' : 'Play playback'}
          >
            {loadingTrack ? (
              <Spinner light size={20} />
            ) : (
              <span className="material-symbols-outlined" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
