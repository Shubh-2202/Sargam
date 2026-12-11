import { Link } from 'react-router-dom'
import { usePlayerStore } from '../../store/playerStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, EmptyCard } from '../../components/mobile/MobileUI'

/** Mobile Queue — reads the real queue and controls the real playback. */
export default function MobileQueue() {
  const closeQueue = useUiStore((s) => s.closeQueue)
  const closeNowPlaying = useUiStore((s) => s.closeNowPlaying)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue)
  const clearQueue = usePlayerStore((s) => s.clearQueue)
  const moveInQueue = usePlayerStore((s) => s.moveInQueue)

  const current = queue[index]
  const upNext = queue.slice(index + 1)

  return (
    <MobilePage>
      <header className="sgm-queue__head">
        <button type="button" className="sgm-iconbtn" onClick={closeQueue} aria-label="Back to now playing">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="sgm-queue__title">Up Next</h1>
        <button
          type="button"
          className="sgm-iconbtn"
          onClick={clearQueue}
          disabled={upNext.length === 0}
          aria-label="Clear queue"
          title="Clear queue"
          style={upNext.length === 0 ? { opacity: 0.4 } : undefined}
        >
          <span className="material-symbols-outlined">clear_all</span>
        </button>
      </header>

      {!current ? (
        <EmptyCard
          icon="queue_music"
          title="Your queue is empty"
          message="Play something to build an up-next queue."
          action={<button type="button" className="sgm-cta" onClick={closeQueue}>Browse music</button>}
        />
      ) : (
        <>
          <section className="sgm-section" style={{ gap: 8 }}>
            <p className="sgm-queue__label sgm-queue__label--accent">Now playing</p>
            <button
              type="button"
              className="sgm-queue__now"
              onClick={() => {
                closeQueue()
                openNowPlaying()
              }}
              aria-label="Open now playing"
            >
              <span className="sgm-row__art">
                <Artwork src={current.artwork} mirrors={current.mirrors} alt={current.title} className="w-full h-full" rounded="rounded-none" />
              </span>
              <span className="sgm-row__body">
                <span className="sgm-row__title sgm-row__title--accent">{current.title}</span>
                <span className="sgm-row__sub">{current.artist}</span>
              </span>
              <span className="sgm-row__time">{current.duration ? secondsToTime(current.duration) : '--:--'}</span>
            </button>
          </section>

          <section className="sgm-section">
            <div className="sgm-section__head">
              <p className="sgm-queue__label" style={{ padding: 0 }}>Next up</p>
              <span className="sgm-row__time">{upNext.length} tracks</span>
            </div>

            {upNext.length === 0 ? (
              <EmptyCard
                icon="playlist_add"
                title="Nothing up next"
                message="This is the last track in the queue."
              />
            ) : (
              <div className="sgm-list">
                {upNext.map((track, i) => {
                  const position = index + 1 + i
                  return (
                    <div
                      key={`${track.id}-${position}`}
                      className="sgm-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => { closeQueue(); playQueue(queue, position); openNowPlaying() }}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          closeQueue()
                          playQueue(queue, position)
                          openNowPlaying()
                        }
                      }}
                      aria-label={`Play ${track.title}`}
                    >
                      <span className="sgm-row__art">
                        <Artwork src={track.artwork} mirrors={track.mirrors} alt={track.title} className="w-full h-full" rounded="rounded-none" />
                      </span>
                      <span className="sgm-row__body">
                        <span className="sgm-row__title">{track.title}</span>
                        <span className="sgm-row__sub">{track.artist}</span>
                      </span>
                      <span className="sgm-row__time">
                        {track.duration ? secondsToTime(track.duration) : '--:--'}
                      </span>
                      <span className="sgm-queue__tools">
                        <button
                          type="button"
                          className="sgm-queue__icon"
                          onClick={(e) => { e.stopPropagation(); moveInQueue(position, position - 1) }}
                          disabled={i === 0}
                          aria-label={`Move ${track.title} up`}
                        >
                          <span className="material-symbols-outlined">arrow_upward</span>
                        </button>
                        <button
                          type="button"
                          className="sgm-queue__icon"
                          onClick={(e) => { e.stopPropagation(); moveInQueue(position, position + 1) }}
                          disabled={i === upNext.length - 1}
                          aria-label={`Move ${track.title} down`}
                        >
                          <span className="material-symbols-outlined">arrow_downward</span>
                        </button>
                        <button
                          type="button"
                          className="sgm-queue__icon"
                          onClick={(e) => { e.stopPropagation(); removeFromQueue(position) }}
                          aria-label={`Remove ${track.title} from queue`}
                        >
                          <span className="material-symbols-outlined">close</span>
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="sgm-section" style={{ paddingBottom: 8 }}>
            <Link
              to="/search"
              className="sgm-cta"
              style={{ margin: '0 var(--sgm-page-margin)' }}
              onClick={() => {
                closeQueue()
                closeNowPlaying()
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>add</span>
              Add more music
            </Link>
          </section>
        </>
      )}
    </MobilePage>
  )
}
