import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { greeting } from '../../lib/format'
import { LIKED_COVER_URL } from '../../lib/artwork'
import { useOnRepeatFeed } from '../../lib/onRepeatFeed'
import { useForYouFeed } from '../../lib/forYouFeed'
import { useRotationTick } from '../../lib/useRotationTick'
import { DISCOVERY_CATEGORIES, fetchCategoryRows, genreCover } from '../../lib/categories'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, SectionHead, MediaCarouselCard, ShortcutTile, RowSkeleton } from '../../components/mobile/MobileUI'

/** The discovery rows shown on Home, in the order the design specifies. */
const HOME_ROWS = [
  'raatnama',
  'sukoon',
  'aks',
  'safarnama',
  'ishq-theory',
  'mehfil',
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
  const {
    tracks: onRepeat,
    loading: onRepeatLoading,
    error: onRepeatError,
  } = useOnRepeatFeed()
  const {
    tracks: recommended,
    loading: recommendedLoading,
  } = useForYouFeed(12)
  const rotationTick = useRotationTick()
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
      (category) => endpoints.curated(category.id),
      (category, tracks) => {
        if (!alive) return
        setRows((prev) => ({ ...prev, [category.id]: tracks }))
      },
      { limit: 6 }
    )
    return () => {
      alive = false
    }
  }, [rotationTick])

  const play = (track, tracks, index) => {
    if (!track) return
    playQueue(tracks && tracks.length ? tracks : [track], index ?? 0, { matchLanguage: true })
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
        artwork: LIKED_COVER_URL,
        mirrors: [],
        to: '/liked',
      })
    }
    if (recentlyPlayed[0]?.track) {
      const recentQueue = recentlyPlayed.filter((r) => r.track).map((r) => r.track)
      const track = recentQueue[0]
      cards.push({
        key: 'recent',
        title: 'Recently played',
        subtitle: 'Jump back in',
        artwork: track.artwork,
        mirrors: track.mirrors,
        track,
        tracks: recentQueue,
        index: 0,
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
              <ShortcutTile
                title="Liked Songs"
                subtitle={`${likedSongs.length} songs`}
                artwork={LIKED_COVER_URL}
                to="/liked"
              />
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
                    track={card.track}
                    tracks={card.tracks}
                    index={card.index}
                    onPlay={play}
                  />
                ))}
              </div>
            </section>
          )}

          {/* On Repeat — curated aesthetic/gen-Z tracks */}
          <section className="sgm-section">
            <SectionHead
              title="On Repeat"
              action={
                <button type="button" className="sgm-section__cta" onClick={() => navigate('/genre/on-repeat')}>
                  Show all
                </button>
              }
            />
            {onRepeatLoading ? (
              <RowSkeleton count={3} />
            ) : onRepeatError ? (
              <div className="sgm-empty">
                <div className="sgm-empty__icon"><span className="material-symbols-outlined">cloud_off</span></div>
                <h3 className="sgm-empty__title">Can’t load music</h3>
                <p className="sgm-empty__text">{onRepeatError}</p>
              </div>
            ) : (
              <div className="sgm-carousel">
                {onRepeat.slice(0, 20).map((track, i) => (
                  <MediaCarouselCard
                    key={track.id}
                    title={track.title}
                    subtitle={track.artist}
                    artwork={track.artwork}
                    mirrors={track.mirrors}
                    track={track}
                    tracks={onRepeat}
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
        const list = rows[id]
        // A resolved-but-empty row is hidden instead of showing a dead skeleton.
        if (list && list.length === 0) return null
        return (
          <section key={id} className="sgm-section">
            <SectionHead
              title={category?.title || id}
              action={
                <button
                  type="button"
                  className="sgm-section__cta"
                  onClick={() => navigate(`/genre/${id}`)}
                >
                  Show all
                </button>
              }
            />
            {list === undefined ? (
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

      {/* Recommended for you — personalized from likes and recent plays */}
      {activeRow === 'all' && (recommendedLoading || recommended.length > 0) && (
        <section className="sgm-section">
          <SectionHead title="Recommended for you" />
          {recommendedLoading ? (
            <RowSkeleton count={3} />
          ) : (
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
          )}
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
              return (
                <button
                  key={id}
                  type="button"
                  className="sgm-browse__tile"
                  onClick={() => navigate(`/genre/${id}`)}
                >
                  <Artwork
                    src={genreCover(id)}
                    alt=""
                    className="sgm-browse__bg"
                    rounded="rounded-none"
                    icon="music_note"
                  />
                  <span className="sgm-browse__name">{category?.title || id}</span>
                  <Artwork
                    src={genreCover(id)}
                    alt=""
                    className="sgm-browse__art"
                    rounded="rounded-lg"
                    icon="music_note"
                  />
                </button>
              )
            })}
          </div>
        </section>
      )}
    </MobilePage>
  )
}
