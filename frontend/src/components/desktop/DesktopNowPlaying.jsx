import { useNavigate } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import Artwork from '../ui/Artwork'
import './desktop.css'

/**
 * Right Now Playing panel — fixed, never scrolls with the centre column.
 *
 * Reflects the real current track from the global player store. Empty state
 * when nothing is playing. The queue preview lists real upcoming tracks.
 */
export default function DesktopNowPlaying() {
  const navigate = useNavigate()
  const current = usePlayerStore((s) => s.current)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const playQueue = usePlayerStore((s) => s.playQueue)

  // Subscribe to the array so the heart updates when a like is toggled.
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const collapsed = useUiStore((s) => s.rightPanelCollapsed)
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel)

  const isLiked = current ? likedSongs.some((t) => t.id === current.id) : false
  const upNext = index >= 0 ? queue.slice(index + 1, index + 5) : []

  if (collapsed) {
    return (
      <aside className="sgd__panel sgd__right is-collapsed" aria-label="Now playing">
        <div className="sgd-right__inner">
          <button
            type="button"
            className="sgd-iconbtn"
            onClick={toggleRightPanel}
            aria-label="Expand now playing panel"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
        </div>
      </aside>
    )
  }

  return (
    <aside className="sgd__panel sgd__right" aria-label="Now playing">
      <div className="sgd-right__inner">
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
              onClick={() => useUiStore.getState().openNowPlaying()}
              aria-label="Open full player"
            >
              <Artwork
                src={current.artwork}
                mirrors={current.mirrors}
                alt={current.title}
                className="w-full h-full"
                rounded="rounded-none"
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

            {current.album && (
              <div className="sgd-np__card">
                <p className="sgd-np__label">Album</p>
                <p className="sgd-np__value">{current.album}</p>
              </div>
            )}

            <div className="sgd-np__card">
              <p className="sgd-np__label">Artist</p>
              <p className="sgd-np__value">{current.artist}</p>
            </div>

            <div style={{ flexShrink: 0 }}>
              <p className="sgd-np__label" style={{ marginBottom: 8 }}>Next in queue</p>
            </div>

            <div className="sgd-np__queue">
              {upNext.length === 0 ? (
                <p className="sgd-lib__empty" style={{ padding: 0 }}>Nothing queued after this track.</p>
              ) : (
                upNext.map((track, i) => (
                  <button
                    key={`${track.id}-${i}`}
                    type="button"
                    className="sgd-np__queue-row"
                    onClick={() => playQueue(queue, index + 1 + i)}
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
                      <p className="sgd-np__queue-sub">{track.artist}</p>
                    </span>
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              className="sgd-btn sgd-btn--secondary"
              style={{ flexShrink: 0 }}
              onClick={() => navigate('/explore')}
            >
              <span className="material-symbols-outlined">explore</span>
              Explore more
            </button>
          </>
        )}
      </div>
    </aside>
  )
}
