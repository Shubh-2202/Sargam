import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { formatCount } from '../../lib/format'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { SectionHead, TrackListRow, TrackListHead, DesktopEmpty } from '../../components/desktop/DesktopUI'

/** Desktop artist page — banner, popular tracks, follow button. */
export default function DesktopArtist() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const name = params.get('name') || ''
  const provider = params.get('provider') || ''
  const [data, setData] = useState({ artist: null, tracks: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const toggleFollow = useLibraryStore((s) => s.toggleFollow)

  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    endpoints
      .artist(id, { name, provider })
      .then(({ data: payload }) => {
        if (alive) setData(payload)
      })
      .catch((err) => {
        if (alive) setError(err.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id, name, provider])

  if (loading) return <DesktopEmpty icon="hourglass_top" title="Loading artist" />
  if (error) return <DesktopEmpty icon="error" title="Could not load artist" message={error} />
  if (!data.artist) return null

  const { artist, tracks } = data
  const isFollowing = followedArtists.some((a) => a.providerId === artist.id)

  return (
    <>
      <section
        className="sgd-hero"
        style={{ minHeight: 260 }}
        aria-label={`${artist.name} banner`}
      >
        {artist.artwork && <img className="sgd-hero__img" src={artist.artwork} alt="" />}
        <div className="sgd-hero__scrim" />
        <div className="sgd-hero__body">
          <p className="sgd-hero__label">Artist</p>
          <h1 className="sgd-hero__title">{artist.name}</h1>
          <p className="sgd-hero__desc">
            {artist.followers ? `${formatCount(artist.followers)} followers` : 'Independent artist'}
          </p>
          <div className="sgd-hero__actions">
            <button
              type="button"
              className="sgd-btn sgd-btn--primary"
              onClick={() => tracks.length && playQueue(tracks, 0)}
              disabled={!tracks.length}
            >
              <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
              Play
            </button>
            <button
              type="button"
              className="sgd-btn sgd-btn--secondary"
              onClick={() =>
                toggleFollow({
                  id: artist.id,
                  name: artist.name,
                  artwork: artist.artwork,
                  followers: artist.followers,
                }).catch(() => {})
              }
              aria-pressed={isFollowing}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </section>

      <section className="sgd-section">
        <SectionHead title="Popular tracks" />
        {tracks.length === 0 ? (
          <DesktopEmpty icon="music_off" title="No tracks available" message="This artist has no playable tracks right now." />
        ) : (
          <div className="sgd-tracks">
            <TrackListHead />
            {tracks.map((track, i) => (
              <TrackListRow
                key={track.id}
                track={track}
                index={i}
                tracks={tracks}
                currentId={currentId}
                liked={likedSongs.some((t) => t.id === track.id)}
                onPlay={playQueue}
                onLike={toggleLike}
              />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
