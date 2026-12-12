import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artistHref } from '../../lib/artist'
import { useLyrics, activeLineIndex } from '../../lib/useLyrics'
import Artwork from '../ui/Artwork'
import AddToQueue from '../player/AddToQueue'
import './desktop.css'

/** Seekable progress bar for the right panel. */
function PanelScrubber({ currentTime, duration, onSeek }) {
  const trackRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(0)

  const valueAt = (clientX) => {
    const el = trackRef.current
    if (!el || !duration) return 0
    const rect = el.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    return ratio * duration
  }

  const shown = dragging ? preview : currentTime || 0
  const pct = duration > 0 ? Math.min(100, Math.max(0, (shown / duration) * 100)) : 0

  useEffect(() => {
    if (!dragging) setPreview(currentTime || 0)
  }, [currentTime, dragging])

  const handleDown = (e) => {
    if (!duration) return
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      /* synthetic pointer / unsupported capture */
    }
    const value = valueAt(e.clientX)
    setDragging(true)
    setPreview(value)
    onSeek?.(value)
  }

  const handleMove = (e) => {
    if (!dragging || !duration) return
    const value = valueAt(e.clientX)
    setPreview(value)
    onSeek?.(value)
  }

  const handleUp = (e) => {
    if (!dragging) return
    setDragging(false)
    onSeek?.(valueAt(e.clientX))
  }

  const handleKey = (e) => {
    if (!duration) return
    const step = e.shiftKey ? 10 : 5
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      onSeek?.(Math.min(duration, (currentTime || 0) + step))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      onSeek?.(Math.max(0, (currentTime || 0) - step))
    }
  }

  return (
    <div className="sgd-np__progress">
      <div
        ref={trackRef}
        className="sgd-np__bar sgd-np__bar--seek"
        role="slider"
        tabIndex={0}
        aria-label="Seek through track"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration || 0)}
        aria-valuenow={Math.floor(shown)}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => setDragging(false)}
        onKeyDown={handleKey}
      >
        <span className="sgd-np__bar-track">
          <span style={{ width: `${pct}%` }} />
        </span>
      </div>
      <div className="sgd-np__times">
        <span>{secondsToTime(Math.floor(shown))}</span>
        <span>{secondsToTime(Math.floor(duration || 0))}</span>
      </div>
    </div>
  )
}

/**
 * Lyrics for the current track, with the synced line following playback.
 *
 * Falls back to plain lyrics (no highlight) when the provider has no synced
 * timings, and states plainly when there are no lyrics at all — nothing is
 * fabricated.
 */
function LyricsBlock({ track, currentTime, onSeek }) {
  const { status, lyrics } = useLyrics(track)
  const synced = lyrics?.syncedLyrics || []
  const active = activeLineIndex(synced, currentTime)
  const bodyRef = useRef(null)
  const activeRef = useRef(null)

  // Keep the line being sung visible inside the card without scrolling the
  // whole right panel.
  useEffect(() => {
    const body = bodyRef.current
    const line = activeRef.current
    if (!body || !line || active < 0) return
    const bodyRect = body.getBoundingClientRect()
    const lineRect = line.getBoundingClientRect()
    const target =
      body.scrollTop + (lineRect.top - bodyRect.top) - body.clientHeight / 2 + lineRect.height / 2
    body.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
  }, [active])

  let body
  if (status === 'loading') {
    body = <p className="sgd-np__lyrics-hint">Loading lyrics…</p>
  } else if (status === 'error') {
    body = <p className="sgd-np__lyrics-hint">Couldn&rsquo;t load lyrics right now.</p>
  } else if (status === 'empty' || !lyrics) {
    body = <p className="sgd-np__lyrics-hint">No lyrics available for this track.</p>
  } else if (synced.length > 0) {
    body = (
      <div className="sgd-np__lyrics is-synced" ref={bodyRef}>
        {synced.map((line, i) => (
          <button
            key={`${line.time}-${i}`}
            type="button"
            ref={i === active ? activeRef : null}
            className={`sgd-np__lyric sgd-np__lyric--seek ${i === active ? 'is-active' : ''}`}
            onClick={() => onSeek?.(line.time)}
            title={`Seek to ${secondsToTime(Math.floor(line.time))}`}
          >
            {line.text || '\u00A0'}
          </button>
        ))}
      </div>
    )
  } else {
    body = (
      <div className="sgd-np__lyrics is-static">
        {String(lyrics.plainLyrics || '')
          .split('\n')
          .map((line, i) => (
            <p key={i} className="sgd-np__lyric">{line || '\u00A0'}</p>
          ))}
      </div>
    )
  }

  return (
    <section className="sgd-np__lyrics-card" aria-label="Lyrics">
      <div className="sgd-np__lyrics-head">
        <span className="sgd-np__lyrics-title">Lyrics</span>
        {synced.length > 0 && (
          <span className="sgd-np__lyrics-live">Live</span>
        )}
      </div>
      {body}
    </section>
  )
}

