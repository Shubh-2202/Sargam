import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { greeting, secondsToTime } from '../lib/format'
import { useTrendingFeed } from '../lib/trendingFeed'
import { useAuthStore } from '../store/authStore'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import MediaCard from '../components/ui/MediaCard'
import Artwork from '../components/ui/Artwork'
import TrackRow from '../components/ui/TrackRow'
import { Skeleton, SkeletonCard, EmptyState } from '../components/ui/States'

const CATEGORY_ROWS = [
  { title: 'Bollywood Hits', query: 'bollywood hits 2024', image: '/images/cat-bollywood.jpg' },
  { title: 'Punjabi Party', query: 'punjabi songs 2024', image: '/images/cat-punjabi.jpg' },
  { title: 'Hindi Romantic', query: 'hindi romantic songs', image: '/images/cat-romantic.jpg' },
  { title: 'Hindi Lo-Fi', query: 'hindi lofi songs', image: '/images/cat-lofi.jpg' },
]

export default function Home() {
  const user = useAuthStore((s) => s.user)
  const { tracks: trending, loading, error, dropTrack } = useTrendingFeed()
  const [rows, setRows] = useState({})

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  useEffect(() => {
    let alive = true

    CATEGORY_ROWS.forEach((row) => {
      endpoints
        .search(row.query, 'tracks')
        .then(({ data }) => alive && setRows((prev) => ({ ...prev, [row.title]: data.tracks || [] })))
        .catch(() => {})
    })

    return () => {
      alive = false
    }
  }, [])

  const shortcuts = [
    { title: 'Liked Songs', to: '/liked', special: true },
    ...recentlyPlayed
      .filter((r) => r.track)
      .map((r) => ({ title: r.track.title, artwork: r.track.artwork, mirrors: r.track.mirrors, track: r.track }))
      .slice(0, 7),
  ]

  return (
    <div className="p-gutter-lg flex flex-col gap-section">
      {/* Greeting */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
            {greeting()}{user ? `, ${user.name}` : ''}
          </h1>
          <div className="flex items-center gap-gutter-xs">
            <span className="rounded-full bg-on-surface text-surface px-gutter-md py-gutter-xs text-label-lg">Bollywood</span>
            <span className="rounded-full bg-surface-card text-on-surface px-gutter-md py-gutter-xs text-label-lg">Hindi</span>
            <span className="rounded-full bg-surface-card text-on-surface px-gutter-md py-gutter-xs text-label-lg">Punjabi</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-sm">
          {shortcuts.map((item, i) => (
            <ShortcutTile key={`${item.title}-${i}`} item={item} />
          ))}
        </div>
      </section>

      {/* Trending — real Bollywood/Hindi */}
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Trending in India" to="/search" cta="Show all" />
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-gutter-md">
            {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : error ? (
          <EmptyState icon="cloud_off" title="Can't load music right now" message={error} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-gutter-md items-stretch">
            {trending.slice(0, 5).map((track, i) => (
              <MediaCard
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={trending}
                index={i}
                onArtworkFail={() => dropTrack(track.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Top charts + browse */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
        <div className="flex flex-col gap-gutter-md min-w-0">
          <SectionHeader title="Top Hindi songs" to="/search" cta="View charts" />
          {loading ? (
            <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
              {trending.slice(0, 8).map((track, i) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={i}
                  tracks={trending}
                  active={i === 0}
                  liked={isLiked(track.id)}
                  onLike={(t) => toggleLike(t).catch(() => {})}
                  onArtworkFail={() => dropTrack(track.id)}
                  right={<span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{secondsToTime(track.duration)}</span>}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-gutter-md min-w-0">
          <SectionHeader title="Browse Hindi" to="/search" cta="See all" />
          <div className="grid grid-cols-2 gap-gutter-md items-stretch">
            {CATEGORY_ROWS.map((row) => (
              <Link
                key={row.title}
                to={`/search?q=${encodeURIComponent(row.query)}`}
                className="group relative h-24 sm:h-28 rounded-md overflow-hidden border border-outline-variant"
              >
                <img
                  src={row.image}
                  alt={row.title}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
                <span className="absolute bottom-0 left-0 p-gutter-md font-body text-title-md text-on-surface drop-shadow">
                  {row.title}
                </span>
                <span className="absolute top-0 right-0 p-gutter-sm material-symbols-outlined text-[18px] text-white/70 opacity-0 group-hover:opacity-100 transition-opacity">
                  play_circle
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Category rows */}
      {CATEGORY_ROWS.map((row) => {
        const list = rows[row.title] || []
        if (!loading && list.length === 0) return null
        return (
          <section key={row.title} className="flex flex-col gap-gutter-md">
            <SectionHeader title={row.title} to={`/search?q=${encodeURIComponent(row.query)}`} cta="Show all" />
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-gutter-md items-stretch">
              {loading
                ? Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
                : list.slice(0, 5).map((track, i) => (
                    <MediaCard
                      key={track.id}
                      title={track.title}
                      subtitle={track.artist}
                      artwork={track.artwork}
                      mirrors={track.mirrors}
                      track={track}
                      tracks={list}
                      index={i}
                    />
                  ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function ShortcutTile({ item }) {
  const playQueue = usePlayerStore((s) => s.playQueue)
  if (item.special) {
    return (
      <Link
        to={item.to}
        className="group rounded bg-surface-card hover:bg-surface-elevated flex items-center gap-gutter-md overflow-hidden transition-colors"
      >
        <div className="w-14 h-14 bg-primary shrink-0 flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary text-title-lg ms-fill">favorite</span>
        </div>
        <span className="font-body text-title-md text-on-surface truncate flex-1">{item.title}</span>
        <span className="w-9 h-9 rounded-full bg-primary text-on-primary mr-gutter-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="material-symbols-outlined text-title-md ms-fill">play_arrow</span>
        </span>
      </Link>
    )
  }
  return (
    <button
      type="button"
      onClick={() => item.track && playQueue([item.track], 0)}
      className="group rounded bg-surface-card hover:bg-surface-elevated flex items-center gap-gutter-md overflow-hidden transition-colors text-left"
    >
      <Artwork src={item.artwork} mirrors={item.mirrors} alt={item.title} className="w-14 h-14 shrink-0" rounded="rounded-none" />
      <span className="font-body text-title-md text-on-surface truncate flex-1">{item.title}</span>
      <span className="w-9 h-9 rounded-full bg-primary text-on-primary mr-gutter-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="material-symbols-outlined text-title-md ms-fill">play_arrow</span>
      </span>
    </button>
  )
}

function SectionHeader({ title, to, cta }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
      {cta && (
        <Link to={to} className="font-body text-label-lg text-on-surface-muted hover:text-on-surface transition-colors">
          {cta}
        </Link>
      )}
    </div>
  )
}
