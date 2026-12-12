import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artistHref } from '../../lib/artist'
import { useLyrics, activeLineIndex } from '../../lib/useLyrics'
import Artwork from '../../components/ui/Artwork'
import Spinner from '../../components/ui/Spinner'
import Doodles from '../../components/decor/Doodles'
import { MobilePage } from '../../components/mobile/MobileUI'

/**
 * Mobile Now Playing.
 *
 * Drives the single shared player store — seek/play/next/shuffle/repeat all act
 * on the real playback. The page scrolls vertically on short viewports instead
 * of compressing the artwork, controls and lyrics into an unusable stack.
 */
export default function MobileNowPlaying() {
  const navigate = useNavigate()
  const closeNowPlaying = useUiStore((s) => s.closeNowPlaying)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)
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

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const isLiked = current ? likedSongs.some((t) => t.id === current.id) : false
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const [toast, setToast] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const toastTimer = useRef(null)

  const flash = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 1800)
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  if (!current) {
    return (
      <MobilePage className="sgm-np">
        <Doodles variant="nowplaying" kind="mobile" />
        <div className="sgm-np__content" style={{ position: 'relative', zIndex: 10 }}>
          <header className="sgm-np__header">
            <button type="button" className="sgm-iconbtn" onClick={closeNowPlaying} aria-label="Close player">
              <span className="material-symbols-outlined">keyboard_arrow_down</span>
            </button>
          </header>
          <div className="sgm-empty" style={{ marginTop: 40 }}>
            <div className="sgm-empty__icon"><span className="material-symbols-outlined">music_off</span></div>
            <h3 className="sgm-empty__title">Nothing playing</h3>
            <p className="sgm-empty__text">Pick a track to start listening.</p>
            <button type="button" className="sgm-cta" onClick={() => { closeNowPlaying(); navigate('/') }}>
              Browse music
            </button>
          </div>
        </div>
      </MobilePage>
    )
  }

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0
  const contextLabel = current.album ? 'Playing from album' : 'Playing from artist'
  const contextName = current.album || current.artist

  const handleLike = () => {
    toggleLike(current)
      .then(() => flash(isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'))
      .catch((err) => flash(err.message || 'Could not update'))
  }

  const handleShare = async () => {
    const text = `${current.title} — ${current.artist}`
    try {
      if (navigator.share) {
        await navigator.share({ title: current.title, text })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        flash('Copied track details')
      } else {
        flash(text)
      }
    } catch {
      /* user dismissed the share sheet */
    }
  }

  return (
    <div className="sgm sgm-np">
      <Doodles variant="nowplaying" kind="mobile" />

      <div className="sgm-np__content">
        <header className="sgm-np__header">
          <button type="button" className="sgm-iconbtn" onClick={closeNowPlaying} aria-label="Minimize player">
            <span className="material-symbols-outlined">keyboard_arrow_down</span>
          </button>

          <div className="sgm-np__context">
            <span className="sgm-np__context-label">{contextLabel}</span>
            <span className="sgm-np__context-name">{contextName}</span>
          </div>

          <button
            type="button"
            className="sgm-iconbtn"
            onClick={() => setMenuOpen(true)}
            aria-label="More options"
            aria-haspopup="dialog"
          >
            <span className="material-symbols-outlined">more_horiz</span>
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
              size={1200}
              priority
            />
          </button>

          <div className="sgm-np__meta">
            <div className="sgm-np__meta-text">
              <h1 className="sgm-np__title">{current.title}</h1>
              <p className="sgm-np__artist">
                {current.artist}
                {current.album ? ` · ${current.album}` : ''}
              </p>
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

            <button type="button" className="sgm-transport__btn sgm-transport__skip" onClick={prev} aria-label="Previous track">
              <span className="material-symbols-outlined">skip_previous</span>
            </button>

            <button
              type="button"
              className="sgm-play"
              onClick={toggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {loadingTrack ? (
                <Spinner light size={28} />
              ) : (
                <span className="material-symbols-outlined">
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              )}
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

          <Link to={artistHref(current)} className="sgm-np__artistcard" onClick={closeNowPlaying}>
            <span className="sgm-np__artistcard-label">Artist</span>
            <span className="sgm-np__artistcard-name">{current.artist || 'Unknown artist'}</span>
            <span className="material-symbols-outlined sgm-np__artistcard-arrow" aria-hidden="true">
              chevron_right
            </span>
          </Link>

          <MobileLyrics track={current} currentTime={currentTime} onSeek={seek} />

          <div className="sgm-np__utility">
            <button type="button" className="sgm-np__utility-btn" onClick={handleShare}>
              <span className="material-symbols-outlined">ios_share</span>
              <span>Share</span>
            </button>
            <button type="button" className="sgm-np__utility-btn" onClick={() => toggleQueue()}>
              <span className="material-symbols-outlined">queue_music</span>
              <span>Queue</span>
            </button>
          </div>
        </main>
      </div>

      {menuOpen && (
        <div
          className="sgm-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Track options"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <div className="sgm-sheet">
            <span className="sgm-sheet__grab" aria-hidden="true" />
            <p className="sgm-sheet__title">{current.title}</p>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); handleShare() }}
            >
              <span className="material-symbols-outlined">ios_share</span>
              Share track
            </button>
            {current.artist && (
              <button
                type="button"
                className="sgm-sheet__row"
                onClick={() => { setMenuOpen(false); closeNowPlaying(); navigate(artistHref(current)) }}
              >
                <span className="material-symbols-outlined">person</span>
                Go to artist
              </button>
            )}
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); openNowPlaying(); toggleQueue() }}
            >
              <span className="material-symbols-outlined">queue_music</span>
              Open queue
            </button>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); closeNowPlaying() }}
            >
              <span className="material-symbols-outlined">keyboard_arrow_down</span>
              Close player
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
            transform: 'translateX(-50%)',
            background: 'var(--sgm-high)',
            color: '#fff',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 13,
            zIndex: 90,
            maxWidth: 'calc(100% - 32px)',
            textAlign: 'center',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  )
}

