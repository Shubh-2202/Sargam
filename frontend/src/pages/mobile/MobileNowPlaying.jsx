import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { useLyrics, activeLineIndex } from '../../lib/useLyrics'
import Artwork from '../../components/ui/Artwork'
import { MobilePage } from '../../components/mobile/MobileUI'

/**
 * Stitch mobile Now Playing.
 *
 * Drives the single shared player store — it never creates an audio instance,
 * so seek/play/next/shuffle/repeat all act on the real playback.
 */
export default function MobileNowPlaying() {
  const navigate = useNavigate()
  const closeNowPlaying = useUiStore((s) => s.closeNowPlaying)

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
  const toggleQueue = useUiStore((s) => s.toggleQueue)

  const [toast, setToast] = useState('')
  const [showLyrics, setShowLyrics] = useState(false)
  const toastTimer = useRef(null)

  const flash = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 1800)
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const close = () => {
    closeNowPlaying()
  }

  if (!current) {
    return (
      <MobilePage>
        <header className="sgm-header sgm-header--plain">
          <button type="button" className="sgm-iconbtn" onClick={close} aria-label="Go back">
            <span className="material-symbols-outlined">keyboard_arrow_down</span>
          </button>
        </header>
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">music_off</span></div>
          <h3 className="sgm-empty__title">Nothing playing</h3>
          <p className="sgm-empty__text">Pick a track to start listening.</p>
          <button type="button" className="sgm-cta" onClick={() => navigate('/')}>Browse music</button>
        </div>
      </MobilePage>
    )
  }

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0

  const handleLike = () => {
    toggleLike(current)
      .then(() => flash(isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'))
      .catch((err) => flash(err.message || 'Could not update'))
  }

  return (
    <div className="sgm sgm-np">
      <div className="sgm-np__bg" aria-hidden="true">
        <Artwork src={current.artwork} mirrors={current.mirrors} alt="" className="w-full h-full" rounded="rounded-none" />
        <div className="sgm-np__scrim" />
      </div>

      <div className="sgm-np__content">
        <header className="sgm-np__header">
          <button type="button" className="sgm-iconbtn" onClick={close} aria-label="Minimize player">
            <span className="material-symbols-outlined">keyboard_arrow_down</span>
          </button>

          <div className="sgm-np__context">
            <span className="sgm-np__context-label">Now playing</span>
            <span className="sgm-np__context-name">
              {current.album ? current.album : current.artist}
            </span>
          </div>

          <button
            type="button"
            className="sgm-iconbtn"
            onClick={handleLike}
            aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            aria-pressed={isLiked}
            style={isLiked ? { color: 'var(--sgm-primary)' } : undefined}
          >
            <span className="material-symbols-outlined">favorite</span>
          </button>
        </header>

        <main className="sgm-np__main">
          <button
            type="button"
            className="sgm-np__art"
            onClick={toggle}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <Artwork
              src={current.artwork}
              mirrors={current.mirrors}
              alt={current.title}
              className="w-full h-full"
              rounded="rounded-none"
            />
          </button>

          <div className="sgm-np__meta">
            <div className="sgm-np__meta-text">
              <h1 className="sgm-np__title">{current.title}</h1>
              <p className="sgm-np__artist">{current.artist}</p>
            </div>
            <button
              type="button"
              className={`sgm-np__like ${isLiked ? 'is-active' : ''}`}
              onClick={handleLike}
              aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
              aria-pressed={isLiked}
            >
              <span className="material-symbols-outlined">favorite</span>
            </button>
          </div>

          <MobileScrubber currentTime={currentTime} duration={duration} onSeek={seek} fallbackPct={pct} />

          <div className="sgm-transport">
            <button
              type="button"
              className={`sgm-transport__btn ${shuffle ? 'is-active' : ''}`}
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
            >
              <span className="material-symbols-outlined">shuffle</span>
            </button>

            <button
              type="button"
              className="sgm-transport__btn sgm-transport__skip"
              onClick={prev}
              aria-label="Previous track"
            >
              <span className="material-symbols-outlined">skip_previous</span>
            </button>

            <button
              type="button"
              className="sgm-play"
              onClick={toggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              <span className="material-symbols-outlined">
                {loadingTrack ? 'hourglass_top' : isPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>

            <button
              type="button"
              className="sgm-transport__btn sgm-transport__skip"
              onClick={() => next(false)}
              aria-label="Next track"
            >
              <span className="material-symbols-outlined">skip_next</span>
            </button>

            <button
              type="button"
              className={`sgm-transport__btn ${repeat !== 'off' ? 'is-active' : ''}`}
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
            >
              <span className="material-symbols-outlined">
                {repeat === 'one' ? 'repeat_one' : 'repeat'}
              </span>
            </button>
          </div>

          {/* Mobile has no volume controls (per spec). Lyrics and the queue
              button keep the row balanced rather than leaving a gap. */}
          <div className="sgm-np__volume">
            <button
              type="button"
              className="sgm-iconbtn"
              onClick={() => setShowLyrics((v) => !v)}
              aria-label={showLyrics ? 'Hide lyrics' : 'Show lyrics'}
              aria-pressed={showLyrics}
              style={showLyrics ? { color: 'var(--sgm-primary)' } : undefined}
            >
              <span className="material-symbols-outlined">lyrics</span>
            </button>
            <button
              type="button"
              className="sgm-iconbtn"
              onClick={toggleQueue}
              aria-label="Open up next queue"
            >
              <span className="material-symbols-outlined">queue_music</span>
            </button>
          </div>

          {showLyrics && <MobileLyrics track={current} currentTime={currentTime} />}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(32px + env(safe-area-inset-bottom, 0px))',
            transform: 'translateX(-50%)',
            background: 'var(--sgm-high)',
            color: '#fff',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 13,
            zIndex: 60,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  )
}

/**
 * Lyrics sheet for the mobile player. Scrolls on its own so a long sheet never
 * pushes the transport controls out of view.
 */
function MobileLyrics({ track, currentTime }) {
  const { status, lyrics } = useLyrics(track)
  const synced = lyrics?.syncedLyrics || []
  const active = activeLineIndex(synced, currentTime)

  let body
  if (status === 'loading') {
    body = <p className="sgm-lyrics__hint">Loading lyrics…</p>
  } else if (status === 'error') {
    body = <p className="sgm-lyrics__hint">Couldn&rsquo;t load lyrics right now.</p>
  } else if (status === 'empty' || !lyrics) {
    body = <p className="sgm-lyrics__hint">No lyrics available for this track.</p>
  } else {
    const lines =
      synced.length > 0
        ? synced
        : String(lyrics.plainLyrics || '')
            .split('\n')
            .map((text) => ({ text }))

    body = lines.map((line, i) => (
      <p
        key={i}
        className={`sgm-lyrics__line ${i === active && synced.length > 0 ? 'is-active' : ''}`}
      >
        {line.text || '\u00A0'}
      </p>
    ))
  }

  return (
    <section className="sgm-lyrics" aria-label="Lyrics">
      {body}
    </section>
  )
}

/** Drag/keyboard seekable progress rail bound to the real playback position. */
function MobileScrubber({ currentTime, duration, onSeek, fallbackPct }) {
  const railRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(0)

  const time = dragging ? preview : currentTime
  const pct = dragging
    ? duration > 0
      ? Math.max(0, Math.min(100, (preview / duration) * 100))
      : fallbackPct
    : fallbackPct

  const secondsFromX = useCallback(
    (clientX) => {
      const rect = railRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0 || !duration) return 0
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      return ratio * duration
    },
    [duration]
  )

  return (
    <div className="sgm-progress">
      <div
        ref={railRef}
        className="sgm-progress__rail"
        role="slider"
        tabIndex={0}
        aria-label="Seek track position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration || 0)}
        aria-valuenow={Math.round(currentTime || 0)}
        aria-valuetext={`${secondsToTime(Math.floor(currentTime || 0))} of ${secondsToTime(Math.floor(duration || 0))}`}
        onPointerDown={(e) => {
          if (!duration) return
          e.currentTarget.setPointerCapture?.(e.pointerId)
          setDragging(true)
          setPreview(secondsFromX(e.clientX))
        }}
        onPointerMove={(e) => {
          if (!dragging) return
          setPreview(secondsFromX(e.clientX))
        }}
        onPointerUp={(e) => {
          if (!dragging) return
          const seconds = secondsFromX(e.clientX)
          setDragging(false)
          onSeek?.(seconds)
        }}
        onPointerCancel={() => setDragging(false)}
        onKeyDown={(e) => {
          if (!duration) return
          const step = 5
          if (e.key === 'ArrowRight') {
            e.preventDefault()
            onSeek?.(Math.min(duration, currentTime + step))
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            onSeek?.(Math.max(0, currentTime - step))
          }
        }}
      >
        <div className="sgm-progress__fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="sgm-progress__times">
        <span>{secondsToTime(Math.floor(time || 0))}</span>
        <span>{secondsToTime(Math.floor(duration || 0))}</span>
      </div>
    </div>
  )
}
