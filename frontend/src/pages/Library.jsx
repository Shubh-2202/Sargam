import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { useLibraryStore } from '../store/libraryStore'
import Artwork from '../components/ui/Artwork'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { EmptyState, Loader } from '../components/ui/States'

const FILTERS = ['All', 'Playlists', 'Artists', 'Albums', 'Liked Songs']

export default function Library() {
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('All')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const loadLibrary = useLibraryStore((s) => s.load)

  const loadPlaylists = () => {
    setLoading(true)
    endpoints
      .playlists()
      .then(({ data }) => setPlaylists(data.playlists || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadPlaylists()
    loadLibrary()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const createPlaylist = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const { data } = await endpoints.createPlaylist({ name: name.trim() })
      setCreating(false)
      setName('')
      navigate(`/playlist/${data.playlist.id}`)
    } catch {
      /* ignore */
    } finally {
      setBusy(false)
    }
  }

  const showPlaylists = filter === 'All' || filter === 'Playlists'

  return (
    <div className="p-gutter-lg flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface">Your Library</h1>
        <Button variant="primary" size="sm" icon="add" onClick={() => setCreating(true)}>
          Create
        </Button>
      </header>

      <div className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-gutter-md py-gutter-xs text-label-lg border transition-colors ${
              filter === f
                ? 'bg-on-surface text-surface border-on-surface'
                : 'bg-surface-card text-on-surface border-outline hover:bg-surface-elevated'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader label="Loading your library" />
      ) : (
        <div className="flex flex-col gap-section">
          {showPlaylists && (
            <section className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Playlists</h2>
              <div className="flex flex-col gap-gutter-sm">
                <Link to="/liked" className="flex items-center gap-gutter-md p-gutter-xs rounded hover:bg-surface-card">
                  <div className="w-16 h-16 rounded bg-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-on-primary text-headline-md ms-fill">favorite</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-title-md text-on-surface truncate">Liked Songs</p>
                    <p className="font-body text-body-md text-on-surface-muted truncate">
                      Playlist • {likedSongs.length} songs
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-primary text-title-md">push_pin</span>
                </Link>

                {playlists.map((pl) => (
                  <Link
                    key={pl.id}
                    to={`/playlist/${pl.id}`}
                    className="flex items-center gap-gutter-md p-gutter-xs rounded hover:bg-surface-card"
                  >
                    <Artwork src={pl.artwork} alt={pl.name} className="w-16 h-16" rounded="rounded" icon="queue_music" />
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-title-md text-on-surface truncate">{pl.name}</p>
                      <p className="font-body text-body-md text-on-surface-muted truncate">
                        Playlist • {pl.trackCount} songs
                      </p>
                    </div>
                    {pl.pinned && <span className="material-symbols-outlined text-primary text-title-md">push_pin</span>}
                  </Link>
                ))}

                {playlists.length === 0 && (
                  <EmptyState
                    icon="queue_music"
                    title="No playlists yet"
                    message="Create your first playlist to start collecting tracks."
                    action={<Button variant="primary" size="sm" onClick={() => setCreating(true)}>Create playlist</Button>}
                  />
                )}
              </div>
            </section>
          )}

          {(filter === 'All' || filter === 'Artists') && followedArtists.length > 0 && (
            <section className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Artists</h2>
              {followedArtists.map((a) => (
                <Link key={a.providerId} to={`/artist/${a.providerId}`} className="flex items-center gap-gutter-md p-gutter-xs rounded hover:bg-surface-card">
                  <Artwork src={a.artwork} alt={a.name} className="w-16 h-16" rounded="rounded-full" icon="person" />
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-title-md text-on-surface truncate">{a.name}</p>
                    <p className="font-body text-body-md text-on-surface-muted truncate">Artist</p>
                  </div>
                </Link>
              ))}
            </section>
          )}

          {(filter === 'All' || filter === 'Albums') && savedAlbums.length > 0 && (
            <section className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Albums</h2>
              {savedAlbums.map((a) => (
                <div key={a.providerId} className="flex items-center gap-gutter-md p-gutter-xs rounded hover:bg-surface-card">
                  <Artwork src={a.artwork} alt={a.title} className="w-16 h-16" rounded="rounded" icon="album" />
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-title-md text-on-surface truncate">{a.title}</p>
                    <p className="font-body text-body-md text-on-surface-muted truncate">Album • {a.artist}</p>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create playlist"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={createPlaylist} disabled={busy || !name.trim()}>
              {busy ? 'Creating…' : 'Create'}
            </Button>
          </>
        }
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Playlist name"
          className="w-full rounded bg-surface-card border border-outline px-gutter-md py-gutter-sm text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none"
        />
      </Modal>
    </div>
  )
}
