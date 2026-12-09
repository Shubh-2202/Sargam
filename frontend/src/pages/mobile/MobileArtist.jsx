import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { formatCount, secondsToTime } from '../../lib/format'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, TrackRowMobile, RowSkeleton } from '../../components/mobile/MobileUI'

/** Mobile artist profile — real Audius artist data plus the user's library. */
export default function MobileArtist() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const name = params.get('name') || ''
  const provider = params.get('provider') || ''
  const navigate = useNavigate()
  const [data, setData] = useState({ artist: null, tracks: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const toggleFollow = useLibraryStore((s) => s.toggleFollow)
  const loadLibrary = useLibraryStore((s) => s.load)

  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    endpoints
      .artist(id, { name, provider })
      .then(({ data: payload }) => {
        if (alive) setData(payload)
      })
      .catch((err) => {
        if (alive) setError(err.message || 'Could not load this artist.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id, name, provider])

  const { artist, tracks } = data

  const related = useMemo(
    () => followedArtists.filter((a) => a.providerId !== id).slice(0, 8),
    [followedArtists, id]
  )

  const releases = useMemo(() => {
    if (!artist) return []
    return savedAlbums.filter(
      (album) => String(album.artist || '').toLowerCase() === String(artist.name || '').toLowerCase()
    )
  }, [savedAlbums, artist])

  if (loading) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <span className="sgm-page-title">Artist</span>
          <span style={{ width: 40 }} aria-hidden="true" />
        </header>
        <RowSkeleton count={5} />
      </MobilePage>
    )
  }

  if (error || !artist) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <span className="sgm-page-title">Artist</span>
          <span style={{ width: 40 }} aria-hidden="true" />
        </header>
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">person_off</span></div>
          <h3 className="sgm-empty__title">Artist unavailable</h3>
          <p className="sgm-empty__text">{error || 'This artist profile is not available right now.'}</p>
          <button type="button" className="sgm-cta" onClick={() => navigate('/library')}>Back to library</button>
        </div>
      </MobilePage>
    )
  }

  const isFollowing = followedArtists.some((a) => a.providerId === artist.id)

  return (
    <MobilePage className="sgm-detail">
      <header className="sgm-header">
        <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <span className="sgm-page-title">Artist</span>
        <span style={{ width: 40 }} aria-hidden="true" />
      </header>

      <section className="sgm-detail__hero">
        <div className="sgm-detail__art sgm-detail__art--round">
          <Artwork
            src={artist.artwork}
            mirrors={artist.mirrors}
            alt={artist.name}
            className="w-full h-full"
            rounded="rounded-none"
            icon="person"
          />
        </div>
        <h1 className="sgm-detail__title">{artist.name}</h1>
        <p className="sgm-detail__meta">
          {artist.followers ? `${formatCount(artist.followers)} followers` : 'Independent artist'}
          {artist.trackCount ? ` · ${artist.trackCount} tracks` : ''}
          {artist.verified ? ' · Verified' : ''}
        </p>
        {artist.bio && <p className="sgm-detail__desc">{artist.bio.slice(0, 180)}</p>}

        <div className="sgm-detail__actions">
          <button
            type="button"
            className="sgm-cta"
            disabled={!tracks.length}
            onClick={() => tracks.length && playQueue(tracks, 0)}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
            Play
          </button>
          <button
            type="button"
            className="sgm-cta sgm-cta--outline"
            aria-pressed={isFollowing}
            onClick={() =>
              toggleFollow({
                id: artist.id,
                name: artist.name,
                artwork: artist.artwork,
                followers: artist.followers,
              }).catch(() => {})
            }
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              {isFollowing ? 'check' : 'person_add'}
            </span>
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        </div>
      </section>

      <section className="sgm-section">
        <div className="sgm-section__head">
          <h2 className="sgm-section__title">Popular</h2>
          <span className="sgm-row__time">{tracks.length} tracks</span>
        </div>
        {tracks.length === 0 ? (
          <div className="sgm-empty">
            <div className="sgm-empty__icon"><span className="material-symbols-outlined">music_off</span></div>
            <h3 className="sgm-empty__title">No tracks yet</h3>
            <p className="sgm-empty__text">This artist has no playable tracks right now.</p>
          </div>
        ) : (
          <div className="sgm-list">
            {tracks.map((track, i) => {
              const liked = likedSongs.some((t) => t.id === track.id)
              return (
                <TrackRowMobile
                  key={`${track.id}-${i}`}
                  index={String(i + 1).padStart(2, '0')}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  duration={track.duration ? secondsToTime(track.duration) : undefined}
                  active={currentId === track.id}
                  onPress={() => playQueue(tracks, i)}
                  trailing={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleLike(track).catch(() => {})
                      }}
                      aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                      aria-pressed={liked}
                      style={{
                        width: 36,
                        height: 36,
                        border: 0,
                        background: 'transparent',
                        color: liked ? 'var(--sgm-primary)' : 'var(--sgm-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        className="material-symbols-outlined"
                        style={{ fontSize: 20, fontVariationSettings: liked ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        favorite
                      </span>
                    </button>
                  }
                />
              )
            })}
          </div>
        )}
      </section>

      {releases.length > 0 && (
        <section className="sgm-section">
          <div className="sgm-section__head">
            <h2 className="sgm-section__title">Releases in your library</h2>
          </div>
          <div className="sgm-carousel">
            {releases.map((album) => (
              <Link key={album.providerId} to={`/album/${album.providerId}`} className="sgm-card">
                <div className="sgm-card__art">
                  <Artwork src={album.artwork} alt={album.title} className="w-full h-full" rounded="rounded-none" icon="album" />
                </div>
                <div className="sgm-card__body">
                  <p className="sgm-card__title">{album.title}</p>
                  <p className="sgm-card__sub">{album.artist || artist.name}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="sgm-section">
          <div className="sgm-section__head">
            <h2 className="sgm-section__title">Related artists</h2>
          </div>
          <div className="sgm-carousel">
            {related.map((person) => (
              <Link key={person.providerId} to={`/artist/${person.providerId}`} className="sgm-card">
                <div className="sgm-card__art" style={{ borderRadius: 999 }}>
                  <Artwork src={person.artwork} alt={person.name} className="w-full h-full" rounded="rounded-full" icon="person" />
                </div>
                <div className="sgm-card__body">
                  <p className="sgm-card__title">{person.name}</p>
                  <p className="sgm-card__sub">Artist</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </MobilePage>
  )
}
