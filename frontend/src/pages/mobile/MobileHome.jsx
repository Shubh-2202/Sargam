import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { greeting } from '../../lib/format'
import { useTrendingFeed } from '../../lib/trendingFeed'
import { DISCOVERY_CATEGORIES, fetchCategoryRows } from '../../lib/categories'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, SectionHead, MediaCarouselCard, ShortcutTile, RowSkeleton } from '../../components/mobile/MobileUI'

/**
 * Stitch mobile Home.
 *
 * Every section is built from real data — the same trending feed, library and
 * category queries the desktop Home uses. Nothing is hardcoded.
 */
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
    fetchCategoryRows(
      (query) => endpoints.search(query, 'tracks'),
      (category, tracks) => {
        if (!alive || !tracks.length) return
        setRows((prev) => ({ ...prev, [category.id]: tracks }))
      }
    )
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

  const filledCategories = DISCOVERY_CATEGORIES.filter((c) => (rows[c.id] || []).length > 0)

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

      {/* Browse categories — official artwork from each category's tracks.
          Uses Artwork so a missing cover falls back cleanly instead of
          rendering a broken image. */}
      <section className="sgm-section">
        <SectionHead
          title="Browse all"
          action={<button type="button" className="sgm-section__cta" onClick={() => navigate('/search')}>See all</button>}
        />
        <div className="sgm-browse">
          {filledCategories.slice(0, 6).map((category) => {
            const first = rows[category.id]?.[0]
            return (
              <button
                key={category.id}
                type="button"
                className="sgm-browse__tile"
                onClick={() => navigate(`/search?q=${encodeURIComponent(category.query)}`)}
              >
                <span className="sgm-browse__name">{category.title}</span>
                {first ? (
                  <Artwork
                    src={first.artwork}
                    mirrors={first.mirrors}
                    alt=""
                    className="sgm-browse__art"
                    rounded="rounded-none"
                    icon="music_note"
                  />
                ) : null}
              </button>
            )
          })}
        </div>
      </section>

      {/* Category rows — real provider results per category. Rendered rows are
          capped so a single Home visit stays light. */}
      {filledCategories.slice(0, 4).map((category) => {
        const list = rows[category.id] || []
        return (
          <section key={category.id} className="sgm-section">
            <SectionHead
              title={category.title}
              action={
                <button
                  type="button"
                  className="sgm-section__cta"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(category.query)}`)}
                >
                  Show all
                </button>
              }
            />
            <div className="sgm-carousel">
              {list.slice(0, 10).map((track, i) => (
                <MediaCarouselCard
                  key={`${category.id}-${track.id}`}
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
