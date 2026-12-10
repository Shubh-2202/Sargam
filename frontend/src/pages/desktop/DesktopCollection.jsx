import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { readImageFile } from '../../lib/image'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import Spinner from '../../components/ui/Spinner'
import AddSongsModal from '../../components/playlist/AddSongsModal'
import CoverThemesModal from '../../components/playlist/CoverThemesModal'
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
  const [coverBusy, setCoverBusy] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [removeError, setRemoveError] = useState('')
  const [themesOpen, setThemesOpen] = useState(false)
  const coverInputRef = useRef(null)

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

  const chooseCover = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || kind !== 'playlist') return
    setCoverBusy(true)
    setCoverError('')
    try {
      const dataUrl = await readImageFile(file, { max: 512, quality: 0.84 })
      const { data: payload } = await endpoints.updatePlaylist(id, { artwork: dataUrl })
      setData(payload.playlist)
    } catch (err) {
      setCoverError(err.message || 'Could not update the cover')
    } finally {
      setCoverBusy(false)
    }
  }

  const applyTheme = async (artwork) => {
    setCoverBusy(true)
    setCoverError('')
    try {
      const { data: payload } = await endpoints.updatePlaylist(id, { artwork })
      setData(payload.playlist)
      setThemesOpen(false)
    } catch (err) {
      setCoverError(err.message || 'Could not update the cover')
    } finally {
      setCoverBusy(false)
    }
  }

  const removeTrack = async (track) => {
    setRemoveError('')
    try {
      const { data: payload } = await endpoints.removeTrack(id, track.id)
      if (payload?.playlist) setData(payload.playlist)
    } catch (err) {
      setRemoveError(err.message || 'Could not remove the song')
    }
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
        <div style={{ width: 192, height: 192, borderRadius: 8, overflow: 'hidden', flexShrink: 0, position: 'relative' }}>
          <Artwork
            src={data.artwork}
            mirrors={data.mirrors}
            alt={data.name}
            className="w-full h-full"
            rounded="rounded-none"
            icon={kind === 'album' ? 'album' : 'queue_music'}
          />
          {kind === 'playlist' && (
            <>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={coverBusy}
                style={{
                  position: 'absolute',
                  right: 8,
                  bottom: 8,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 10px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(9,9,9,0.78)',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {coverBusy ? <Spinner light size={14} /> : <span className="material-symbols-outlined" style={{ fontSize: 15 }}>photo_camera</span>}
                Edit cover
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={chooseCover}
                style={{ display: 'none' }}
              />
            </>
          )}
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="sgd-hero__label">{kind === 'album' ? 'Album' : 'Playlist'}</p>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>{data.name}</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--d-muted)' }}>
            {data.description || data.artist || ''}
            {data.description || data.artist ? ' · ' : ''}
            {tracks.length} songs{tracks.length ? ` · ${totalLabel}` : ''}
          </p>
          {coverError && (
            <p role="alert" style={{ margin: 0, fontSize: 12, color: '#ff6b6b' }}>{coverError}</p>
          )}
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
              <>
                <button type="button" className="sgd-btn sgd-btn--secondary" onClick={() => setThemesOpen(true)}>
                  <span className="material-symbols-outlined" aria-hidden="true">palette</span>
                  Cover themes
                </button>
                <button type="button" className="sgd-btn sgd-btn--secondary" onClick={() => setAddOpen(true)}>
                  <span className="material-symbols-outlined" aria-hidden="true">playlist_add</span>
                  Add songs
                </button>
              </>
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
          {removeError && (
            <p role="alert" style={{ margin: '0 0 8px', fontSize: 12, color: '#ff6b6b' }}>
              {removeError}
            </p>
          )}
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
                onRemove={kind === 'playlist' ? removeTrack : undefined}
                showAlbum={kind === 'album'}
              />
            ))}
          </div>
        </section>
      )}

      {kind === 'playlist' && (
        <>
          <AddSongsModal
            open={addOpen}
            playlistId={data.id}
            playlistName={data.name}
            onClose={() => setAddOpen(false)}
            onAdded={() => setReloadToken((v) => v + 1)}
          />
          <CoverThemesModal
            open={themesOpen}
            current={data.artwork}
            busy={coverBusy}
            onClose={() => setThemesOpen(false)}
            onSelect={applyTheme}
          />
        </>
      )}
    </>
  )
}
