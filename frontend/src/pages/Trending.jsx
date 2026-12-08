import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { secondsToTime, formatCount } from '../lib/format'
import { useTrendingFeed } from '../lib/trendingFeed'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import Artwork from '../components/ui/Artwork'
import TrackRow from '../components/ui/TrackRow'
import MediaCard from '../components/ui/MediaCard'
import { Skeleton, SkeletonCard, EmptyState } from '../components/ui/States'

const GENRE_CHIPS = [
  { name: 'Bollywood', query: 'bollywood new song 2024' },
  { name: 'Hindi', query: 'new hindi song 2024' },
  { name: 'Punjabi', query: 'punjabi song 2024' },
  { name: 'Romantic', query: 'hindi romantic song' },
  { name: 'Lo-Fi', query: 'hindi lofi song' },
  { name: 'Party', query: 'hindi party song' },
]

export default function Trending() {
  const { tracks, loading, refreshing, error, fetchedAt, refresh, dropTrack } = useTrendingFeed()
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)

  // Keep the "updated" label honest without re-rendering on every tick.
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 60_000)
    return () => clearInterval(t)
  }, [])

  const updatedLabel = fetchedAt ? minutesAgo(fetchedAt) : null

  return (
    <div className="p-gutter-lg flex flex-col gap-section">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-body text-label-sm uppercase tracking-wider text-primary">Explore</p>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface">
            Trending in India
          </h1>
          <p className="font-body text-body-md text-on-surface-muted">
            What India is listening to right now, refreshed automatically.
            {updatedLabel && <span className="text-on-surface-muted"> · Updated {updatedLabel}</span>}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {refreshing && (
            <span className="inline-flex items-center gap-gutter-xs font-body text-label-sm text-on-surface-muted">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-outline border-t-primary animate-spin" />
              Updating
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-card border border-outline px-gutter-md py-gutter-xs text-label-lg text-on-surface hover:bg-surface-elevated transition-colors"
          >
            <span className="material-symbols-outlined text-title-md">refresh</span>
            Refresh
          </button>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={() => playQueue(tracks, 0)}
              className="inline-flex items-center gap-gutter-xs rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs text-label-lg hover:bg-secondary transition-colors"
            >
              <span className="material-symbols-outlined text-title-md ms-fill">play_arrow</span>
              Play all
            </button>
          )}
        </div>
      </header>

      <div className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar">
        {GENRE_CHIPS.map((g) => (
          <Link
            key={g.name}
            to={`/search?q=${encodeURIComponent(g.query)}`}
            className="shrink-0 rounded-full bg-surface-card border border-outline px-gutter-md py-gutter-xs text-label-lg text-on-surface hover:bg-surface-elevated transition-colors"
          >
            {g.name}
          </Link>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-section">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-gutter-md">
            {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
          <div className="flex flex-col gap-gutter-xs">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
          </div>
        </div>
      ) : error && tracks.length === 0 ? (
        <EmptyState
          icon="cloud_off"
          title="Can't load trending right now"
          message={error}
          action={
            <button
              type="button"
              onClick={refresh}
              className="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm text-label-lg hover:bg-secondary transition-colors"
            >
              Try again
            </button>
          }
        />
      ) : tracks.length === 0 ? (
        <EmptyState icon="music_off" title="Nothing trending yet" message="Check back in a little while." />
      ) : (
        <div className="flex flex-col gap-section">
          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Top right now</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-gutter-md items-stretch">
              {tracks.slice(0, 5).map((track, i) => (
                <MediaCard
                  key={track.id}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  track={track}
                  tracks={tracks}
                  index={i}
                  onArtworkFail={() => dropTrack(track.id)}
                />
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">The full chart</h2>
            <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
              {tracks.map((track, i) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={i}
                  tracks={tracks}
                  liked={isLiked(track.id)}
                  onLike={(t) => toggleLike(t).catch(() => {})}
                  onArtworkFail={() => dropTrack(track.id)}
                  right={
                    <span className="flex items-center gap-gutter-md">
                      {track.playCount ? (
                        <span className="hidden sm:inline font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {formatCount(track.playCount)}
                        </span>
                      ) : null}
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {secondsToTime(track.duration)}
                      </span>
                    </span>
                  }
                />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function minutesAgo(ts) {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  if (mins < 1) return 'just now'
  if (mins === 1) return '1 min ago'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  return hours === 1 ? '1 hour ago' : `${hours} hours ago`
}
