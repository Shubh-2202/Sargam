import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { formatCount } from '../lib/format'
import { usePlayerStore } from '../store/playerStore'
import { useLibraryStore } from '../store/libraryStore'
import Artwork from '../components/ui/Artwork'
import TrackRow from '../components/ui/TrackRow'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState, Loader } from '../components/ui/States'

export default function ArtistDetail() {
  const { id } = useParams()
  const [data, setData] = useState({ artist: null, tracks: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const playQueue = usePlayerStore((s) => s.playQueue)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const isFollowing = useLibraryStore((s) => s.isFollowing(id))
  const toggleFollow = useLibraryStore((s) => s.toggleFollow)

  const load = () => {
    setLoading(true)
    setError(null)
    endpoints
      .artist(id)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  if (loading) return <div className="p-gutter-lg"><Loader label="Loading artist" /></div>
  if (error) return <div className="p-gutter-lg"><ErrorState message={error} onRetry={load} /></div>
  if (!data.artist) return null

  const { artist, tracks } = data

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="relative">
        <div className="h-56 md:h-72 w-full overflow-hidden relative">
          <Artwork
            src={artist.coverPhoto || artist.artwork}
            mirrors={artist.mirrors}
            alt={artist.name}
            className="w-full h-full"
            rounded="rounded-none"
            icon="person"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/60 to-transparent" />
        </div>
        <div className="px-gutter-lg -mt-16 relative flex flex-col md:flex-row md:items-end gap-gutter-lg">
          <Artwork
            src={artist.artwork}
            mirrors={artist.mirrors}
            alt={artist.name}
            className="w-32 h-32 md:w-40 md:h-40 border-4 border-surface-container shadow-2xl"
            rounded="rounded-full"
            icon="person"
          />
          <div className="flex flex-col gap-gutter-sm min-w-0 pb-gutter-sm">
            <div className="flex items-center gap-gutter-xs">
              {artist.verified && (
                <span className="material-symbols-outlined text-primary text-title-lg ms-fill">verified</span>
              )}
              <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">Artist</span>
            </div>
            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface break-words">
              {artist.name}
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              {formatCount(artist.followers)} followers • {formatCount(artist.trackCount)} tracks
            </p>
            <div className="flex items-center gap-gutter-sm mt-gutter-xs">
              <Button variant="primary" icon="play_arrow" onClick={() => playQueue(tracks, 0)} disabled={tracks.length === 0}>
                Play
              </Button>
              <Button variant={isFollowing ? 'secondary' : 'outline'} onClick={() => toggleFollow(artist).catch(() => {})}>
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {artist.bio && (
          <p className="font-body text-body-md text-on-surface-muted max-w-3xl line-clamp-3">{artist.bio}</p>
        )}
        <h2 className="font-headline text-headline-md text-on-surface">Popular tracks</h2>
        {tracks.length === 0 ? (
          <EmptyState icon="music_off" title="No tracks available" message="This artist hasn't published streamable tracks yet." />
        ) : (
          <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
            {tracks.map((track, i) => (
              <TrackRow
                key={track.id}
                track={track}
                index={i}
                tracks={tracks}
                showPlays
                liked={isLiked(track.id)}
                onLike={(t) => toggleLike(t).catch(() => {})}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
