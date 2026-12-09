import { useTrendingFeed } from '../../lib/trendingFeed'
import { usePlayerStore } from '../../store/playerStore'
import { SectionHead, MediaTile, CardSkeletonGrid, DesktopEmpty } from '../../components/desktop/DesktopUI'

/** Desktop Explore / Trending — real provider feed with refresh. */
export default function DesktopTrending() {
  const { tracks, loading, refreshing, error, refresh } = useTrendingFeed()
  const playQueue = usePlayerStore((s) => s.playQueue)

  // MediaTile calls onPlay(track, tracks, index); playQueue takes (tracks, index).
  const play = (track, list, index) => {
    if (!track) return
    playQueue(list && list.length ? list : [track], index ?? 0)
  }

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>Explore</h1>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--d-muted)' }}>
            Trending in India — updated live from the music provider.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            type="button"
            className="sgd-btn sgd-btn--secondary"
            onClick={refresh}
            disabled={refreshing}
          >
            <span className="material-symbols-outlined" aria-hidden="true">refresh</span>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          {tracks.length > 0 && (
            <button
              type="button"
              className="sgd-btn sgd-btn--primary"
              onClick={() => playQueue(tracks, 0)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
              Play all
            </button>
          )}
        </div>
      </header>

      <section className="sgd-section">
        <SectionHead title="Trending now" />
        {loading ? (
          <CardSkeletonGrid count={8} />
        ) : error ? (
          <DesktopEmpty icon="cloud_off" title="Can't load trending" message={error} />
        ) : tracks.length === 0 ? (
          <DesktopEmpty icon="music_off" title="Nothing trending right now" />
        ) : (
          <div className="sgd-grid">
            {tracks.map((track, i) => (
              <MediaTile
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={tracks}
                index={i}
                onPlay={play}
              />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
