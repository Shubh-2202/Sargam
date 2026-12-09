import { Link } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artistHref } from '../../lib/artist'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import ProgressBar from './ProgressBar'
import VolumeControl from './VolumeControl'

export default function PlayerBar() {
  const {
    current,
    isPlaying,
    currentTime,
    duration,
    loadingTrack,
    shuffle,
    repeat,
    toggle,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
  } = usePlayerStore()

  const isLiked = useLibraryStore((s) => (current ? s.isLiked(current.id) : false))
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)
  const toggleQueue = useUiStore((s) => s.toggleQueue)

  if (!current) {
    return (
      <footer className="hidden lg:grid sticky bottom-0 z-30 bg-surface border-t border-outline-variant px-gutter-md py-gutter-sm grid-cols-[1fr_1.5fr_1fr] items-center gap-gutter-md">
        <div className="flex items-center gap-gutter-md text-on-surface-muted">
          <div className="w-14 h-14 rounded bg-surface-card flex items-center justify-center">
            <span className="material-symbols-outlined text-on-surface-muted">music_note</span>
          </div>
          <div>
            <p className="font-body text-title-md text-on-surface-muted">Nothing playing</p>
            <p className="font-body text-label-sm text-on-surface-muted">Pick a track to start</p>
          </div>
        </div>
        <div className="text-center text-label-sm text-on-surface-muted">—</div>
        <div />
      </footer>
    )
  }

  return (
    <footer
      aria-label="Music player"
      className="sticky bottom-0 z-30 bg-surface border-t border-outline-variant px-gutter-md py-gutter-sm hidden lg:grid grid-cols-[1fr_1.5fr_1fr] items-center gap-gutter-md"
    >
      {/* Track info */}
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={openNowPlaying}
          className="shrink-0"
          aria-label="Open full player"
        >
          <Artwork
            src={current.artwork}
            mirrors={current.mirrors}
            alt={current.title}
            className="w-14 h-14"
            rounded="rounded"
          />
        </button>
        <div className="min-w-0">
          <Link to="/" className="font-body text-title-md text-on-surface hover:underline block truncate">
            {current.title}
          </Link>
          <Link
            to={artistHref(current)}
            className="font-body text-label-sm text-on-surface-muted hover:text-on-surface block truncate"
          >
            {current.artist || 'Unknown artist'}
          </Link>
        </div>
        <button
          type="button"
          aria-label={isLiked ? 'Unlike current track' : 'Like current track'}
          onClick={() => toggleLike(current).catch(() => {})}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            isLiked ? 'text-primary' : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
          }`}
        >
          <span className={`material-symbols-outlined text-title-md ${isLiked ? 'ms-fill' : ''}`}>
            favorite
          </span>
        </button>
      </div>

      {/* Transport + progress */}
      <div className="flex flex-col items-center gap-gutter-xs">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            aria-label="Shuffle"
            onClick={toggleShuffle}
            className={`transition-colors ${shuffle ? 'text-primary' : 'text-on-surface-muted hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-title-md">shuffle</span>
          </button>
          <button
            type="button"
            aria-label="Previous track"
            onClick={prev}
            className="text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-headline-md ms-fill">skip_previous</span>
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={toggle}
            className="w-10 h-10 rounded-full bg-primary text-on-primary hover:bg-secondary hover:scale-105 flex items-center justify-center transition-all duration-state-change"
          >
            {loadingTrack ? (
              <Spinner light size={24} />
            ) : (
              <span className="material-symbols-outlined text-headline-md ms-fill">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label="Next track"
            onClick={() => next(false)}
            className="text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-headline-md ms-fill">skip_next</span>
          </button>
          <button
            type="button"
            aria-label={`Repeat: ${repeat}`}
            onClick={cycleRepeat}
            className={`transition-colors ${repeat !== 'off' ? 'text-primary' : 'text-on-surface-muted hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-title-md">
              {repeat === 'one' ? 'repeat_one' : 'repeat'}
            </span>
          </button>
        </div>

        <div className="w-full max-w-lg flex items-center gap-gutter-sm">
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {secondsToTime(Math.floor(currentTime))}
          </span>
          <ProgressBar currentTime={currentTime} duration={duration} onSeek={seek} className="flex-1" />
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {secondsToTime(Math.floor(duration))}
          </span>
        </div>
      </div>

      {/* Utilities */}
      <div className="flex items-center justify-end gap-gutter-sm">
        <button
          type="button"
          aria-label="Queue"
          onClick={toggleQueue}
          className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-title-md">queue_music</span>
        </button>
        <VolumeControl />
        <button
          type="button"
          aria-label="Fullscreen player"
          onClick={openNowPlaying}
          className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-title-md">open_in_full</span>
        </button>
      </div>
    </footer>
  )
}
