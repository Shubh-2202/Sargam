import Artwork from './Artwork'
import { secondsToTime } from '../../lib/format'
import { usePlayerStore } from '../../store/playerStore'

export default function TrackRow({
  track,
  index,
  tracks,
  active,
  onLike,
  liked,
  showAlbum = false,
  showPlays = false,
  right,
  onArtworkFail,
}) {
  const playQueue = usePlayerStore((s) => s.playQueue)
  const toggle = usePlayerStore((s) => s.toggle)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const current = usePlayerStore((s) => s.current)

  const isCurrent = current?.id === track.id
  const playingThis = isCurrent && isPlaying

  const handlePlay = () => {
    if (isCurrent) toggle()
    else playQueue(tracks || [track], index ?? 0)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handlePlay}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handlePlay()
        }
      }}
      className={`group grid items-center gap-gutter-md px-gutter-sm py-gutter-xs rounded transition-colors duration-state-change cursor-pointer ${
        active ? 'bg-surface-elevated' : 'hover:bg-surface-elevated'
      }`}
      style={{
        gridTemplateColumns: `28px 1fr ${showAlbum ? '120px ' : ''}${showPlays ? '76px ' : ''}56px`,
      }}
    >
      <div className="flex items-center justify-center">
        {playingThis ? (
          <span className="material-symbols-outlined text-primary text-title-md ms-fill">
            graphic_eq
          </span>
        ) : (
          <>
            <span className={`font-mono text-mono-sm tabular-nums ${isCurrent ? 'text-primary' : 'text-on-surface-muted group-hover:hidden'}`}>
              {String((index ?? 0) + 1).padStart(2, '0')}
            </span>
            <span className="material-symbols-outlined text-on-surface text-title-md hidden group-hover:inline ms-fill">
              play_arrow
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-gutter-sm min-w-0">
        <Artwork
          src={track.artwork}
          mirrors={track.mirrors}
          alt={track.title}
          className="w-10 h-10 shrink-0"
          rounded="rounded-sm"
          onFail={onArtworkFail}
        />
        <div className="min-w-0">
          <p className={`font-body text-title-md truncate ${isCurrent ? 'text-primary' : 'text-on-surface'}`}>
            {track.title}
          </p>
          <p className="font-body text-label-sm text-on-surface-muted truncate">
            {track.artist}
          </p>
        </div>
      </div>

      {showAlbum && (
        <span className="font-body text-body-md text-on-surface-muted truncate hidden md:block">
          {track.album || '—'}
        </span>
      )}

      {showPlays && (
        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums text-right hidden sm:block">
          {track.playCount ? `${(track.playCount / 1_000_000).toFixed(1)}M` : '—'}
        </span>
      )}

      <div className="flex items-center justify-end gap-gutter-xs">
        {onLike && (
          <button
            type="button"
            aria-label={liked ? 'Unlike' : 'Like'}
            onClick={(e) => {
              e.stopPropagation()
              onLike(track)
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors duration-state-change ${
              liked
                ? 'text-primary'
                : 'text-on-surface-muted opacity-0 group-hover:opacity-100 hover:text-on-surface'
            }`}
          >
            <span className={`material-symbols-outlined text-title-md ${liked ? 'ms-fill' : ''}`}>
              favorite
            </span>
          </button>
        )}
        {right ?? (
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {secondsToTime(track.duration)}
          </span>
        )}
      </div>
    </div>
  )
}