/**
 * Right Now Playing panel.
 *
 * Layout contract (critical):
 *   .sgd__right            -> height 100%, flex column, overflow hidden
 *   .sgd-right__head       -> flex-shrink 0 (fixed header, always visible)
 *   .sgd-right__body       -> flex 1, min-height 0, overflow-y auto
 *   .sgd-right__footer     -> flex-shrink 0 (pinned above the player)
 *
 * The panel itself never scrolls with the centre column; only its inner body
 * scrolls, so the header and the player boundary stay put.
 *
 * Reflects the real current track from the global player store. Every control
 * drives the single shared player — this file owns no audio state.
 */
export default function DesktopNowPlaying() {
  const navigate = useNavigate()
  const current = usePlayerStore((s) => s.current)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const seek = usePlayerStore((s) => s.seek)

  // Subscribe to the array so the heart updates when a like is toggled.
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const collapsed = useUiStore((s) => s.rightPanelCollapsed)
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)

  const isLiked = current ? likedSongs.some((t) => t.id === current.id) : false
  const upNext = index >= 0 ? queue.slice(index + 1) : []
  const visibleUpNext = upNext.slice(0, 7)

  if (collapsed) {
    return (
      <aside className="sgd__panel sgd__right is-collapsed" aria-label="Now playing">
        <div className="sgd-right__inner">
          <button
            type="button"
            className="sgd-iconbtn"
            onClick={toggleRightPanel}
            aria-label="Expand now playing panel"
            title="Expand panel"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <span className="sgd-right__rail-label" aria-hidden="true">
            Now Playing
          </span>
        </div>
      </aside>
    )
  }

  return (
    <aside className="sgd__panel sgd__right" aria-label="Now playing">
      {/* A. Fixed header — always visible */}
      <div className="sgd-right__head">
        <h2 className="sgd-right__title">Now Playing</h2>
        <button
          type="button"
          className="sgd-iconbtn"
          onClick={toggleRightPanel}
          aria-label="Collapse now playing panel"
          title="Collapse panel"
        >
          <span className="material-symbols-outlined">chevron_right</span>
        </button>
      </div>

      {/* B. Independently scrollable inner content */}
      <div className="sgd-right__body">
        {!current ? (
          <div className="sgd-np__empty">
            <span className="material-symbols-outlined" aria-hidden="true">album</span>
            <p>Nothing playing yet.<br />Pick a track to see it here.</p>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="sgd-np__art"
              onClick={openNowPlaying}
              aria-label="Open full player"
            >
              <Artwork
                src={current.artwork}
                mirrors={current.mirrors}
                alt={current.title}
                className="w-full h-full"
                rounded="rounded-none"
                size={1000}
                priority
              />
            </button>

            <div className="sgd-np__meta">
              <div className="sgd-np__text">
                <p className="sgd-np__name" title={current.title}>{current.title}</p>
                <p className="sgd-np__artist" title={current.artist}>{current.artist}</p>
              </div>
              <button
                type="button"
                className={`sgd-like ${isLiked ? 'is-liked' : ''}`}
                onClick={() => toggleLike(current).catch(() => {})}
                aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                aria-pressed={isLiked}
                style={{ opacity: 1 }}
              >
                <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
              </button>
            </div>

            {/* Live, seekable progress of the real playback */}
            <PanelScrubber currentTime={currentTime} duration={duration} onSeek={seek} />

            <Link
              to={artistHref(current)}
              className="sgd-np__card sgd-np__card--link"
              aria-label={`Open ${current.artist || 'artist'} profile`}
            >
              <p className="sgd-np__label">Artist</p>
              <p className="sgd-np__value">{current.artist || 'Unknown artist'}</p>
              <span className="material-symbols-outlined sgd-np__card-arrow" aria-hidden="true">
                chevron_right
              </span>
            </Link>

            {current.album && (
              <div className="sgd-np__card">
                <p className="sgd-np__label">Album</p>
                <p className="sgd-np__value">{current.album}</p>
              </div>
            )}

            {/* Lyrics — resolved from the lyrics provider, with the active
                synced line following real playback position. */}
            <LyricsBlock track={current} currentTime={currentTime} onSeek={seek} />

            {/* Next in queue — real upcoming tracks */}
            <section className="sgd-np__block" aria-label="Next in queue">
              <p className="sgd-np__label" style={{ marginBottom: 8 }}>
                Next in queue {visibleUpNext.length > 0 && `· ${visibleUpNext.length}`}
              </p>
              {visibleUpNext.length === 0 ? (
                <p className="sgd-np__hint">Nothing queued after this track.</p>
              ) : (
                <div className="sgd-np__queue">
                  {visibleUpNext.map((track, i) => (
                    <div
                      key={`${track.id}-${i}`}
                      className="sgd-np__queue-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => playQueue(queue, index + 1 + i)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          playQueue(queue, index + 1 + i)
                        }
                      }}
                      aria-label={`Play ${track.title}`}
                    >
                      <span className="sgd-np__queue-art">
                        <Artwork
                          src={track.artwork}
                          mirrors={track.mirrors}
                          alt=""
                          className="w-full h-full"
                          rounded="rounded-none"
                        />
                      </span>
                      <span className="sgd-np__queue-body">
                        <p className="sgd-np__queue-title">{track.title}</p>
                        <Link
                          to={artistHref(track)}
                          className="sgd-np__queue-sub sgd-np__queue-artist"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {track.artist || 'Unknown artist'}
                        </Link>
                      </span>
                      {track.duration ? (
                        <span className="sgd-np__queue-time">{secondsToTime(track.duration)}</span>
                      ) : null}
                      <button
                        type="button"
                        className="sgd-np__queue-remove"
                        aria-label={`Remove ${track.title} from queue`}
                        title="Remove from queue"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeFromQueue(index + 1 + i)
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Artist / production link beneath the queue */}
            <Link to={artistHref(current)} className="sgd-np__queue-artist-card">
              <div style={{ minWidth: 0 }}>
                <p className="sgd-np__label">Artist / Production</p>
                <p className="sgd-np__queue-artist-name">{current.artist || 'Unknown artist'}</p>
              </div>
              <span className="material-symbols-outlined sgd-np__card-arrow" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          </>
        )}
      </div>

      {/* C. Pinned footer — stops above the bottom player */}
      {current && (
        <div className="sgd-right__footer" style={{ display: 'flex', gap: 8 }}>
          <AddToQueue buttonClassName="sgd-btn sgd-btn--secondary" showLabel label="Add songs" panelAlign="right" />
          <button
            type="button"
            className="sgd-btn sgd-btn--secondary"
            onClick={() => navigate('/explore')}
          >
            <span className="material-symbols-outlined">explore</span>
            Explore more
          </button>
        </div>
      )}
    </aside>
  )
}
