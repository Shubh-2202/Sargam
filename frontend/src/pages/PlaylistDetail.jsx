import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { secondsToTime, pluralize } from '../lib/format'
import { usePlayerStore } from '../store/playerStore'
import { useLibraryStore } from '../store/libraryStore'
import Artwork from '../components/ui/Artwork'
import TrackRow from '../components/ui/TrackRow'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { EmptyState, ErrorState, Loader } from '../components/ui/States'

export default function PlaylistDetail({ external = false }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [playlist, setPlaylist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')

  const playQueue = usePlayerStore((s) => s.playQueue)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const load = () => {
    setLoading(true)
    setError(null)
    const req = external ? endpoints.playlistMeta(id) : endpoints.playlist(id)
    req
      .then(({ data }) => {
        const pl = external ? data.playlist : data.playlist
        setPlaylist(pl)
        setName(pl.name)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id, external])

  const tracks = playlist?.tracks || []
  const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0)

  const rename = async () => {
    if (!name.trim()) return
    try {
      const { data } = await endpoints.updatePlaylist(id, { name: name.trim() })
      setPlaylist(data.playlist)
      setRenaming(false)
    } catch {
      /* ignore */
    }
  }

  const removeTrack = async (track) => {
    try {
      const { data } = await endpoints.removeTrack(id, track.id)
      setPlaylist(data.playlist)
    } catch {
      /* ignore */
    }
  }

  const destroy = async () => {
    try {
      await endpoints.deletePlaylist(id)
      navigate('/library')
    } catch {
      /* ignore */
    }
  }

  if (loading) return <div className="p-gutter-lg"><Loader label="Loading playlist" /></div>
  if (error) return <div className="p-gutter-lg"><ErrorState message={error} onRetry={load} /></div>
  if (!playlist) return null

  return (
    <div className="p-gutter-lg flex flex-col gap-gutter-lg">
      <header className="flex flex-col md:flex-row md:items-end gap-gutter-lg">
        <Artwork
          src={playlist.artwork || tracks[0]?.artwork}
          mirrors={tracks[0]?.mirrors}
          alt={playlist.name}
          className="w-40 h-40 md:w-48 md:h-48"
          rounded="rounded-md"
          icon="queue_music"
        />
        <div className="flex flex-col gap-gutter-sm min-w-0">
          <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">
            {external ? 'Playlist' : playlist.privacy === 'private' ? 'Private playlist' : 'Public playlist'}
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface break-words">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="font-body text-body-md text-on-surface-muted max-w-2xl">{playlist.description}</p>
          )}
          <p className="font-body text-body-md text-on-surface-muted">
            {external ? playlist.owner : 'You'} • {pluralize(tracks.length, 'song')}
            {tracks.length ? ` • ${secondsToTime(Math.floor(totalSeconds))}` : ''}
          </p>

          <div className="flex flex-wrap items-center gap-gutter-sm mt-gutter-sm">
            {tracks.length > 0 && (
              <Button variant="primary" icon="play_arrow" onClick={() => playQueue(tracks, 0)}>
                Play all
              </Button>
            )}
            {!external && (
              <>
                <Button variant="secondary" icon="edit" onClick={() => setRenaming(true)}>
                  Rename
                </Button>
                <Button variant="ghost" icon="delete" onClick={destroy}>
                  Delete
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {tracks.length === 0 ? (
        <EmptyState
          icon="queue_music"
          title="This playlist is empty"
          message="Find songs in Search and add them to this playlist."
        />
      ) : (
        <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
          {tracks.map((track, i) => (
            <TrackRow
              key={track.id}
              track={track}
              index={i}
              tracks={tracks}
              showAlbum
              liked={isLiked(track.id)}
              onLike={(t) => toggleLike(t).catch(() => {})}
              right={
                external ? (
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                    {secondsToTime(track.duration)}
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label="Remove from playlist"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeTrack(track)
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-error"
                  >
                    <span className="material-symbols-outlined text-title-md">remove_circle</span>
                  </button>
                )
              }
            />
          ))}
        </div>
      )}

      <Modal
        open={renaming}
        onClose={() => setRenaming(false)}
        title="Rename playlist"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRenaming(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={rename} disabled={!name.trim()}>Save</Button>
          </>
        }
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-on-surface focus:outline-none"
        />
      </Modal>
    </div>
  )
}
