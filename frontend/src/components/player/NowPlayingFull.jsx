import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artistHref } from '../../lib/artist'
import { useLyrics, activeLineIndex } from '../../lib/useLyrics'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import AddToPlaylist from './AddToPlaylist'
import AddToQueue from './AddToQueue'
import './nowPlaying.css'

/**
 * Full-screen desktop player ("Now Playing").
 *
 * Visuals mirror the SARGAM Now Playing design:
 *   - header: brand + "Minimize Player"
 *   - left card: artwork / title / red lyrics card / scrubber / transport /
 *     action bar
 *   - right card: "Next in Queue" with the current row and the up-next list
 *
 * All controls drive the single global player store — this file owns no audio
 * state, and the queue/lyrics are the real ones for the current track.
 */
export default function NowPlayingFull() {
  const navigate = useNavigate()
  const open = useUiStore((s) => s.nowPlayingOpen)
  const close = useUiStore((s) => s.closeNowPlaying)
  const toggleQueue = useUiStore((s) => s.toggleQueue)

  const current = usePlayerStore((s) => s.current)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const loadingTrack = usePlayerStore((s) => s.loadingTrack)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const autoplay = usePlayerStore((s) => s.autoplay)
  const toggle = usePlayerStore((s) => s.toggle)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const seek = usePlayerStore((s) => s.seek)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const setAutoplay = usePlayerStore((s) => s.setAutoplay)
  const clearQueue = usePlayerStore((s) => s.clearQueue)
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState('')
  const menuRef = useRef(null)

  const isLiked = current ? likedSongs.some((t) => t.id === current.id) : false

  const flash = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(flash._t)
    flash._t = window.setTimeout(() => setToast(''), 1800)
  }, [])

  useEffect(() => {
    if (!open) {
      setMenuOpen(false)
      setToast('')
    }
  }, [open])

  useEffect(() => {
    setMenuOpen(false)
  }, [current?.id])

  // Esc minimizes; click-away closes the more-menu.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase()
      const typing = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable
      if (e.key === 'Escape' && !typing) {
        if (menuOpen) setMenuOpen(false)
        else close()
      }
    }
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open, menuOpen, close])

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  if (!open || !current) return null

  const upNext = index >= 0 ? queue.slice(index + 1) : []
  const queuedSeconds = upNext.reduce((sum, t) => sum + (t.duration || 0), 0)
  const queuedLabel = `${Math.floor(queuedSeconds / 60)}m ${String(
    Math.floor(queuedSeconds % 60)
  ).padStart(2, '0')}s`

  const handleLike = () => {
    toggleLike(current)
      .then(() => flash(isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'))
      .catch((err) => flash(err.message || 'Could not update'))
  }

  const handleGoToArtist = () => {
    setMenuOpen(false)
    close()
    navigate(artistHref(current))
  }

  return (
    <div className="sgn" role="dialog" aria-modal="true" aria-label="Now playing">
      {/* Decorative background motifs (red / charcoal line art). */}
      <svg
        aria-hidden="true"
        className="sgn-decor sgn-decor--waves"
        viewBox="0 0 120 120"
        fill="none"
      >
        <circle cx="24" cy="60" r="8" stroke="#E50914" strokeWidth="2.5" />
        <path d="M44 42C52 52 52 68 44 78" stroke="#2E2E2E" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M62 28C76 46 76 74 62 92" stroke="#2E2E2E" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M80 14C100 40 100 80 80 106"
          stroke="#E50914"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.6"
        />
      </svg>

      <svg
        aria-hidden="true"
        className="sgn-decor sgn-decor--mic"
        viewBox="0 0 100 120"
        fill="none"
      >
        <rect x="34" y="14" width="32" height="52" rx="16" stroke="#2E2E2E" strokeWidth="2.5" />
        <path
          d="M22 50C22 66 34 78 50 78C66 78 78 66 78 50"
          stroke="#E50914"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line x1="50" y1="78" x2="50" y2="100" stroke="#2E2E2E" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="32" y1="100" x2="68" y2="100" stroke="#2E2E2E" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      <svg
        aria-hidden="true"
        className="sgn-decor sgn-decor--eq"
        viewBox="0 0 160 100"
        fill="none"
      >
        <line x1="20" y1="84" x2="20" y2="54" stroke="#2E2E2E" strokeWidth="3" strokeLinecap="round" />
        <line x1="44" y1="84" x2="44" y2="30" stroke="#E50914" strokeWidth="3" strokeLinecap="round" />
        <line x1="68" y1="84" x2="68" y2="16" stroke="#2E2E2E" strokeWidth="3" strokeLinecap="round" />
        <line x1="92" y1="84" x2="92" y2="38" stroke="#E50914" strokeWidth="3" strokeLinecap="round" />
        <line x1="116" y1="84" x2="116" y2="58" stroke="#2E2E2E" strokeWidth="3" strokeLinecap="round" />
        <line x1="8" y1="90" x2="132" y2="82" stroke="#2E2E2E" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* Header */}
      <header className="sgn-header">
        <div className="sgn-brand">
          <div className="sgn-brand__mark" aria-hidden="true">S</div>
          <div>
            <p className="sgn-brand__name">SARGAM</p>
            <p className="sgn-brand__label">NOW PLAYING</p>
          </div>
        </div>

        <button
          type="button"
          className="sgn-minimize"
          onClick={close}
          aria-label="Minimize player"
        >
          <span className="material-symbols-outlined" aria-hidden="true">keyboard_arrow_down</span>
          <span>Minimize Player</span>
        </button>
      </header>

      {/* Stage */}
      <main className="sgn-main">
        <div className="sgn-grid">
          {/* LEFT — player card */}
          <section className="sgn-card sgn-card--player" aria-label="Active player and lyrics">
            <div className="sgn-top">
              <div className="sgn-meta">
                <h1 className="sgn-meta__title" title={current.title}>{current.title}</h1>
                <p className="sgn-meta__artist" title={current.artist}>
                  {current.artist || 'Unknown artist'}
                </p>
              </div>

              <div className="sgn-hero">
                <div className="sgn-art">
                  <Artwork
                    src={current.artwork}
                    mirrors={current.mirrors}
                    alt={current.title}
                    className="w-full h-full"
                    rounded="rounded-none"
                    icon="music_note"
                    size={1200}
                    priority
                  />
                </div>

                <LyricsCard
                  track={current}
                  currentTime={currentTime}
                  onSeek={seek}
                  liked={isLiked}
                  onLike={handleLike}
                />
              </div>
            </div>

            <SgnScrubber currentTime={currentTime} duration={duration} onSeek={seek} />

            <div className="sgn-transport">
              <button
                type="button"
                className={`sgn-tbtn ${shuffle ? 'is-active' : ''}`}
                onClick={toggleShuffle}
                aria-label="Shuffle"
                aria-pressed={shuffle}
              >
                <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
              </button>

              <button
                type="button"
                className="sgn-tbtn sgn-tbtn--skip"
                onClick={prev}
                aria-label="Previous track"
              >
                <span className="material-symbols-outlined" aria-hidden="true">skip_previous</span>
              </button>

              <button
                type="button"
                className={`sgn-play ${loadingTrack ? 'is-loading' : ''}`}
                onClick={toggle}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {loadingTrack ? (
                  <Spinner light size={26} />
                ) : (
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {isPlaying ? 'pause' : 'play_arrow'}
                  </span>
                )}
              </button>

              <VolumeControl />

              <button
                type="button"
                className="sgn-tbtn sgn-tbtn--skip"
                onClick={() => next(false)}
                aria-label="Next track"
              >
                <span className="material-symbols-outlined" aria-hidden="true">skip_next</span>
              </button>

              <button
                type="button"
                className={`sgn-tbtn ${repeat !== 'off' ? 'is-active' : ''}`}
                onClick={cycleRepeat}
                aria-label={`Repeat: ${repeat}`}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {repeat === 'one' ? 'repeat_one' : 'repeat'}
                </span>
              </button>
            </div>

            <div className="sgn-actions">
              <button type="button" className="sgn-action sgn-action--queue" onClick={toggleQueue}>
                <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
                <span>Queue</span>
              </button>

              <AddToPlaylist
                track={current}
                buttonClassName="sgn-action sgn-action--icon"
                panelAlign="center"
              />

              <button
                type="button"
                className="sgn-action sgn-action--icon"
                aria-label="Cast to device"
                title="Casting isn't available yet"
                aria-disabled="true"
                onClick={() => flash('Casting is coming soon')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">cast</span>
              </button>

              <div className="sgn-menu" ref={menuRef}>
                <button
                  type="button"
                  className="sgn-action sgn-action--icon"
                  aria-label="More options"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
                </button>

                {menuOpen && (
                  <div className="sgn-menu__panel" role="menu">
                    <button
                      type="button"
                      className="sgn-menu__item"
                      role="menuitem"
                      onClick={() => { handleLike(); setMenuOpen(false) }}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
                      {isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                    </button>
                    <button
                      type="button"
                      className="sgn-menu__item"
                      role="menuitem"
                      onClick={() => { toggleQueue(); setMenuOpen(false) }}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
                      Open queue
                    </button>
                    {current.artist && (
                      <>
                        <div className="sgn-menu__divider" />
                        <button
                          type="button"
                          className="sgn-menu__item"
                          role="menuitem"
                          onClick={handleGoToArtist}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">person</span>
                          Go to artist
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* RIGHT — next in queue */}
          <aside className="sgn-card sgn-card--queue" aria-label="Up next queue">
            <div className="sgn-queue__top">
              <div className="sgn-queue__head">
                <div>
                  <h2 className="sgn-queue__title">Next in Queue</h2>
                  <p className="sgn-queue__sub">
                    {current.album ? `Playing from ${current.album}` : 'Playing from your queue'}
                  </p>
                </div>
                <button
                  type="button"
                  className={`sgn-autoplay ${autoplay ? 'is-on' : ''}`}
                  onClick={() => setAutoplay(!autoplay)}
                  aria-pressed={autoplay}
                  title={autoplay ? 'Autoplay is on' : 'Autoplay is off'}
                >
                  <span className="sgn-autoplay__dot" aria-hidden="true" />
                  <span>Autoplay</span>
                </button>
              </div>

              <div className="sgn-queue__block">
                <span className="sgn-queue__label">Now Playing</span>
                <div className="sgn-queue__now">
                  <div className="sgn-queue__now-body">
                    <span className="sgn-queue__now-art">
                      <Artwork
                        src={current.artwork}
                        mirrors={current.mirrors}
                        alt=""
                        className="w-full h-full"
                        rounded="rounded-none"
                      />
                    </span>
                    <div className="sgn-queue__names">
                      <p className="sgn-queue__name" title={current.title}>{current.title}</p>
                      <p className="sgn-queue__artist" title={current.artist}>
                        {current.artist || 'Unknown artist'}
                      </p>
                    </div>
                  </div>
                  <div className="sgn-queue__now-right">
                    <span
                      className="material-symbols-outlined sgn-queue__eq"
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      equalizer
                    </span>
                    <span className="sgn-queue__time">{secondsToTime(duration || current.duration || 0)}</span>
                  </div>
                </div>
              </div>

              <div className="sgn-queue__block sgn-queue__block--list">
                <div className="sgn-queue__list-head">
                  <span className="sgn-queue__label">Up Next</span>
                  <button
                    type="button"
                    className="sgn-queue__clear"
                    onClick={clearQueue}
                    disabled={upNext.length === 0}
                  >
                    Clear queue
                  </button>
                </div>

                {upNext.length === 0 ? (
                  <p className="sgn-queue__empty">Nothing queued after this track.</p>
                ) : (
                  <div className="sgn-queue__list">
                    {upNext.map((track, i) => (
                      <div
                        key={`${track.id}-${i}`}
                        className="sgn-queue__row"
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
                        <span className="sgn-queue__body">
                          <span className="sgn-queue__index">{i + 1}</span>
                          <span className="sgn-queue__art">
                            <Artwork
                              src={track.artwork}
                              mirrors={track.mirrors}
                              alt=""
                              className="w-full h-full"
                              rounded="rounded-none"
                            />
                          </span>
                          <span className="sgn-queue__names">
                            <span className="sgn-queue__name" title={track.title}>{track.title}</span>
                            <span className="sgn-queue__artist" title={track.artist}>
                              {track.artist || 'Unknown artist'}
                            </span>
                          </span>
                        </span>
                        <span className="sgn-queue__row-right">
                          <span
                            className="material-symbols-outlined sgn-queue__play"
                            aria-hidden="true"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            play_arrow
                          </span>
                          <span className="sgn-queue__time">
                            {track.duration ? secondsToTime(track.duration) : '--:--'}
                          </span>
                          <button
                            type="button"
                            className="sgn-queue__remove"
                            aria-label={`Remove ${track.title} from queue`}
                            title="Remove from queue"
                            onClick={(e) => {
                              e.stopPropagation()
                              removeFromQueue(index + 1 + i)
                            }}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">close</span>
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="sgn-queue__footer">
              <span className="sgn-queue__count">
                {upNext.length} {upNext.length === 1 ? 'track' : 'tracks'} queued • {queuedLabel}
              </span>
              <AddToQueue
                buttonClassName="sgn-queue__add"
                showLabel
                label="Add songs"
                panelAlign="right"
              />
            </div>
          </aside>
        </div>
      </main>

      {toast && <div className="sgn-toast" role="status">{toast}</div>}
    </div>
  )
}

/**
 * Red lyrics card. Shows the first lyric line in the header (matching the
 * design), the remaining lines in the body, and follows the active synced line.
 */
function LyricsCard({ track, currentTime, onSeek, liked, onLike }) {
  const { status, lyrics } = useLyrics(track)
  const synced = lyrics?.syncedLyrics || []
  const active = activeLineIndex(synced, currentTime)
  const bodyRef = useRef(null)
  const activeRef = useRef(null)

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

  const plainLines = String(lyrics?.plainLyrics || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  let label = 'Lyrics'
  let content

  if (status === 'loading') {
    content = <p className="sgn-lyrics__hint">Loading lyrics…</p>
  } else if (status === 'error') {
    content = <p className="sgn-lyrics__hint">Couldn&rsquo;t load lyrics right now.</p>
  } else if (synced.length > 0) {
    // The first line heads the card, so the body starts from the second line.
    label = synced[0]?.text || 'Lyrics'
    content = synced.slice(1).map((line, j) => {
      const i = j + 1
      return (
        <button
          key={`${line.time}-${i}`}
          type="button"
          ref={i === active ? activeRef : null}
          className={`sgn-lyrics__line sgn-lyrics__line--seek ${i === active ? 'is-active' : ''}`}
          onClick={() => onSeek?.(line.time)}
          title={`Seek to ${secondsToTime(Math.floor(line.time))}`}
          dir="auto"
        >
          {line.text || '\u00A0'}
        </button>
      )
    })
  } else if (plainLines.length > 0) {
    label = plainLines[0]
    content = plainLines.slice(1).map((text, i) => (
      <p key={i} className="sgn-lyrics__line is-static" dir="auto">
        {text}
      </p>
    ))
  } else {
    content = <p className="sgn-lyrics__hint">No lyrics available for this track.</p>
  }

  return (
    <div className="sgn-lyrics">
      <div className="sgn-lyrics__head">
        <span className="sgn-lyrics__label" dir="auto">{label}</span>
      </div>

      <div className="sgn-lyrics__body" ref={bodyRef}>{content}</div>

      <div className="sgn-lyrics__foot">
        <button
          type="button"
          className={`sgn-lyrics__like ${liked ? 'is-liked' : ''}`}
          onClick={onLike}
          aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
          aria-pressed={liked}
        >
          <span
            className="material-symbols-outlined"
            aria-hidden="true"
            style={liked ? { fontVariationSettings: "'FILL' 1" } : undefined}
          >
            favorite
          </span>
        </button>
      </div>
    </div>
  )
}

/* Volume control — icon in the transport row, slider in a popover. */
function VolumeControl() {
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const lastNonZero = useRef(volume > 0 ? volume : 0.75)

  const shown = muted ? 0 : volume
  const icon = muted || volume === 0 ? 'volume_off' : volume < 0.5 ? 'volume_down' : 'volume_up'

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const handleMute = () => {
    if (muted || volume === 0) {
      setVolume(lastNonZero.current || 0.75)
    } else {
      lastNonZero.current = volume
      toggleMute()
    }
  }

  return (
    <div className="sgn-volume" ref={wrapRef}>
      <button
        type="button"
        className="sgn-tbtn"
        onClick={() => setOpen((v) => !v)}
        aria-label="Volume"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
      </button>

      {open && (
        <div className="sgn-volume__popover" role="group" aria-label="Volume">
          <button
            type="button"
            className="sgn-volume__mute"
            onClick={handleMute}
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
          >
            <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
          </button>
          <VolumeSlider value={shown} onChange={setVolume} />
        </div>
      )}
    </div>
  )
}

function VolumeSlider({ value, onChange }) {
  const railRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(0)

  const pct = Math.max(0, Math.min(1, dragging ? preview : value)) * 100

  const valueFromClientX = useCallback((clientX) => {
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  }, [])

  const start = (clientX) => {
    setDragging(true)
    setPreview(valueFromClientX(clientX))
  }
  const move = (clientX) => {
    if (!dragging) return
    setPreview(valueFromClientX(clientX))
  }
  const end = (clientX) => {
    if (!dragging) return
    const v = valueFromClientX(clientX)
    setDragging(false)
    onChange?.(v)
  }

  const onKeyDown = (e) => {
    const step = 0.05
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange?.(Math.min(1, value + step))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange?.(Math.max(0, value - step))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onChange?.(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      onChange?.(1)
    }
  }

  return (
    <div
      ref={railRef}
      className="sgn-volume__slider"
      role="slider"
      tabIndex={0}
      aria-label="Volume"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        start(e.clientX)
      }}
      onPointerMove={(e) => move(e.clientX)}
      onPointerUp={(e) => end(e.clientX)}
      onPointerCancel={(e) => end(e.clientX)}
    >
      <div className="sgn-volume__track">
        <div className="sgn-volume__fill" style={{ width: `${pct}%` }} />
        <span className="sgn-volume__thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  )
}

/* Seek scrubber styled like the design rail. */
function SgnScrubber({ currentTime, duration, onSeek }) {
  const railRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(0)

  const time = dragging ? preview : currentTime
  const pct = duration > 0 ? Math.max(0, Math.min(1, time / duration)) * 100 : 0

  const valueFromClientX = useCallback(
    (clientX) => {
      const rect = railRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0 || !duration) return 0
      const ratio = (clientX - rect.left) / rect.width
      return Math.max(0, Math.min(1, ratio)) * duration
    },
    [duration]
  )

  const start = (clientX) => {
    if (!duration) return
    setDragging(true)
    setPreview(valueFromClientX(clientX))
  }
  const move = (clientX) => {
    if (!dragging) return
    setPreview(valueFromClientX(clientX))
  }
  const end = (clientX) => {
    if (!dragging) return
    const seconds = valueFromClientX(clientX)
    setDragging(false)
    onSeek?.(seconds)
  }

  const onKeyDown = (e) => {
    if (!duration) return
    const step = 5
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      onSeek?.(Math.min(duration, currentTime + step))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      onSeek?.(Math.max(0, currentTime - step))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onSeek?.(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      onSeek?.(duration)
    }
  }

  return (
    <div className="sgn-progress">
      <div
        ref={railRef}
        className="sgn-progress__rail"
        role="slider"
        tabIndex={0}
        aria-label="Seek track position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration || 0)}
        aria-valuenow={Math.round(currentTime || 0)}
        aria-valuetext={`${secondsToTime(Math.floor(currentTime || 0))} of ${secondsToTime(Math.floor(duration || 0))}`}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          start(e.clientX)
        }}
        onPointerMove={(e) => move(e.clientX)}
        onPointerUp={(e) => end(e.clientX)}
        onPointerCancel={(e) => end(e.clientX)}
      >
        <div className="sgn-progress__fill" style={{ width: `${pct}%` }}>
          <span className="sgn-progress__knob" />
        </div>
      </div>
      <div className="sgn-progress__times">
        <span>{secondsToTime(Math.floor(time || 0))}</span>
        <span>{secondsToTime(Math.floor(duration || 0))}</span>
      </div>
    </div>
  )
}