/**
 * The lyrics card is always rendered inside a solid SARGAM-red surface — the
 * styling never changes when lyrics load, update or are unavailable.
 */
function MobileLyrics({ track, currentTime, onSeek }) {
  const { status, lyrics } = useLyrics(track)
  const synced = lyrics?.syncedLyrics || []
  const active = activeLineIndex(synced, currentTime)
  const bodyRef = useRef(null)
  const activeRef = useRef(null)

  // Keep the line being sung centred. Rect-based maths (not offsetTop) so the
  // card still follows when the page itself is scrolled.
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

  let lines = []
  if (lyrics) {
    lines = synced.length > 0
      ? synced
      : String(lyrics.plainLyrics || '')
          .split('\n')
          .map((text) => ({ text }))
  }

  let hint = ''
  if (status === 'loading') hint = 'Finding lyrics…'
  else if (status === 'error') hint = 'Couldn’t load lyrics right now.'
  else if (status === 'empty' || !lines.length) hint = 'No lyrics available for this track.'

  return (
    <section className="sgm-lyrics" aria-label="Lyrics">
      <div className="sgm-lyrics__head">
        <span className="sgm-lyrics__title">Lyrics</span>
        {synced.length > 0 && <span className="sgm-lyrics__live">Live</span>}
      </div>
      <div
        className={`sgm-lyrics__body ${synced.length > 0 ? 'is-synced' : 'is-static'}`}
        ref={bodyRef}
      >
        {hint ? (
          <p className="sgm-lyrics__hint">{hint}</p>
        ) : (
          lines.map((line, i) => {
            const isActive = synced.length > 0 && i === active
            if (synced.length > 0) {
              return (
                <button
                  key={`${line.time}-${i}`}
                  type="button"
                  ref={isActive ? activeRef : null}
                  className={`sgm-lyrics__line sgm-lyrics__line--seek ${isActive ? 'is-active' : ''}`}
                  onClick={() => onSeek?.(line.time)}
                  title={`Seek to ${secondsToTime(Math.floor(line.time))}`}
                >
                  {line.text || '\u00A0'}
                </button>
              )
            }
            return (
              <p key={i} className="sgm-lyrics__line">
                {line.text || '\u00A0'}
              </p>
            )
          })
        )}
      </div>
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
