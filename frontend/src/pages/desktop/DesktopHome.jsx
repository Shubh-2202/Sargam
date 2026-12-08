import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { greeting } from '../../lib/format'
import { useTrendingFeed } from '../../lib/trendingFeed'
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

const CATEGORY_ROWS = [
  { title: 'Bollywood Hits', query: 'bollywood hits 2024' },
  { title: 'Punjabi Party', query: 'punjabi songs 2024' },
  { title: 'Hindi Romantic', query: 'hindi romantic songs' },
  { title: 'Hindi Lo-Fi', query: 'hindi lofi songs' },
]

export default function DesktopHome() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { tracks: trending, loading, error } = useTrendingFeed()
  const [rows, setRows] = useState({})

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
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

  const play = (track, tracks, index) => {
    if (!track) return
    playQueue(tracks && tracks.length ? tracks : [track], index ?? 0)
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
        artwork: likedSongs[0]?.artwork,
        mirrors: likedSongs[0]?.mirrors,
        to: '/liked',
      })
    }
    if (recentlyPlayed.length) {
      list.push({
        title: 'Recently Played',
        subtitle: 'Jump back in',
        artwork: recentlyPlayed[0]?.track?.artwork,
        mirrors: recentlyPlayed[0]?.track?.mirrors,
        to: '/library',
      })
    }
    return list
  }, [likedSongs, recentlyPlayed])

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
                onClick={() => navigate(`/artist/${hero.artistId || ''}`)}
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
          <QuickTile title="Liked Songs" liked to="/liked" />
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

      {/* Trending */}
      <section className="sgd-section">
        <SectionHead
          title="Trending in India"
          action={
            <button type="button" className="sgd-section__cta" onClick={() => navigate('/explore')}>
              Show all
            </button>
          }
        />
        {loading ? (
          <CardSkeletonGrid count={5} />
        ) : error ? (
          <DesktopEmpty icon="cloud_off" title="Can't load music right now" message={error} />
        ) : (
          <div className="sgd-grid">
            {trending.slice(0, 10).map((track, i) => (
              <MediaTile
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                track={track}
                tracks={trending}
                index={i}
                onPlay={play}
                poster
              />
            ))}
          </div>
        )}
      </section>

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

      {/* Category rows — real provider results */}
      {CATEGORY_ROWS.map((row) => {
        const list = rows[row.title] || []
        if (!list.length) return null
        return (
          <section key={row.title} className="sgd-section">
            <SectionHead
              title={row.title}
              action={
                <button
                  type="button"
                  className="sgd-section__cta"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(row.query)}`)}
                >
                  Show all
                </button>
              }
            />
            <div className="sgd-grid">
              {list.slice(0, 10).map((track, i) => (
                <MediaTile
                  key={`${row.title}-${track.id}`}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  track={track}
                  tracks={list}
                  index={i}
                  onPlay={play}
                  poster
                />
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}
