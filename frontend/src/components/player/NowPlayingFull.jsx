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
import Doodles from '../decor/Doodles'
import './playerV2.css'

function providerLabel(provider) {
  if (provider === 'youtube') return 'YouTube'
  if (provider === 'audius') return 'Audius'
  return provider || 'SARGAM'
}

function providerIcon(provider) {
  if (provider === 'youtube') return 'smart_display'
  if (provider === 'audius') return 'graphic_eq'
  return 'music_note'
}

export default function NowPlayingFull() {
  const navigate = useNavigate()
  const open = useUiStore((s) => s.nowPlayingOpen)
  const close = useUiStore((s) => s.closeNowPlaying)
  const toggleQueue = useUiStore((s) => s.toggleQueue)

  const current = usePlayerStore((s) => s.current)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const loadingTrack = usePlayerStore((s) => s.loadingTrack)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const toggle = usePlayerStore((s) => s.toggle)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const seek = usePlayerStore((s) => s.seek)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)

  const isLiked = useLibraryStore((s) => (current ? s.isLiked(current.id) : false))
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState('')
  const menuRef = useRef(null)

  const flash = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(flash._t)
    flash._t = window.setTimeout(() => setToast(''), 1800)
  }, [])

  // Reset transient panels when the overlay opens/closes or track changes.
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

  // Lock body scroll while the full-screen player is up.
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  if (!open || !current) return null

  const artistLine = current.album
    ? `${current.artist || 'Unknown artist'} · ${current.album}`
    : current.artist || 'Unknown artist'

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
    <div className="sgp" role="dialog" aria-modal="true" aria-label="Now playing">
      {/* Same desktop doodle background as the rest of the app. */}
      <Doodles variant="nowplaying" kind="desktop" />

      {/* Header */}
      <header className="sgp-header">
        <div className="sgp-brand">
          <div className="sgp-brand__mark" aria-hidden="true">S</div>
          <div className="sgp-brand__text">
            <span className="sgp-brand__name">SARGAM</span>
            <span className="sgp-brand__label">Now Playing</span>
          </div>
        </div>

        <button
          type="button"
          className="sgp-minimize"
          onClick={close}
          aria-label="Minimize player"
        >
          <span className="material-symbols-outlined sgp-minimize__icon" aria-hidden="true">
            keyboard_arrow_down
          </span>
          <span className="sgp-minimize__text sgp-minimize__text--long">Minimize Player</span>
          <span className="sgp-minimize__text sgp-minimize__text--short">Minimize</span>
        </button>
      </header>

      {/* Stage */}
      <main className="sgp-main">
        <div className="sgp-layout sgp-layout--compact">
          <div className="sgp-compact">
          {/* Album artwork + track identity */}
          <div className="sgp-identity">
            <button
              type="button"
              className="sgp-art"
              onClick={toggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              style={{ border: 0, padding: 0, background: 'transparent' }}
            >
              <Artwork
                src={current.artwork}
                mirrors={current.mirrors}
                alt={current.title}
                className="sgp-art__img"
                rounded="rounded-none"
                icon="music_note"
              />
              <span className="sgp-art__badge">
                <span className="material-symbols-outlined" aria-hidden="true">
                  {providerIcon(current.provider)}
                </span>
                {providerLabel(current.provider)}
              </span>
            </button>

            {/* Title / artist + compact lyrics preview */}
            <div className="sgp-compact__right">
              <div className="sgp-meta">
                <div className="sgp-meta__text">
                  <h1 className="sgp-meta__title" title={current.title}>{current.title}</h1>
                  <p className="sgp-meta__artist" title={artistLine}>{artistLine}</p>
                </div>
              </div>

              <div className="sgp-lyrics-mini">
                <FullLyrics track={current} currentTime={currentTime} onSeek={seek} compact />
                <button
                  type="button"
                  className={`sgp-lyrics-like ${isLiked ? 'is-active is-filled' : ''}`}
                  onClick={handleLike}
                  aria-label={isLiked ? 'Remove from favorites' : 'Add to favorites'}
                  aria-pressed={isLiked}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
                </button>
              </div>
            </div>
          </div>

          {/* Scrubber */}
          <V2Scrubber currentTime={currentTime} duration={duration} onSeek={seek} />

          {/* Transport */}
          <div className="sgp-transport">
            <button
              type="button"
              className={`sgp-iconbtn sgp-transport__btn ${shuffle ? 'is-active' : ''}`}
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
            >
              <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
            </button>

            <button
              type="button"
              className="sgp-iconbtn sgp-transport__btn sgp-transport__btn--skip"
              onClick={prev}
              aria-label="Previous track"
            >
              <span className="material-symbols-outlined" aria-hidden="true">skip_previous</span>
            </button>

            <button
              type="button"
              className={`sgp-play ${loadingTrack ? 'is-loading' : ''}`}
              onClick={toggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {loadingTrack ? (
                <Spinner light size={30} />
              ) : (
                <span className="material-symbols-outlined" aria-hidden="true">
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              )}
            </button>

            <VolumeControl variant="transport" />

            <button
              type="button"
              className="sgp-iconbtn sgp-transport__btn sgp-transport__btn--skip"
              onClick={() => next(false)}
              aria-label="Next track"
            >
              <span className="material-symbols-outlined" aria-hidden="true">skip_next</span>
            </button>

            <button
              type="button"
              className={`sgp-iconbtn sgp-transport__btn ${repeat !== 'off' ? 'is-active' : ''}`}
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {repeat === 'one' ? 'repeat_one' : 'repeat'}
              </span>
            </button>
          </div>

          <div className="sgp-divider" />

          {/* Bottom row */}
          <div className="sgp-actions">
            <button
              type="button"
              className="sgp-action"
              onClick={toggleQueue}
            >
              <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
              <span>Queue</span>
            </button>

            <AddToPlaylist
              track={current}
              buttonClassName="sgp-action sgp-action--icon"
              panelAlign="center"
            />

            <button
              type="button"
              className="sgp-action sgp-action--icon"
              aria-label="Connect to device"
              title="Casting isn't available yet"
              aria-disabled="true"
              onClick={() => flash('Casting is coming soon')}
            >
              <span className="material-symbols-outlined" aria-hidden="true">cast</span>
            </button>

            <div className="sgp-menu" ref={menuRef}>
              <button
                type="button"
                className="sgp-action sgp-action--icon"
                aria-label="More options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
              </button>

              {menuOpen && (
                <div className="sgp-menu__panel" role="menu">
                  <button type="button" className="sgp-menu__item" role="menuitem" onClick={() => { handleLike(); setMenuOpen(false) }}>
                    <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
                    {isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                  </button>
                  <button type="button" className="sgp-menu__item" role="menuitem" onClick={() => { toggleQueue(); setMenuOpen(false) }}>
                    <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
                    Open queue
                  </button>
                  {current.artist && (
                    <>
                      <div className="sgp-menu__divider" />
                      <button type="button" className="sgp-menu__item" role="menuitem" onClick={handleGoToArtist}>
                        <span className="material-symbols-outlined" aria-hidden="true">person</span>
                        Go to artist
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      </main>

      {toast && <div className="sgp-toast" role="status">{toast}</div>}
    </div>
  )
}

/**
 * Large lyrics panel for the desktop full-screen player.
 *
 * Auto-scrolls the active line, seeks when a line is clicked, and falls back to
 * plain lyrics when the provider has no timings.
 */
function FullLyrics({ track, currentTime, onSeek, compact = false }) {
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

  let content
  if (status === 'loading') {
    content = <p className="sgp-lyrics-hint">Loading lyrics…</p>
  } else if (status === 'error') {
    content = <p className="sgp-lyrics-hint">Couldn&rsquo;t load lyrics right now.</p>
  } else if (status === 'empty' || !lyrics) {
    content = <p className="sgp-lyrics-hint">No lyrics available for this track.</p>
  } else if (synced.length > 0) {
    content = synced.map((line, i) => (
      <button
        key={`${line.time}-${i}`}
        type="button"
        ref={i === active ? activeRef : null}
        className={`sgp-lyrics-line sgp-lyrics-line--seek ${i === active ? 'is-active' : ''}`}
        onClick={() => onSeek?.(line.time)}
        title={`Seek to ${secondsToTime(Math.floor(line.time))}`}
        dir="auto"
      >
        {line.text || '\u00A0'}
      </button>
    ))
  } else {
    content = String(lyrics.plainLyrics || '')
      .split('\n')
      .map((text, i) => (
        <p key={i} className="sgp-lyrics-line is-static" dir="auto">
          {text || '\u00A0'}
        </p>
      ))
  }

  return (
    <section className={`sgp-lyrics-card ${compact ? 'is-compact' : ''}`} aria-label="Lyrics">
      <div className="sgp-lyrics-head">
        <span className="sgp-lyrics-title">Lyrics</span>
        {synced.length > 0 && <span className="sgp-lyrics-live">Live</span>}
      </div>
      <div
        className={`sgp-lyrics-body ${synced.length > 0 ? 'is-synced' : 'is-static'}`}
        ref={bodyRef}
      >
        {content}
      </div>
    </section>
  )
}

/* Volume control for the V2 player — sits beside Play/Pause, reveals a slider. */
function VolumeControl() {
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const lastNonZero = useRef(volume > 0 ? volume : 0.75)

  // Effective volume shown on the slider (0 while muted).
  const shown = muted ? 0 : volume
  const icon =
    muted || volume === 0 ? 'volume_off' : volume < 0.5 ? 'volume_down' : 'volume_up'

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const handleIconClick = () => setOpen((v) => !v)

  const handleMute = () => {
    if (muted || volume === 0) {
      setVolume(lastNonZero.current || 0.75)
    } else {
      lastNonZero.current = volume
      toggleMute()
    }
  }

  return (
    <div className="sgp-volume-wrap" ref={wrapRef}>
      <button
        type="button"
        className="sgp-iconbtn sgp-volume__btn"
        onClick={handleIconClick}
        aria-label="Volume"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
      </button>

      {open && (
        <div className="sgp-volume__popover" role="group" aria-label="Volume">
          <button
            type="button"
            className="sgp-iconbtn sgp-volume__mute"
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

/* Draggable/keyboard-accessible volume rail shared by desktop + mobile. */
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
      className="sgp-volume__slider"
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
      <div className="sgp-volume__track">
        <div className="sgp-volume__fill" style={{ width: `${pct}%` }} />
        <span className="sgp-volume__thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  )
}

/* Drag/keyboard seek scrubber tailored to the V2 rail. */
function V2Scrubber({ currentTime, duration, onSeek }) {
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
    <div className="sgp-progress">
      <div
        ref={railRef}
        className="sgp-progress__rail"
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
        <div className="sgp-progress__fill" style={{ width: `${pct}%` }}>
          <span className="sgp-progress__knob" style={{ left: '100%' }} />
        </div>
      </div>
      <div className="sgp-progress__times">
        <span>{secondsToTime(Math.floor(time || 0))}</span>
        <span>{secondsToTime(Math.floor(duration || 0))}</span>
      </div>
    </div>
  )
}
