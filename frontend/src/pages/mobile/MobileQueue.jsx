import { usePlayerStore } from '../../store/playerStore'
import { useUiStore } from '../../store/uiStore'
import { secondsToTime } from '../../lib/format'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, EmptyCard } from '../../components/mobile/MobileUI'

/** Stitch mobile Queue — reads the real queue, jumping plays the real track. */
export default function MobileQueue() {
  const closeQueue = useUiStore((s) => s.closeQueue)
  const openNowPlaying = useUiStore((s) => s.openNowPlaying)
  const queue = usePlayerStore((s) => s.queue)
  const index = usePlayerStore((s) => s.index)
  const jumpTo = usePlayerStore((s) => s.playQueue)

  const current = queue[index]
  const upNext = queue.slice(index + 1)

  const goBack = () => closeQueue()

  return (
    <MobilePage>
      <header className="sgm-queue__head">
        <button
          type="button"
          className="sgm-iconbtn"
          onClick={goBack}
          aria-label="Back to now playing"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="sgm-queue__title">Up Next Queue</h1>
        <span style={{ width: 40, flexShrink: 0 }} aria-hidden="true" />
      </header>

      {!current && (
        <EmptyCard
          icon="queue_music"
          title="Your queue is empty"
          message="Play something to build an up-next queue."
          action={<button type="button" className="sgm-cta" onClick={goBack}>Browse music</button>}
        />
      )}

      {current && (
        <>
          <section className="sgm-section" style={{ gap: 8 }}>
            <p className="sgm-queue__label sgm-queue__label--accent">Now playing</p>
            <button
              type="button"
              className="sgm-queue__now"
              onClick={openNowPlaying}
              aria-label="Back to now playing"
            >
              <span className="sgm-row__art">
                <Artwork src={current.artwork} mirrors={current.mirrors} alt={current.title} className="w-full h-full" rounded="rounded-none" />
              </span>
              <span className="sgm-row__body">
                <span className="sgm-row__title sgm-row__title--accent">{current.title}</span>
                <span className="sgm-row__sub">{current.artist}</span>
              </span>
              <span className="sgm-row__time">
                {current.duration ? secondsToTime(current.duration) : '--:--'}
              </span>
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
                {upNext.map((track, i) => (
                  <button
                    key={`${track.id}-${i}`}
                    type="button"
                    className="sgm-row"
                    onClick={() => {
                      jumpTo(queue, index + 1 + i)
                      openNowPlaying()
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
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </MobilePage>
  )
}
