import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artworkCandidates } from '../../lib/artwork'
import { useLyrics, activeLineIndex } from '../../lib/useLyrics'
import Artwork from '../ui/Artwork'
import './playerV2.css'

// SARGAM fallback artwork, used only when a track has no usable artwork.
const FALLBACK_ART = '/images/player-bg.jpg'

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

  const [showLyrics, setShowLyrics] = useState(false)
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
      setShowLyrics(false)
      setMenuOpen(false)
      setToast('')
    }
  }, [open])

  useEffect(() => {
    setShowLyrics(false)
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

  const artistLine = current.album ? `${current.artist} · ${current.album}` : current.artist

  const handleLike = () => {
    toggleLike(current)
      .then(() => flash(isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'))
      .catch((err) => flash(err.message || 'Could not update'))
  }

  const handleGoToArtist = () => {
    setMenuOpen(false)
    close()
    if (current.artistId) navigate(`/artist/${current.artistId}`)
  }

  const handleLyrics = () => {
    setShowLyrics((v) => !v)
  }

  return (
    <div className="sgp" role="dialog" aria-modal="true" aria-label="Now playing">
      {/* Background: synchronized to the current track's artwork */}
      <SyncedBackground artwork={current.artwork} mirrors={current.mirrors} trackId={current.id} />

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
        <div className="sgp-stage">
          {/* Album artwork */}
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

          {/* Title / artist + favorite */}
          <div className="sgp-meta">
            <div className="sgp-meta__text">
              <h1 className="sgp-meta__title" title={current.title}>{current.title}</h1>
              <p className="sgp-meta__artist" title={artistLine}>{artistLine}</p>
            </div>
            <button
              type="button"
              className={`sgp-iconbtn sgp-iconbtn--favorite ${isLiked ? 'is-active is-filled' : ''}`}
              onClick={handleLike}
              aria-label={isLiked ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={isLiked}
            >
              <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
            </button>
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
              <span className="material-symbols-outlined" aria-hidden="true">
                {loadingTrack ? 'progress_activity' : isPlaying ? 'pause' : 'play_arrow'}
              </span>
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

          {/* Lyrics sheet — real lyrics, synced line follows playback. */}
          {showLyrics && (
            <div className="sgp-sheet">
              <div style={{ minWidth: 0, flex: 1 }}>
                <span className="sgp-sheet__label">Lyrics</span>
                <LyricsSheet track={current} currentTime={currentTime} />
              </div>
              <button
                type="button"
                className="sgp-sheet__close"
                onClick={handleLyrics}
                aria-label="Hide lyrics"
              >
                <span className="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            </div>
          )}

          <div className="sgp-divider" />

          {/* Bottom row */}
          <div className="sgp-actions">
            <button
              type="button"
              className="sgp-action"
              onClick={handleLyrics}
              aria-pressed={showLyrics}
            >
              <span className="material-symbols-outlined" aria-hidden="true">lyrics</span>
              <span>Lyrics</span>
            </button>

            <button
              type="button"
              className="sgp-action"
              onClick={toggleQueue}
            >
              <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
              <span>Queue</span>
            </button>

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
                  {current.artistId && (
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
      </main>

      {toast && <div className="sgp-toast" role="status">{toast}</div>}
    </div>
  )
}

/**
 * Lyrics for the full-screen player.
 *
 * Scrolls inside its own sheet so a long sheet never pushes the transport
 * controls off-screen. States plainly when the provider has no lyrics.
 */
function LyricsSheet({ track, currentTime }) {
  const { status, lyrics } = useLyrics(track)
  const synced = lyrics?.syncedLyrics || []
  const active = activeLineIndex(synced, currentTime)

  if (status === 'loading') {
    return <span className="sgp-sheet__body">Loading lyrics…</span>
  }
  if (status === 'error') {
    return <span className="sgp-sheet__body">Couldn&rsquo;t load lyrics right now.</span>
  }
  if (status === 'empty' || !lyrics) {
    return <span className="sgp-sheet__body">No lyrics available for this track.</span>
  }

  const lines =
    synced.length > 0
      ? synced
      : String(lyrics.plainLyrics || '')
          .split('\n')
          .map((text) => ({ text, time: null }))

  return (
    <div className="sgp-sheet__lyrics">
      {lines.map((line, i) => (
        <p
          key={i}
          className={`sgp-sheet__line ${i === active && synced.length > 0 ? 'is-active' : ''}`}
        >
          {line.text || '\u00A0'}
        </p>
      ))}
    </div>
  )
}

/**
 * Full-screen artwork background that follows the current track.
 *
 * - Uses the track's own artwork (same URL family as the album art).
 * - Two stacked layers crossfade (700ms) when the artwork changes.
 * - Tries mirrors if the primary artwork fails; falls back to SARGAM art.
 * - Never blurs; scrim + vignette keep text legible.
 */
function SyncedBackground({ artwork, mirrors, trackId }) {
  // Best-quality-first candidate chain (maxres → sd → hq, then mirrors).
  const mirrorsKey = (mirrors || []).join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sources = useMemo(() => {
    const chain = artworkCandidates(artwork, mirrors)
    return chain.length ? chain : [FALLBACK_ART]
  }, [artwork, mirrorsKey])
  const primary = sources[0] || FALLBACK_ART

  const [activeSrc, setActiveSrc] = useState(primary)
  // Keep at most two layers: the outgoing (fading out) and the new (fading in).
  // The last layer is always the active one.
  const [layers, setLayers] = useState([{ src: primary, key: 0 }])
  const srcIndexRef = useRef(0)

  // When the track or its artwork changes, reset retry and switch source.
  useEffect(() => {
    srcIndexRef.current = 0
    setActiveSrc(primary)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, primary])

  // Append the new source as a fresh layer so it crossfades over the previous.
  useEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1]?.src === activeSrc) return prev
      const nextKey = (prev[prev.length - 1]?.key ?? 0) + 1
      return [...prev, { src: activeSrc, key: nextKey }].slice(-2)
    })
  }, [activeSrc])

  // Preload the chosen image; step down the quality ladder on 404, then fallback.
  useEffect(() => {
    if (!activeSrc || activeSrc === FALLBACK_ART) return
    let cancelled = false
    const img = new Image()
    img.onerror = () => {
      if (cancelled) return
      const nextIdx = srcIndexRef.current + 1
      if (nextIdx < sources.length) {
        srcIndexRef.current = nextIdx
        setActiveSrc(sources[nextIdx])
      } else if (activeSrc !== FALLBACK_ART) {
        setActiveSrc(FALLBACK_ART)
      }
    }
    img.src = activeSrc
    return () => {
      cancelled = true
    }
  }, [activeSrc, sources])

  return (
    <div className="sgp-bg" aria-hidden="true">
      {layers.map((layer, i) => (
        <img
          key={layer.key}
          src={layer.src}
          alt=""
          draggable="false"
          decoding="async"
          fetchpriority={i === layers.length - 1 ? 'high' : 'low'}
          className={`sgp-bg__slide ${i === layers.length - 1 ? 'is-active' : ''}`}
        />
      ))}
      <div className="sgp-bg__scrim" />
      <div className="sgp-bg__vignette" />
    </div>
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
