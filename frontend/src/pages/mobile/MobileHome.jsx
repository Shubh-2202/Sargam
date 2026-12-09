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

/** The discovery rows shown on Home, in the order the design specifies. */
const HOME_ROWS = [
  'on-repeat',
  'desi-after-dark',
  'after-hours',
  'pop-culture',
  'bass-bhangra',
  'indie-playground',
  'bollywood-edit',
  'rnb-therapy',
  'main-character',
  'time-machine',
]

const CATEGORY_BY_ID = Object.fromEntries(DISCOVERY_CATEGORIES.map((c) => [c.id, c]))

/**
 * Mobile Home / Discover.
 *
 * Every row is built from real data — the shared trending feed, the user's
 * library, and the same category queries the desktop Home uses.
 */
export default function MobileHome() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { tracks: trending, loading, error } = useTrendingFeed()
  const [rows, setRows] = useState({})
  const [activeRow, setActiveRow] = useState('all')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const loadLibrary = useLibraryStore((s) => s.load)
  const playQueue = usePlayerStore((s) => s.playQueue)

  useEffect(() => {
    loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    let alive = true
    fetchCategoryRows(
      (query) => endpoints.search(query, 'tracks'),
      (category, tracks) => {
        if (!alive || !tracks.length) return
        setRows((prev) => ({ ...prev, [category.id]: tracks }))
      },
      { limit: 11 }
    )
    return () => {
      alive = false
    }
  }, [])

  const play = (track, tracks, index) => {
    if (!track) return
    playQueue(tracks && tracks.length ? tracks : [track], index ?? 0)
  }

  const shortcuts = useMemo(
    () =>
      recentlyPlayed
        .filter((r) => r.track)
        .slice(0, 3)
        .map((r) => ({
          title: r.track.title,
          subtitle: r.track.artist,
          artwork: r.track.artwork,
          mirrors: r.track.mirrors,
          track: r.track,
        })),
    [recentlyPlayed]
  )

  const madeForYou = useMemo(() => {
    const cards = []
    if (likedSongs.length) {
      cards.push({
        key: 'liked',
        title: 'Liked Songs',
        subtitle: `${likedSongs.length} songs you love`,
        artwork: likedSongs[0]?.artwork,
        mirrors: likedSongs[0]?.mirrors,
        to: '/liked',
      })
    }
    if (recentlyPlayed[0]?.track) {
      const track = recentlyPlayed[0].track
      cards.push({
        key: 'recent',
        title: 'Recently played',
        subtitle: 'Jump back in',
        artwork: track.artwork,
        mirrors: track.mirrors,
        to: '/library',
      })
    }
    savedAlbums.slice(0, 4).forEach((album) => {
      cards.push({
        key: `album-${album.providerId}`,
        title: album.title,
        subtitle: album.artist || 'Album',
        artwork: album.artwork,
        to: `/album/${album.providerId}`,
      })
    })
    followedArtists.slice(0, 3).forEach((artist) => {
      cards.push({
        key: `artist-${artist.providerId}`,
        title: artist.name,
        subtitle: 'Artist',
        artwork: artist.artwork,
        to: `/artist/${artist.providerId}`,
      })
    })
    return cards
  }, [likedSongs, recentlyPlayed, savedAlbums, followedArtists])

  const recommended = useMemo(() => {
    if (trending.length > 8) return trending.slice(8, 20)
    return trending
  }, [trending])

  const visibleRows =
    activeRow === 'all' ? HOME_ROWS : HOME_ROWS.filter((id) => id === activeRow)

  return (
    <MobilePage>
      <header className="sgm-header">
        <Link to="/" className="sgm-brand" aria-label="SARGAM home">
          <span className="sgm-brand__mark" aria-hidden="true">S</span>
          <span className="sgm-brand__text">
            <span className="sgm-brand__name">SARGAM</span>
            <span className="sgm-brand__tag">Music that moves you</span>
          </span>
        </Link>
        <Link to="/profile" className="sgm-avatar" aria-label="Open profile">
          {user?.profileImage ? <img src={user.profileImage} alt={user.name} /> : (user?.initial || 'S')}
        </Link>
      </header>

      <section className="sgm-greeting">
        <p className="sgm-greeting__eyebrow">Made for you</p>
        <h1 className="sgm-greeting__title">
          {greeting()}{user ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
      </section>

      {/* Category filter chips */}
      <div className="sgm-pills" role="tablist" aria-label="Home filters">
        <button
          type="button"
          role="tab"
          aria-selected={activeRow === 'all'}
          aria-pressed={activeRow === 'all'}
          className="sgm-pill"
          onClick={() => setActiveRow('all')}
        >
          All
        </button>
        {HOME_ROWS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeRow === id}
            aria-pressed={activeRow === id}
            className="sgm-pill"
            onClick={() => setActiveRow(id)}
          >
            {CATEGORY_BY_ID[id]?.title || id}
          </button>
        ))}
      </div>

      {activeRow === 'all' && (
        <>
          {/* Recently played + quick access */}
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

          {/* Made for you */}
          {madeForYou.length > 0 && (
            <section className="sgm-section">
              <SectionHead
                title="Made for you"
                action={<Link to="/library" className="sgm-section__cta">See all</Link>}
              />
              <div className="sgm-carousel">
                {madeForYou.map((card) => (
                  <MediaCarouselCard
                    key={card.key}
                    title={card.title}
                    subtitle={card.subtitle}
                    artwork={card.artwork}
                    mirrors={card.mirrors}
                    to={card.to}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Trending */}
          <section className="sgm-section">
            <SectionHead
              title="Trending songs"
              action={
                <button
                  type="button"
                  className="sgm-section__cta sgm-section__cta--accent"
                  onClick={() => navigate('/explore')}
                >
                  Top India
                </button>
              }
            />
            {loading ? (
              <RowSkeleton count={3} />
            ) : error ? (
              <div className="sgm-empty">
                <div className="sgm-empty__icon"><span className="material-symbols-outlined">cloud_off</span></div>
                <h3 className="sgm-empty__title">Can’t load music</h3>
                <p className="sgm-empty__text">{error}</p>
              </div>
            ) : (
              <div className="sgm-carousel">
                {trending.slice(0, 10).map((track, i) => (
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
        </>
      )}

      {/* Discovery rows (filtered by the chips) */}
      {visibleRows.map((id) => {
        const category = CATEGORY_BY_ID[id]
        const list = rows[id] || []
        return (
          <section key={id} className="sgm-section">
            <SectionHead
              title={category?.title || id}
              action={
                <button
                  type="button"
                  className="sgm-section__cta"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(category?.query || '')}`)}
                >
                  Show all
                </button>
              }
            />
            {list.length === 0 ? (
              <RowSkeleton count={1} />
            ) : (
              <div className="sgm-carousel">
                {list.slice(0, 12).map((track, i) => (
                  <MediaCarouselCard
                    key={`${id}-${track.id}`}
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
            )}
          </section>
        )
      })}

      {/* Recommended for you */}
      {activeRow === 'all' && recommended.length > 0 && (
        <section className="sgm-section">
          <SectionHead title="Recommended for you" />
          <div className="sgm-carousel">
            {recommended.map((track, i) => (
              <MediaCarouselCard
                key={`rec-${track.id}`}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={recommended}
                index={i}
                onPlay={play}
              />
            ))}
          </div>
        </section>
      )}

      {/* Browse all — only when unfiltered */}
      {activeRow === 'all' && (
        <section className="sgm-section">
          <SectionHead
            title="Browse all"
            action={<Link to="/search" className="sgm-section__cta">Search</Link>}
          />
          <div className="sgm-browse">
            {HOME_ROWS.slice(0, 6).map((id) => {
              const category = CATEGORY_BY_ID[id]
              const first = rows[id]?.[0]
              return (
                <button
                  key={id}
                  type="button"
                  className="sgm-browse__tile"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(category?.query || '')}`)}
                >
                  <span className="sgm-browse__name">{category?.title || id}</span>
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
      )}
    </MobilePage>
  )
}
