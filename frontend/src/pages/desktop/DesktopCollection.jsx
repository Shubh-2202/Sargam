import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import AddSongsModal from '../../components/playlist/AddSongsModal'
import { SectionHead, TrackListRow, TrackListHead, DesktopEmpty } from '../../components/desktop/DesktopUI'

/**
 * Desktop collection page for both user playlists and albums.
 * `kind` selects the data source but the layout is shared.
 */
export default function DesktopCollection({ kind = 'playlist' }) {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    let alive = true
    if (reloadToken === 0) setLoading(true)
    setError(null)
    const req = kind === 'album' ? endpoints.playlistMeta(id) : endpoints.playlist(id)
    req
      .then(({ data: payload }) => {
        if (alive) setData(payload.playlist)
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
  }, [id, kind, reloadToken])

  const tracks = data?.tracks || []

  const playShuffled = () => {
    if (!tracks.length) return
    if (!shuffle) toggleShuffle()
    const copy = [...tracks]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0)
  }

  if (loading) {
    return <DesktopEmpty icon="hourglass_top" title="Loading…" />
  }

  if (error) {
    return <DesktopEmpty icon="error" title="Could not load this page" message={error} />
  }

  if (!data) return null

  const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0)
  const totalLabel = `${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m`

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'flex-end', gap: 24, paddingBottom: 8 }}>
        <div style={{ width: 192, height: 192, borderRadius: 8, overflow: 'hidden', flexShrink: 0 }}>
          <Artwork
            src={data.artwork}
            mirrors={data.mirrors}
            alt={data.name}
            className="w-full h-full"
            rounded="rounded-none"
            icon={kind === 'album' ? 'album' : 'queue_music'}
          />
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="sgd-hero__label">{kind === 'album' ? 'Album' : 'Playlist'}</p>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>{data.name}</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--d-muted)' }}>
            {data.description || data.artist || ''}
            {data.description || data.artist ? ' · ' : ''}
            {tracks.length} songs{tracks.length ? ` · ${totalLabel}` : ''}
          </p>
          <div style={{ display: 'flex', gap: 12, paddingTop: 8, flexWrap: 'wrap' }}>
            {tracks.length > 0 && (
              <>
                <button type="button" className="sgd-btn sgd-btn--primary" onClick={() => playQueue(tracks, 0)}>
                  <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
                  Play
                </button>
                <button type="button" className="sgd-btn sgd-btn--secondary" onClick={playShuffled}>
                  <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
                  Shuffle
                </button>
              </>
            )}
            {kind === 'playlist' && (
              <button type="button" className="sgd-btn sgd-btn--secondary" onClick={() => setAddOpen(true)}>
                <span className="material-symbols-outlined" aria-hidden="true">playlist_add</span>
                Add songs
              </button>
            )}
          </div>
        </div>
      </header>

      {tracks.length === 0 ? (
        <DesktopEmpty
          icon="queue_music"
          title="Nothing here yet"
          message="Add tracks to this collection to see them here."
        />
      ) : (
        <section className="sgd-section">
          <SectionHead title="Tracks" />
          <div className="sgd-tracks">
            <TrackListHead showAlbum={kind === 'album'} />
            {tracks.map((track, i) => (
              <TrackListRow
                key={`${track.id}-${i}`}
                track={track}
                index={i}
                tracks={tracks}
                currentId={currentId}
                liked={likedSongs.some((t) => t.id === track.id)}
                onPlay={playQueue}
                onLike={toggleLike}
                showAlbum={kind === 'album'}
              />
            ))}
          </div>
        </section>
      )}

      {kind === 'playlist' && (
        <AddSongsModal
          open={addOpen}
          playlistId={data.id}
          playlistName={data.name}
          onClose={() => setAddOpen(false)}
          onAdded={() => setReloadToken((v) => v + 1)}
        />
      )}
    </>
  )
}
