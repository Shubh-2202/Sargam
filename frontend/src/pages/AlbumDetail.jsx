import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { secondsToTime, pluralize } from '../lib/format'
import { usePlayerStore } from '../store/playerStore'
import { useLibraryStore } from '../store/libraryStore'
import Artwork from '../components/ui/Artwork'
import TrackRow from '../components/ui/TrackRow'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState, Loader } from '../components/ui/States'

export default function AlbumDetail() {
  const { id } = useParams()
  const [playlist, setPlaylist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const playQueue = usePlayerStore((s) => s.playQueue)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const load = () => {
    setLoading(true)
    setError(null)
    endpoints
      .playlistMeta(id)
      .then(({ data }) => setPlaylist(data.playlist))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  if (loading) return <div className="p-gutter-lg"><Loader label="Loading album" /></div>
  if (error) return <div className="p-gutter-lg"><ErrorState message={error} onRetry={load} /></div>
  if (!playlist) return null

  const tracks = playlist.tracks || []
  const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0)

  return (
    <div className="p-gutter-lg flex flex-col gap-gutter-lg">
      <header className="flex flex-col md:flex-row md:items-end gap-gutter-lg">
        <Artwork
          src={playlist.artwork}
          mirrors={playlist.mirrors}
          alt={playlist.name}
          className="w-40 h-40 md:w-48 md:h-48"
          rounded="rounded-md"
          icon="album"
        />
        <div className="flex flex-col gap-gutter-sm min-w-0">
          <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">
            {playlist.isAlbum ? 'Album' : 'Playlist'}
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface break-words">
            {playlist.name}
          </h1>
          <p className="font-body text-body-md text-on-surface-muted">
            {playlist.owner} • {pluralize(tracks.length, 'song')}
            {tracks.length ? ` • ${secondsToTime(Math.floor(totalSeconds))}` : ''}
          </p>
          {tracks.length > 0 && (
            <Button variant="primary" icon="play_arrow" onClick={() => playQueue(tracks, 0)}>
              Play all
            </Button>
          )}
        </div>
      </header>

      {tracks.length === 0 ? (
        <EmptyState icon="album" title="Nothing here yet" message="This release has no streamable tracks." />
      ) : (
        <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
          {tracks.map((track, i) => (
            <TrackRow
              key={track.id}
              track={track}
              index={i}
              tracks={tracks}
              liked={isLiked(track.id)}
              onLike={(t) => toggleLike(t).catch(() => {})}
            />
          ))}
        </div>
      )}
    </div>
  )
}
