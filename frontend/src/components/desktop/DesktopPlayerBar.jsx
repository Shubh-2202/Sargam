import { Link } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import { artistHref } from '../../lib/artist'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import AddToPlaylist from '../player/AddToPlaylist'
import PlayerStickers from '../player/PlayerStickers'
import ProgressBar from '../player/ProgressBar'
import './desktop.css'

/**
 * Full-width persistent player bar.
 *
 * Uses the single global player store and the shared ProgressBar — no extra
 * audio element and no duplicated playback state.
 */
export default function DesktopPlayerBar() {
  const current = usePlayerStore((s) => s.current)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const loadingTrack = usePlayerStore((s) => s.loadingTrack)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const toggle = usePlayerStore((s) => s.toggle)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const seek = usePlayerStore((s) => s.seek)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)

  // Subscribe to likedSongs so the heart re-renders on like changes.
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const toggleQueue = useUiStore((s) => s.toggleQueue)
  const queueOpen = useUiStore((s) => s.queueOpen)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)

  const isLiked = current ? likedSongs.some((t) => t.id === current.id) : false
  const shownVolume = muted ? 0 : Math.round(volume * 100)

  return (
    <footer className="sgd-player" aria-label="Music player">
      <PlayerStickers />
      {/* LEFT — track */}
      <div className="sgd-player__left">
        {current ? (
          <>
            <button
              type="button"
              className="sgd-player__art"
              onClick={openNowPlaying}
              aria-label="Open full player"
            >
              <Artwork
                src={current.artwork}
                mirrors={current.mirrors}
                alt=""
                className="w-full h-full"
                rounded="rounded-none"
              />
            </button>
            <div className="sgd-player__meta">
              <Link to="/" className="sgd-player__title">{current.title}</Link>
              <Link
                to={artistHref(current)}
                className="sgd-player__artist"
              >
                {current.artist || 'Unknown artist'}
              </Link>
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
          </>
        ) : (
          <div className="sgd-player__empty">
            <span className="material-symbols-outlined" aria-hidden="true">music_note</span>
            <span>Nothing playing — pick a track to start</span>
          </div>
        )}
      </div>

      {/* CENTRE — transport + progress */}
      <div className="sgd-player__center">
        <div className="sgd-player__controls">
          <button
            type="button"
            className={`sgd-player__btn ${shuffle ? 'is-active' : ''}`}
            onClick={toggleShuffle}
            aria-label="Shuffle"
            aria-pressed={shuffle}
            disabled={!current}
          >
            <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
          </button>
          <button
            type="button"
            className="sgd-player__btn"
            onClick={prev}
            aria-label="Previous track"
            disabled={!current}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              skip_previous
            </span>
          </button>
          <button
            type="button"
            className="sgd-player__btn sgd-player__btn--play"
            onClick={toggle}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={!current}
          >
            {loadingTrack ? (
              <Spinner size={22} />
            ) : (
              <span className="material-symbols-outlined" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            )}
          </button>
          <button
            type="button"
            className="sgd-player__btn"
            onClick={() => next(false)}
            aria-label="Next track"
            disabled={!current}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              skip_next
            </span>
          </button>
          <button
            type="button"
            className={`sgd-player__btn ${repeat !== 'off' ? 'is-active' : ''}`}
            onClick={cycleRepeat}
            aria-label={`Repeat: ${repeat}`}
            disabled={!current}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {repeat === 'one' ? 'repeat_one' : 'repeat'}
            </span>
          </button>
        </div>

        <div className="sgd-player__progress">
          <span className="sgd-player__time">{secondsToTime(Math.floor(currentTime || 0))}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <ProgressBar
              currentTime={currentTime}
              duration={duration}
              onSeek={seek}
              className="w-full"
            />
          </div>
          <span className="sgd-player__time">{secondsToTime(Math.floor(duration || 0))}</span>
        </div>
      </div>

      {/* RIGHT — utilities */}
      <div className="sgd-player__right">
        <AddToPlaylist track={current} buttonClassName="sgd-player__btn" panelAlign="right" />

        <button
          type="button"
          className={`sgd-player__btn ${queueOpen ? 'is-active' : ''}`}
          onClick={toggleQueue}
          aria-label="Queue"
          aria-pressed={queueOpen}
          title="Queue"
        >
          <span className="material-symbols-outlined" aria-hidden="true">queue_music</span>
        </button>

        <div className="sgd-player__volume">
          <button
            type="button"
            className="sgd-player__btn"
            onClick={toggleMute}
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
            title="Mute"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {muted || volume === 0 ? 'volume_off' : volume < 0.5 ? 'volume_down' : 'volume_up'}
            </span>
          </button>
          <input
            type="range"
            className="sgd-volume"
            min="0"
            max="100"
            value={shownVolume}
            style={{ '--fill': `${shownVolume}%` }}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            aria-label="Playback volume"
          />
        </div>

        <button
          type="button"
          className="sgd-player__btn"
          onClick={openNowPlaying}
          aria-label="Fullscreen player"
          title="Fullscreen player"
        >
          <span className="material-symbols-outlined" aria-hidden="true">open_in_full</span>
        </button>
      </div>
    </footer>
  )
}
