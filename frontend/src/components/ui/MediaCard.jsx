import { Link } from 'react-router-dom'
import Artwork from './Artwork'
import { usePlayerStore } from '../../store/playerStore'

/**
 * Square media card used for mixes / albums / playlists. Shows a hover play
 * FAB. If `track` is provided, play starts immediately; otherwise it links to
 * `to`.
 */
export default function MediaCard({ title, subtitle, artwork, mirrors, to, track, tracks, index, onArtworkFail }) {
  const playQueue = usePlayerStore((s) => s.playQueue)

  const handlePlay = (e) => {
    if (!track && !tracks) return
    e.preventDefault()
    e.stopPropagation()
    playQueue(tracks || [track], index ?? 0)
  }

  const content = (
    <>
      <div className="relative w-full aspect-square rounded overflow-hidden">
        <Artwork
          src={artwork}
          mirrors={mirrors}
          alt={title}
          className="w-full h-full"
          rounded="rounded"
          onFail={onArtworkFail}
        />
        {(track || tracks) && (
          <span
            onClick={handlePlay}
            className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center absolute bottom-2 right-2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-state-change shadow-lg"
          >
            <span className="material-symbols-outlined text-title-lg ms-fill">play_arrow</span>
          </span>
        )}
      </div>
      <header className="flex flex-col gap-gutter-xs">
        <h3 className="font-body text-title-md text-on-surface truncate">{title}</h3>
        {subtitle && (
          <p className="font-body text-body-md text-on-surface-muted line-clamp-2">{subtitle}</p>
        )}
      </header>
    </>
  )

  const className =
    'group h-full rounded-md bg-surface-card p-gutter-md flex flex-col gap-gutter-sm transition-colors duration-state-change hover:bg-surface-elevated'

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <div className={className} role={track || tracks ? 'button' : undefined} onClick={track || tracks ? handlePlay : undefined} tabIndex={0}>
      {content}
    </div>
  )
}
