import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { greeting } from '../../lib/format'
import { LIKED_COVER_URL } from '../../lib/artwork'
import { artistHref } from '../../lib/artist'
import { useTrendingFeed } from '../../lib/trendingFeed'
import { useOnRepeatFeed } from '../../lib/onRepeatFeed'
import { useForYouFeed } from '../../lib/forYouFeed'
import { useRotationTick } from '../../lib/useRotationTick'
import { DISCOVERY_CATEGORIES, fetchCategoryRows } from '../../lib/categories'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import {
  SectionHead,
  MediaTile,
  QuickTile,
  CardSkeletonGrid,
  DesktopEmpty,
} from '../../components/desktop/DesktopUI'

export default function DesktopHome() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { tracks: trending } = useTrendingFeed()
  const {
    tracks: onRepeat,
    loading: onRepeatLoading,
    error: onRepeatError,
  } = useOnRepeatFeed()
  const { tracks: forYou, loading: forYouLoading } = useForYouFeed(12)
  const rotationTick = useRotationTick()
  const [rows, setRows] = useState({})

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const playQueue = usePlayerStore((s) => s.playQueue)

  useEffect(() => {
    let alive = true
    // Bounded concurrency so one Home visit does not fan out every category
    // search at once; rows fill in progressively as each one resolves.
    fetchCategoryRows(
      (category) => endpoints.curated(category.id),
      (category, tracks) => {
        if (!alive || !tracks.length) return
        setRows((prev) => ({ ...prev, [category.id]: tracks }))
      }
    )
    return () => {
      alive = false
    }
  }, [rotationTick])

  const play = (track, tracks, index) => {
    if (!track) return
    playQueue(tracks && tracks.length ? tracks : [track], index ?? 0, { matchLanguage: true })
  }

  // Hero uses the first trending track as a real featured release.
  const hero = trending[0]

  const quickItems = useMemo(
    () =>
      recentlyPlayed
        .filter((r) => r.track)
        .slice(0, 5)
        .map((r) => ({
          title: r.track.title,
          artwork: r.track.artwork,
          mirrors: r.track.mirrors,
          track: r.track,
        })),
    [recentlyPlayed]
  )

  const madeForYou = useMemo(() => {
    const list = []
    if (likedSongs.length) {
      list.push({
        title: 'Liked Songs',
        subtitle: `${likedSongs.length} songs you love`,
        artwork: LIKED_COVER_URL,
        mirrors: [],
        to: '/liked',
      })
    }
    if (recentlyPlayed.length) {
      const recentQueue = recentlyPlayed.filter((r) => r.track).map((r) => r.track)
      const track = recentQueue[0]
      list.push({
        title: 'Recently Played',
        subtitle: 'Jump back in',
        artwork: track.artwork,
        mirrors: track.mirrors,
        track,
        tracks: recentQueue,
        index: 0,
      })
    }
    return list
  }, [likedSongs, recentlyPlayed])

  // Categories that actually returned tracks, in design order.
  const filledCategories = DISCOVERY_CATEGORIES.filter((c) => (rows[c.id] || []).length > 0)

  return (
    <>
      {/* Featured hero — real track data */}
      {hero && (
        <section className="sgd-hero" aria-label="Featured release">
          {hero.artwork && <img className="sgd-hero__img" src={hero.artwork} alt="" />}
          <div className="sgd-hero__scrim" />
          <div className="sgd-hero__body">
            <p className="sgd-hero__label">Featured Track</p>
            <h1 className="sgd-hero__title">{hero.title}</h1>
            <p className="sgd-hero__desc">{hero.artist} · Trending in India right now</p>
            <div className="sgd-hero__actions">
              <button
                type="button"
                className="sgd-btn sgd-btn--primary"
                onClick={() => play(hero, trending, 0)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
                Play
              </button>
              <button
                type="button"
                className="sgd-btn sgd-btn--secondary"
                onClick={() => navigate(artistHref(hero))}
              >
                View artist
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Greeting + quick access */}
      <section className="sgd-section">
        <h1 className="sgd-page-title">
          {greeting()}{user ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
        <div className="sgd-quick">
          <QuickTile title="Liked Songs" artwork={LIKED_COVER_URL} to="/liked" />
          {quickItems.map((item, i) => (
            <QuickTile
              key={`${item.title}-${i}`}
              title={item.title}
              artwork={item.artwork}
              mirrors={item.mirrors}
              onClick={() => play(item.track, [item.track], 0)}
            />
          ))}
        </div>
      </section>

      {/* Made for you */}
      {(madeForYou.length > 0 || savedAlbums.length > 0) && (
        <section className="sgd-section">
          <SectionHead
            title="Made for you"
            action={
              <button type="button" className="sgd-section__cta" onClick={() => navigate('/library')}>
                Show all
              </button>
            }
          />
          <div className="sgd-grid">
            {madeForYou.map((item) => (
              <MediaTile
                key={item.title}
                title={item.title}
                subtitle={item.subtitle}
                artwork={item.artwork}
                mirrors={item.mirrors}
                to={item.to}
                track={item.track}
                tracks={item.tracks}
                index={item.index}
                onPlay={play}
              />
            ))}
            {savedAlbums.slice(0, 4).map((album) => (
              <MediaTile
                key={album.providerId}
                title={album.title}
                subtitle={album.artist}
                artwork={album.artwork}
                to={`/album/${album.providerId}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* On Repeat — curated aesthetic/gen-Z tracks */}
      <section className="sgd-section">
        <SectionHead
          title="On Repeat"
          action={
            <button type="button" className="sgd-section__cta" onClick={() => navigate('/genre/on-repeat')}>
              Show all
            </button>
          }
        />
        {onRepeatLoading ? (
          <CardSkeletonGrid count={5} />
        ) : onRepeatError ? (
          <DesktopEmpty icon="cloud_off" title="Can't load music right now" message={onRepeatError} />
        ) : (
          <div className="sgd-grid">
            {onRepeat.slice(0, 20).map((track, i) => (
              <MediaTile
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

      {/* Personalized picks from likes + recent listening */}
      {(forYouLoading || forYou.length > 0) && (
        <section className="sgd-section">
          <SectionHead title="Recommended for you" />
          {forYouLoading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="sgd-grid">
              {forYou.slice(0, 12).map((track, i) => (
                <MediaTile
                  key={`foryou-${track.id}`}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  track={track}
                  tracks={forYou}
                  index={i}
                  onPlay={play}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular artists — real followed artists */}
      {followedArtists.length > 0 && (
        <section className="sgd-section">
          <SectionHead title="Artists you follow" />
          <div className="sgd-grid">
            {followedArtists.slice(0, 10).map((artist) => (
              <MediaTile
                key={artist.providerId}
                title={artist.name}
                subtitle="Artist"
                artwork={artist.artwork}
                round
                to={`/artist/${artist.providerId}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* Discovery categories — official artwork from each category's tracks */}
      {filledCategories.length > 0 && (
        <section className="sgd-section">
          <SectionHead
            title="Browse all"
          />
          <div className="sgd-grid">
            {filledCategories.map((category) => {
              const first = rows[category.id]?.[0]
              return (
                <MediaTile
                  key={category.id}
                  title={category.title}
                  subtitle={`${rows[category.id].length} songs`}
                  artwork={first?.artwork}
                  mirrors={first?.mirrors}
                  to={`/genre/${category.id}`}
                />
              )
            })}
          </div>
        </section>
      )}

      {/* Category rows — curated collections. All six are shown. */}
      {filledCategories.map((category) => {
        const list = rows[category.id] || []
        return (
          <section key={category.id} className="sgd-section">
            <SectionHead
              title={category.title}
              action={
                <button
                  type="button"
                  className="sgd-section__cta"
                  onClick={() => navigate(`/genre/${category.id}`)}
                >
                  Show all
                </button>
              }
            />
            <div className="sgd-grid">
              {list.slice(0, 10).map((track, i) => (
                <MediaTile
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
    </>
  )
}
