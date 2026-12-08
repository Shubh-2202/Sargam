import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, SectionHead, EmptyCard, RowSkeleton } from '../../components/mobile/MobileUI'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked' },
  { id: 'artists', label: 'Artists' },
]

const SORT_MODES = ['Recently added', 'Alphabetical (A–Z)']

/** Stitch mobile Library — real playlists, likes and followed artists. */
export default function MobileLibrary() {
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [sortIdx, setSortIdx] = useState(0)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState('')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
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
      // Open the new playlist exactly like the desktop flow does.
      if (data?.playlist?.id) navigate(`/playlist/${data.playlist.id}`)
    } catch (err) {
      setCreateError(err.message || 'Could not create that playlist.')
    } finally {
      setSaving(false)
    }
  }

  const sortedPlaylists = useMemo(() => {
    const list = [...playlists]
    if (SORT_MODES[sortIdx] === 'Alphabetical (A–Z)') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return list
  }, [playlists, sortIdx])

  const showPlaylists = filter === 'all' || filter === 'playlists'
  const showLiked = filter === 'all' || filter === 'liked'
  const showArtists = filter === 'all' || filter === 'artists'

  const collectionCount =
    (showLiked ? 1 : 0) + (showPlaylists ? sortedPlaylists.length : 0) + (showArtists ? followedArtists.length : 0)

  return (
    <MobilePage>
      <header className="sgm-header sgm-header--column">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Link to="/profile" className="sgm-avatar" aria-label="Open profile" style={{ width: 32, height: 32 }}>
              S
            </Link>
            <h1 className="sgm-page-title" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Your Library
            </h1>
          </div>
          <button
            type="button"
            className="sgm-iconbtn"
            onClick={openCreate}
            aria-label="Create playlist"
          >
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
      </header>

      <div className="sgm-section__head" style={{ paddingTop: 0 }}>
        <button
          type="button"
          className="sgm-section__cta"
          onClick={() => setSortIdx((i) => (i + 1) % SORT_MODES.length)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>swap_vert</span>
          {SORT_MODES[sortIdx]}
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
                <span
                  className="sgm-row__art"
                  style={{ background: 'var(--sgm-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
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
                  <button type="button" className="sgm-section__cta" onClick={openCreate}>
                    Create
                  </button>
                }
              />
              {sortedPlaylists.length === 0 ? (
                <EmptyCard
                  icon="queue_music"
                  title="No playlists yet"
                  message="Create your first playlist to start collecting tracks."
                  action={<button type="button" className="sgm-cta" onClick={openCreate}>Create playlist</button>}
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

          {showArtists && followedArtists.length > 0 && (
            <section className="sgm-section">
              <SectionHead title="Artists" />
              <div className="sgm-list">
                {followedArtists.map((a) => (
                  <Link key={a.providerId} to={`/artist/${a.providerId}`} className="sgm-row">
                    <span className="sgm-row__art" style={{ borderRadius: 999 }}>
                      <Artwork src={a.artwork} alt={a.name} className="w-full h-full" rounded="rounded-full" icon="person" />
                    </span>
                    <span className="sgm-row__body">
                      <span className="sgm-row__title">{a.name}</span>
                      <span className="sgm-row__sub">Artist</span>
                    </span>
                    <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {showLiked && likedSongs.length > 0 && (
            <section className="sgm-section">
              <SectionHead
                title="Liked songs"
                action={
                  <button type="button" className="sgm-section__cta" onClick={() => playQueue(likedSongs, 0)}>
                    Play all
                  </button>
                }
              />
              <div className="sgm-list">
                {likedSongs.slice(0, 5).map((track, i) => (
                  <button
                    key={track.id}
                    type="button"
                    className="sgm-row"
                    onClick={() => playQueue(likedSongs, i)}
                  >
                    <span className="sgm-row__art">
                      <Artwork src={track.artwork} mirrors={track.mirrors} alt={track.title} className="w-full h-full" rounded="rounded-none" />
                    </span>
                    <span className="sgm-row__body">
                      <span className="sgm-row__title">{track.title}</span>
                      <span className="sgm-row__sub">{track.artist}</span>
                    </span>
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
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 70,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreating(false)
          }}
        >
          <form
            onSubmit={submitCreate}
            style={{
              width: '100%',
              maxWidth: 430,
              background: 'var(--sgm-card)',
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              padding: '16px var(--sgm-page-margin) calc(16px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <h2 className="sgm-section__title" style={{ margin: 0 }}>Create playlist</h2>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name"
              aria-label="Playlist name"
              style={{
                width: '100%',
                borderRadius: 12,
                background: 'var(--sgm-surface)',
                border: '1px solid var(--sgm-outline)',
                color: 'var(--sgm-text)',
                padding: '10px 12px',
                fontSize: 14,
                fontFamily: 'var(--sgm-body)',
                outline: 'none',
              }}
            />
            {createError && (
              <p role="alert" style={{ margin: 0, fontSize: 12, color: 'var(--sgm-danger)' }}>{createError}</p>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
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
