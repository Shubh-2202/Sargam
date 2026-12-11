import { Link } from 'react-router-dom'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import './desktop.css'

/**
 * Shared building blocks for the Spotify-inspired desktop shell.
 *
 * All styling comes from `.sgd-*` classes so the mobile (`.sgm`) and legacy
 * tablet/desktop Tailwind layouts are untouched. Every interactive element is
 * a real button or link wired to the handler passed in — no dead controls.
 */

export function SectionHead({ title, action }) {
  return (
    <div className="sgd-section__head">
      <h2 className="sgd-section__title">{title}</h2>
      {action}
    </div>
  )
}

/**
 * Square media card with a hover play button.
 * Supply `track`/`tracks` to play, or `to` to navigate.
 */
export function MediaTile({
  title,
  subtitle,
  artwork,
  mirrors,
  round = false,
  to,
  track,
  tracks,
  index = 0,
  onPlay,
}) {
  const art = (
    <div className={`sgd-card__art ${round ? 'sgd-card__art--round' : ''}`}>
      <Artwork
        src={artwork}
        mirrors={mirrors}
        alt={title}
        className="w-full h-full"
        rounded="rounded-none"
        icon={round ? 'person' : 'music_note'}
      />
      <span className="sgd-card__play" aria-hidden="true">
        <span className="material-symbols-outlined">play_arrow</span>
      </span>
    </div>
  )

  const body = (
    <div className="sgd-card__body">
      <p className="sgd-card__title">{title}</p>
      {subtitle && <p className="sgd-card__sub">{subtitle}</p>}
    </div>
  )

  if (to) {
    return (
      <Link to={to} className="sgd-card" aria-label={title}>
        {art}
        {body}
      </Link>
    )
  }

  return (
    <button
      type="button"
      className="sgd-card"
      onClick={() => onPlay?.(track, tracks, index)}
      aria-label={`Play ${title}`}
    >
      {art}
      {body}
    </button>
  )
}

/** Compact "quick access" tile. */
export function QuickTile({ title, artwork, mirrors, to, liked, onClick }) {
  const art = (
    <span className={`sgd-quick__art ${liked ? 'sgd-quick__art--liked' : ''}`}>
      {liked ? (
        <span
          className="material-symbols-outlined"
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-hidden="true"
        >
          favorite
        </span>
      ) : (
        <Artwork src={artwork} mirrors={mirrors} alt="" className="w-full h-full" rounded="rounded-none" />
      )}
    </span>
  )

  const body = <p className="sgd-quick__name">{title}</p>

  if (to) {
    return (
      <Link to={to} className="sgd-quick__tile">
        {art}
        {body}
      </Link>
    )
  }

  return (
    <button type="button" className="sgd-quick__tile" onClick={onClick} aria-label={`Play ${title}`}>
      {art}
      {body}
    </button>
  )
}

/** Track list row used on Home, Album, Playlist and Liked pages. */
export function TrackListRow({
  track,
  index,
  tracks,
  currentId,
  liked,
  onPlay,
  onLike,
  onRemove,
  showAlbum = false,
}) {
  return (
    <div
      className={`sgd-track ${currentId === track.id ? 'is-current' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onPlay?.(tracks, index)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onPlay?.(tracks, index)
        }
      }}
      aria-label={`Play ${track.title}`}
    >
      <span className="sgd-track__index">{String(index + 1).padStart(2, '0')}</span>

      <span className="sgd-track__main">
        <span className="sgd-track__art">
          <Artwork
            src={track.artwork}
            mirrors={track.mirrors}
            alt=""
            className="w-full h-full"
            rounded="rounded-none"
          />
        </span>
        <span className="sgd-track__text">
          <p className="sgd-track__title">{track.title}</p>
          <p className="sgd-track__artist">{track.artist}</p>
        </span>
      </span>

      <span className="sgd-track__album">{showAlbum ? track.album || '—' : ''}</span>

      <span className="sgd-track__actions">
        {onRemove && (
          <button
            type="button"
            className="sgd-track__remove"
            onClick={(e) => {
              e.stopPropagation()
              onRemove(track)
            }}
            aria-label={`Remove ${track.title} from playlist`}
            title="Remove from playlist"
          >
            <span className="material-symbols-outlined" aria-hidden="true">remove_circle</span>
          </button>
        )}
        {onLike && (
          <button
            type="button"
            className={`sgd-like ${liked ? 'is-liked' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              onLike(track)
            }}
            aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            aria-pressed={liked}
          >
            <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
          </button>
        )}
        <span className="sgd-track__time">
          {track.duration ? `${Math.floor(track.duration / 60)}:${String(track.duration % 60).padStart(2, '0')}` : '--:--'}
        </span>
      </span>
    </div>
  )
}

export function TrackListHead({ showAlbum = false }) {
  return (
    <div className="sgd-tracks__head" aria-hidden="true">
      <span>#</span>
      <span>Title</span>
      <span>{showAlbum ? 'Album' : ''}</span>
      <span style={{ textAlign: 'right' }}>Time</span>
    </div>
  )
}

export function CardSkeletonGrid({ count = 5 }) {
  return (
    <div className="sgd-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sgd-card" style={{ cursor: 'default' }}>
          <div className="sgd-skel" style={{ aspectRatio: '1 / 1', borderRadius: 6 }} />
          <div className="sgd-skel" style={{ height: 12, width: '75%' }} />
          <div className="sgd-skel" style={{ height: 10, width: '50%' }} />
        </div>
      ))}
    </div>
  )
}

export function DesktopEmpty({ icon = 'music_off', title, message, action }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        padding: '48px 24px',
        textAlign: 'center',
        color: 'var(--d-muted)',
      }}
    >
      {icon === 'hourglass_top' ? (
        <Spinner size={32} />
      ) : (
        <span className="material-symbols-outlined" style={{ fontSize: 40, opacity: 0.5 }} aria-hidden="true">
          {icon}
        </span>
      )}
      <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--d-text)' }}>{title}</p>
      {message && <p style={{ margin: 0, fontSize: 13, maxWidth: '42ch', lineHeight: 1.6 }}>{message}</p>}
      {action}
    </div>
  )
}
