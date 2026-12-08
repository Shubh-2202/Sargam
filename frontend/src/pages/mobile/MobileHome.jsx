import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { greeting } from '../../lib/format'
import { useTrendingFeed } from '../../lib/trendingFeed'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { MobilePage, SectionHead, MediaCarouselCard, ShortcutTile, RowSkeleton } from '../../components/mobile/MobileUI'

/**
 * Stitch mobile Home.
 *
 * Every section is built from real data — the same trending feed, library and
 * category queries the desktop Home uses. Nothing is hardcoded.
 */
const CATEGORY_ROWS = [
  { title: 'Bollywood Hits', query: 'bollywood hits 2024', image: '/images/cat-bollywood.jpg' },
  { title: 'Punjabi Party', query: 'punjabi songs 2024', image: '/images/cat-punjabi.jpg' },
  { title: 'Hindi Romantic', query: 'hindi romantic songs', image: '/images/cat-romantic.jpg' },
  { title: 'Hindi Lo-Fi', query: 'hindi lofi songs', image: '/images/cat-lofi.jpg' },
]

export default function MobileHome() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { tracks: trending, loading, error } = useTrendingFeed()
  const [rows, setRows] = useState({})

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)
  const playQueue = usePlayerStore((s) => s.playQueue)

  useEffect(() => {
    let alive = true
    CATEGORY_ROWS.forEach((row) => {
      endpoints
        .search(row.query, 'tracks')
        .then(({ data }) => {
          if (alive) setRows((prev) => ({ ...prev, [row.title]: data.tracks || [] }))
        })
        .catch(() => {})
    })
    return () => {
      alive = false
    }
  }, [])

  const shortcuts = useMemo(
    () =>
      recentlyPlayed
        .filter((r) => r.track)
        .slice(0, 4)
        .map((r) => ({
          title: r.track.title,
          subtitle: r.track.artist,
          artwork: r.track.artwork,
          mirrors: r.track.mirrors,
          track: r.track,
        })),
    [recentlyPlayed]
  )

  const play = (track, tracks, index) => {
    if (!track) return
    playQueue(tracks && tracks.length ? tracks : [track], index ?? 0)
  }

  return (
    <MobilePage>
      <header className="sgm-header">
        <Link to="/" className="sgm-brand">
          <span className="sgm-brand__mark" aria-hidden="true">S</span>
          <span className="sgm-brand__text">
            <span className="sgm-brand__name">SARGAM</span>
            <span className="sgm-brand__tag">Music that moves you.</span>
          </span>
        </Link>
        <Link to="/profile" className="sgm-avatar" aria-label="Open profile">
          {user?.profileImage ? (
            <img src={user.profileImage} alt={user.name} />
          ) : (
            (user?.initial || 'S')
          )}
        </Link>
      </header>

      <section className="sgm-greeting">
        <p className="sgm-greeting__eyebrow">Made for you</p>
        <h1 className="sgm-greeting__title">
          {greeting()}{user ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
      </section>

      {/* Recently played — real user history, plus the pinned Liked Songs entry */}
      <section className="sgm-section">
        <SectionHead
          title="Recently played"
          action={<Link to="/library" className="sgm-section__cta">See all</Link>}
        />
        <div className="sgm-grid2">
          <ShortcutTile title="Liked Songs" subtitle={`${likedSongs.length} songs`} to="/liked" liked />
          {shortcuts.map((item, i) => (
            <ShortcutTile
              key={`${item.title}-${i}`}
              title={item.title}
              subtitle={item.subtitle}
              artwork={item.artwork}
              mirrors={item.mirrors}
              onClick={() => play(item.track, [item.track], 0)}
            />
          ))}
        </div>
      </section>

      {/* Trending — real provider data */}
      <section className="sgm-section">
        <SectionHead
          title="Trending songs"
          action={<button type="button" className="sgm-section__cta sgm-section__cta--accent" onClick={() => navigate('/explore')}>Top India</button>}
        />
        {loading ? (
          <RowSkeleton count={3} />
        ) : error ? (
          <div className="sgm-empty">
            <div className="sgm-empty__icon"><span className="material-symbols-outlined">cloud_off</span></div>
            <h3 className="sgm-empty__title">Can&apos;t load music</h3>
            <p className="sgm-empty__text">{error}</p>
          </div>
        ) : (
          <div className="sgm-carousel">
            {trending.slice(0, 8).map((track, i) => (
              <MediaCarouselCard
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={trending}
                index={i}
                onPlay={play}
              />
            ))}
          </div>
        )}
      </section>

      {/* Browse categories — real search routes */}
      <section className="sgm-section">
        <SectionHead
          title="Browse Hindi"
          action={<button type="button" className="sgm-section__cta" onClick={() => navigate('/search')}>See all</button>}
        />
        <div className="sgm-browse">
          {CATEGORY_ROWS.map((row) => (
            <button
              key={row.title}
              type="button"
              className="sgm-browse__tile"
              onClick={() => navigate(`/search?q=${encodeURIComponent(row.query)}`)}
            >
              <span className="sgm-browse__name">{row.title}</span>
              <img src={row.image} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      </section>

      {/* Category rows — real provider results per category */}
      {CATEGORY_ROWS.map((row) => {
        const list = rows[row.title] || []
        if (!list.length) return null
        return (
          <section key={row.title} className="sgm-section">
            <SectionHead
              title={row.title}
              action={
                <button
                  type="button"
                  className="sgm-section__cta"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(row.query)}`)}
                >
                  Show all
                </button>
              }
            />
            <div className="sgm-carousel">
              {list.slice(0, 10).map((track, i) => (
                <MediaCarouselCard
                  key={`${row.title}-${track.id}`}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  track={track}
                  tracks={list}
                  index={i}
                  onPlay={play}
                />
              ))}
            </div>
          </section>
        )
      })}
    </MobilePage>
  )
}
