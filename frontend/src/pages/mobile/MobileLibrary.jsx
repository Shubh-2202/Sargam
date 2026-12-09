import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { LIKED_COVER_URL } from '../../lib/artwork'
import { MobilePage, SectionHead, EmptyCard, RowSkeleton } from '../../components/mobile/MobileUI'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'liked', label: 'Liked' },
]

const SORTS = ['Recently added', 'Alphabetical (A–Z)']

/** Mobile Library — real playlists, saved albums, followed artists, likes. */
export default function MobileLibrary() {
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [sortIdx, setSortIdx] = useState(0)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState('')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const loadLibrary = useLibraryStore((s) => s.load)
  const playQueue = usePlayerStore((s) => s.playQueue)

  useEffect(() => {
    loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    let alive = true
    endpoints
      .playlists()
      .then(({ data }) => {
        if (alive) setPlaylists(data.playlists || [])
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const openCreate = () => {
    setNewName('')
    setCreateError('')
    setCreating(true)
  }

  const submitCreate = async (e) => {
    e?.preventDefault?.()
    const name = newName.trim()
    if (!name || saving) return
    setSaving(true)
    setCreateError('')
    try {
      const { data } = await endpoints.createPlaylist({ name })
      setCreating(false)
      setNewName('')
      if (data?.playlist?.id) navigate(`/playlist/${data.playlist.id}`)
    } catch (err) {
      setCreateError(err.message || 'Could not create that playlist.')
    } finally {
      setSaving(false)
    }
  }

  const q = query.trim().toLowerCase()
  const matches = (value) => !q || String(value || '').toLowerCase().includes(q)

  const sortedPlaylists = useMemo(() => {
    const list = playlists.filter((p) => matches(p.name))
    if (SORTS[sortIdx] === 'Alphabetical (A–Z)') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return list
  }, [playlists, sortIdx, q])

  const visibleAlbums = useMemo(
    () => savedAlbums.filter((a) => matches(a.title) || matches(a.artist)),
    [savedAlbums, q]
  )
  const visibleArtists = useMemo(
    () => followedArtists.filter((a) => matches(a.name)),
    [followedArtists, q]
  )
  const visibleLikes = useMemo(
    () => likedSongs.filter((t) => matches(t.title) || matches(t.artist)),
    [likedSongs, q]
  )

  const showPlaylists = filter === 'all' || filter === 'playlists'
  const showAlbums = filter === 'all' || filter === 'albums'
  const showArtists = filter === 'all' || filter === 'artists'
  const showLiked = filter === 'all' || filter === 'liked'

  const collectionCount =
    (showLiked ? 1 : 0) +
    (showPlaylists ? sortedPlaylists.length : 0) +
    (showAlbums ? visibleAlbums.length : 0) +
    (showArtists ? visibleArtists.length : 0)

  return (
    <MobilePage>
      <header className="sgm-header sgm-header--column">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 30, height: 30, fontSize: 15 }}>S</span>
            <h1 className="sgm-page-title">Your Library</h1>
          </div>
          <button type="button" className="sgm-iconbtn" onClick={openCreate} aria-label="Create playlist">
            <span className="material-symbols-outlined">add</span>
          </button>
        </div>

        <div className="sgm-pills" style={{ padding: 0 }} role="tablist" aria-label="Library filters">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              aria-pressed={filter === f.id}
              className="sgm-pill"
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="sgm-searchbar" style={{ minHeight: 40 }}>
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter your library…"
            aria-label="Filter your library"
          />
          {query && (
            <button type="button" className="sgm-searchbar__clear" onClick={() => setQuery('')} aria-label="Clear filter">
              <span className="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          )}
        </label>
      </header>

      <div className="sgm-section__head" style={{ paddingTop: 0 }}>
        <button
          type="button"
          className="sgm-section__cta"
          onClick={() => setSortIdx((i) => (i + 1) % SORTS.length)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>swap_vert</span>
          {SORTS[sortIdx]}
        </button>
        <span className="sgm-row__time">{collectionCount} collections</span>
      </div>

      {loading ? (
        <RowSkeleton count={5} />
      ) : (
        <>
          {showLiked && (
            <section className="sgm-section">
              <Link to="/liked" className="sgm-row" style={{ background: 'var(--sgm-card)' }}>
                <span className="sgm-row__art">
                  <Artwork
                    src={LIKED_COVER_URL}
                    alt="Liked Songs"
                    className="w-full h-full"
                    rounded="rounded-none"
                    icon="favorite"
                  />
                </span>
                <span className="sgm-row__body">
                  <span className="sgm-row__title">Liked Songs</span>
                  <span className="sgm-row__sub">Playlist · {likedSongs.length} songs</span>
                </span>
                <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
              </Link>
            </section>
          )}

          {showPlaylists && (
            <section className="sgm-section">
              <SectionHead
                title="Playlists"
                action={
                  <button type="button" className="sgm-section__cta sgm-section__cta--accent" onClick={openCreate}>
                    Create
                  </button>
                }
              />
              {sortedPlaylists.length === 0 ? (
                <EmptyCard
                  icon="queue_music"
                  title={q ? 'No playlists matched' : 'No playlists yet'}
                  message={q ? 'Try a different filter.' : 'Create your first playlist to start collecting tracks.'}
                  action={!q ? <button type="button" className="sgm-cta" onClick={openCreate}>Create playlist</button> : null}
                />
              ) : (
                <div className="sgm-list">
                  {sortedPlaylists.map((pl) => (
                    <Link key={pl.id} to={`/playlist/${pl.id}`} className="sgm-row">
                      <span className="sgm-row__art">
                        <Artwork src={pl.artwork} alt={pl.name} className="w-full h-full" rounded="rounded-none" icon="queue_music" />
                      </span>
                      <span className="sgm-row__body">
                        <span className="sgm-row__title">{pl.name}</span>
                        <span className="sgm-row__sub">Playlist · {pl.trackCount} songs</span>
                      </span>
                      <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {showAlbums && visibleAlbums.length > 0 && (
            <section className="sgm-section">
              <SectionHead title="Albums" />
              <div className="sgm-list">
                {visibleAlbums.map((album) => (
                  <Link key={album.providerId} to={`/album/${album.providerId}`} className="sgm-row">
                    <span className="sgm-row__art">
                      <Artwork src={album.artwork} alt={album.title} className="w-full h-full" rounded="rounded-none" icon="album" />
                    </span>
                    <span className="sgm-row__body">
                      <span className="sgm-row__title">{album.title}</span>
                      <span className="sgm-row__sub">Album · {album.artist || 'Various'}</span>
                    </span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {showArtists && visibleArtists.length > 0 && (
            <section className="sgm-section">
              <SectionHead title="Artists" />
              <div className="sgm-list">
                {visibleArtists.map((artist) => (
                  <Link key={artist.providerId} to={`/artist/${artist.providerId}`} className="sgm-row">
                    <span className="sgm-row__art" style={{ borderRadius: 999 }}>
                      <Artwork src={artist.artwork} alt={artist.name} className="w-full h-full" rounded="rounded-full" icon="person" />
                    </span>
                    <span className="sgm-row__body">
                      <span className="sgm-row__title">{artist.name}</span>
                      <span className="sgm-row__sub">Artist</span>
                    </span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {showLiked && visibleLikes.length > 0 && (
            <section className="sgm-section">
              <SectionHead
                title="Liked songs"
                action={
                  <button type="button" className="sgm-section__cta" onClick={() => playQueue(visibleLikes, 0)}>
                    Play all
                  </button>
                }
              />
              <div className="sgm-list">
                {visibleLikes.slice(0, 6).map((track, i) => (
                  <button
                    key={track.id}
                    type="button"
                    className="sgm-row"
                    onClick={() => playQueue(visibleLikes, i)}
                  >
                    <span className="sgm-row__art">
                      <Artwork src={track.artwork} mirrors={track.mirrors} alt={track.title} className="w-full h-full" rounded="rounded-none" />
                    </span>
                    <span className="sgm-row__body">
                      <span className="sgm-row__title">{track.title}</span>
                      <span className="sgm-row__sub">{track.artist}</span>
                    </span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>play_arrow</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {creating && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create playlist"
          className="sgm-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreating(false)
          }}
        >
          <form className="sgm-sheet" onSubmit={submitCreate}>
            <span className="sgm-sheet__grab" aria-hidden="true" />
            <p className="sgm-sheet__title">Create playlist</p>
            <input
              autoFocus
              className="sgm-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name"
              aria-label="Playlist name"
            />
            {createError && (
              <p role="alert" style={{ margin: 0, fontSize: 12, color: 'var(--sgm-danger)' }}>{createError}</p>
            )}
            <div className="sgm-sheet__actions">
              <button type="button" className="sgm-cta sgm-cta--outline" onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button type="submit" className="sgm-cta" disabled={saving || !newName.trim()}>
                {saving ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}
    </MobilePage>
  )
}
