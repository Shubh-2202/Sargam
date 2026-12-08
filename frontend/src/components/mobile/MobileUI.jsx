import { Link } from 'react-router-dom'
import Artwork from '../ui/Artwork'
import './mobile.css'

/**
 * Shared building blocks for the mobile (Stitch) experience.
 *
 * Every component here is styled exclusively through `.sgm-*` classes so the
 * desktop UI is never affected, and every interactive element is a real button,
 * link, or input wired to props supplied by the calling page.
 */

export function MobilePage({ children, className = '' }) {
  return <div className={`sgm sgm-page ${className}`}>{children}</div>
}

export function SectionHead({ title, action }) {
  return (
    <div className="sgm-section__head">
      <h2 className="sgm-section__title">{title}</h2>
      {action}
    </div>
  )
}

/**
 * Horizontal carousel card. Plays `track` (inside `tracks`) or navigates to
 * `to`. Never renders a dead control: one of the two must be supplied.
 */
export function MediaCarouselCard({ title, subtitle, artwork, mirrors, track, tracks, index, to, onPlay }) {
  const content = (
    <>
      <div className="sgm-card__art">
        {/* Blurred fill + whole poster, so 16:9 thumbnails are never cropped */}
        <Artwork
          src={artwork}
          mirrors={mirrors}
          alt=""
          className="sgm-card__art-bg"
          rounded="rounded-none"
        />
        <div className="sgm-card__art-scrim" aria-hidden="true" />
        <Artwork
          src={artwork}
          mirrors={mirrors}
          alt={title}
          className="sgm-card__art-fg"
          rounded="rounded-none"
          fit="contain"
        />
        <span className="sgm-card__play" aria-hidden="true">
          <span className="material-symbols-outlined">play_arrow</span>
        </span>
      </div>
      <div className="sgm-card__body">
        <p className="sgm-card__title">{title}</p>
        {subtitle && <p className="sgm-card__sub">{subtitle}</p>}
      </div>
    </>
  )

  if (to) {
    return (
      <Link to={to} className="sgm-card">
        {content}
      </Link>
    )
  }

  return (
    <button
      type="button"
      className="sgm-card"
      onClick={() => onPlay?.(track, tracks, index)}
      aria-label={`Play ${title}`}
    >
      {content}
    </button>
  )
}

/** Compact 2-column tile used for "Recently played" shortcuts. */
export function ShortcutTile({ title, subtitle, artwork, mirrors, onClick, to, liked }) {
  const content = (
    <>
      <span className="sgm-tile__art">
        {liked ? (
          <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
        ) : (
          <Artwork src={artwork} mirrors={mirrors} alt={title} className="w-full h-full" rounded="rounded-none" />
        )}
      </span>
      <span className="sgm-tile__body">
        <span className="sgm-tile__title">{title}</span>
        {subtitle && <span className="sgm-tile__sub">{subtitle}</span>}
      </span>
    </>
  )

  const className = `sgm-tile ${liked ? 'sgm-tile--liked' : ''}`

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" className={className} onClick={onClick} aria-label={`Play ${title}`}>
      {content}
    </button>
  )
}

/**
 * List row. Renders as a link when `to` is given, otherwise a clickable row.
 *
 * `trailing` may contain its own real control (e.g. a Like button). A <button>
 * cannot legally contain another <button> — the inner one becomes unclickable
 * and React logs a validateDOMNesting error — so when `trailing` is present the
 * row itself is a div with role="button" and separate keyboard handling.
 */
export function TrackRowMobile({ title, subtitle, artwork, mirrors, duration, active, onPress, to, trailing, index }) {
  const inner = (
    <>
      {index != null && <span className="sgm-row__index">{index}</span>}
      <span className="sgm-row__art">
        <Artwork src={artwork} mirrors={mirrors} alt={title} className="w-full h-full" rounded="rounded-none" />
      </span>
      <span className="sgm-row__body">
        <span className={`sgm-row__title ${active ? 'sgm-row__title--accent' : ''}`}>{title}</span>
        {subtitle && <span className="sgm-row__sub">{subtitle}</span>}
      </span>
      {duration != null && <span className="sgm-row__time">{duration}</span>}
      {trailing}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={`sgm-row ${active ? 'sgm-row--active' : ''}`}>
        {inner}
      </Link>
    )
  }

  if (trailing) {
    return (
      <div
        role="button"
        tabIndex={0}
        className={`sgm-row ${active ? 'sgm-row--active' : ''}`}
        onClick={onPress}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onPress?.()
          }
        }}
        aria-label={`Play ${title}`}
      >
        {inner}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`sgm-row ${active ? 'sgm-row--active' : ''}`}
      onClick={onPress}
      aria-label={`Play ${title}`}
    >
      {inner}
    </button>
  )
}

export function EmptyCard({ icon = 'music_off', title, message, action }) {
  return (
    <div className="sgm-empty">
      <div className="sgm-empty__icon">
        <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
      </div>
      <h3 className="sgm-empty__title">{title}</h3>
      {message && <p className="sgm-empty__text">{message}</p>}
      {action}
    </div>
  )
}

export function RowSkeleton({ count = 5 }) {
  return (
    <div className="sgm-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sgm-row">
          <span className="sgm-row__art" style={{ background: 'var(--sgm-high)' }} />
          <span className="sgm-row__body">
            <span
              className="sgm-row__title"
              style={{ display: 'block', height: 12, width: '70%', background: 'var(--sgm-high)', borderRadius: 4 }}
            />
            <span
              className="sgm-row__sub"
              style={{ display: 'block', height: 10, width: '40%', background: 'var(--sgm-high)', borderRadius: 4, marginTop: 6 }}
            />
          </span>
        </div>
      ))}
    </div>
  )
}
