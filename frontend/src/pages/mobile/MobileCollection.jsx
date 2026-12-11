import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { readImageFile } from '../../lib/image'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { secondsToTime } from '../../lib/format'
import Artwork from '../../components/ui/Artwork'
import Spinner from '../../components/ui/Spinner'
import AddSongsModal from '../../components/playlist/AddSongsModal'
import CoverThemesModal from '../../components/playlist/CoverThemesModal'
import { MobilePage, TrackRowMobile, RowSkeleton } from '../../components/mobile/MobileUI'

/**
 * Mobile playlist / album detail.
 *
 * `kind="playlist"` reads the authenticated user's playlist (the API only
 * returns playlists you own) and enables rename/delete. `kind="album"` reads
 * Audius metadata and is read-only.
 */
export default function MobileCollection({ kind = 'playlist' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [coverBusy, setCoverBusy] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [removeError, setRemoveError] = useState('')
  const [themesOpen, setThemesOpen] = useState(false)
  const coverInputRef = useRef(null)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  const load = () => {
    let alive = true
    setLoading(true)
    setError('')
    const req = kind === 'album' ? endpoints.playlistMeta(id) : endpoints.playlist(id)
    req
      .then(({ data: payload }) => {
        if (alive) setData(payload.playlist)
      })
      .catch((err) => {
        if (alive) setError(err.message || 'Could not load this collection.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }

  useEffect(load, [id, kind])

  const refresh = () => {
    endpoints
      .playlist(id)
      .then(({ data: payload }) => setData(payload.playlist))
      .catch(() => {})
  }

  const removeTrack = async (track) => {
    setRemoveError('')
    try {
      const { data: payload } = await endpoints.removeTrack(id, track.id)
      if (payload?.playlist) setData(payload.playlist)
      else refresh()
    } catch (err) {
      setRemoveError(err.message || 'Could not remove the song')
    }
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

  const tracks = data?.tracks || []
  const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0)

  const playShuffled = () => {
    if (!tracks.length) return
    const copy = [...tracks]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0)
  }

  const openRename = () => {
    setRenameValue(data?.name || '')
    setMenuOpen(false)
    setRenaming(true)
  }

  const submitRename = async (e) => {
    e.preventDefault()
    const name = renameValue.trim()
    if (!name || saving) return
    setSaving(true)
    try {
      const { data: payload } = await endpoints.updatePlaylist(id, { name })
      setData(payload.playlist)
      setRenaming(false)
    } catch (err) {
      setError(err.message || 'Could not rename this playlist.')
    } finally {
      setSaving(false)
    }
  }

  const submitDelete = async () => {
    if (saving) return
    setSaving(true)
    try {
      await endpoints.deletePlaylist(id)
      navigate('/library', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not delete this playlist.')
      setSaving(false)
      setConfirmDelete(false)
    }
  }

  const ownerLabel =
    kind === 'album'
      ? data?.owner || data?.artist || 'SARGAM'
      : data?.owner && user && String(data.owner) === String(user.id)
        ? 'You'
        : user?.name || 'You'

  if (loading) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <span className="sgm-page-title">Loading…</span>
          <span style={{ width: 40 }} aria-hidden="true" />
        </header>
        <RowSkeleton count={5} />
      </MobilePage>
    )
  }

  if (error || !data) {
    return (
      <MobilePage>
        <header className="sgm-header">
          <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <span className="sgm-page-title">{kind === 'album' ? 'Album' : 'Playlist'}</span>
          <span style={{ width: 40 }} aria-hidden="true" />
        </header>
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">error</span></div>
          <h3 className="sgm-empty__title">Could not load this {kind}</h3>
          <p className="sgm-empty__text">{error || 'Please try again.'}</p>
          <button type="button" className="sgm-cta" onClick={() => navigate('/library')}>Back to library</button>
        </div>
      </MobilePage>
    )
  }

  return (
    <MobilePage className="sgm-detail">
      <header className="sgm-header">
        <button type="button" className="sgm-iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <span className="sgm-page-title">{kind === 'album' ? 'Album' : 'Playlist'}</span>
        {kind === 'playlist' ? (
          <button
            type="button"
            className="sgm-iconbtn"
            onClick={() => setMenuOpen(true)}
            aria-label="Playlist options"
            aria-haspopup="dialog"
          >
            <span className="material-symbols-outlined">more_horiz</span>
          </button>
        ) : (
          <span style={{ width: 40 }} aria-hidden="true" />
        )}
      </header>

      <section className="sgm-detail__hero">
        <div className="sgm-detail__art" style={{ position: 'relative' }}>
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
                aria-label="Change playlist cover"
                style={{
                  position: 'absolute',
                  right: 8,
                  bottom: 8,
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'rgba(9,9,9,0.78)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {coverBusy ? (
                  <Spinner light size={16} />
                ) : (
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>photo_camera</span>
                )}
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
        <h1 className="sgm-detail__title">{data.name}</h1>
        <p className="sgm-detail__meta">
          {ownerLabel} · {tracks.length} songs
          {tracks.length ? ` · ${Math.floor(totalSeconds / 60)} min` : ''}
          {kind === 'album' && data.isAlbum ? ' · Album' : ''}
        </p>
        {data.description && <p className="sgm-detail__desc">{data.description}</p>}
        {coverError && (
          <p role="alert" className="sgm-empty__text" style={{ color: 'var(--sgm-danger)', margin: 0 }}>
            {coverError}
          </p>
        )}

        <div className="sgm-detail__actions">
          {tracks.length > 0 && (
            <>
              <button type="button" className="sgm-cta" onClick={() => playQueue(tracks, 0)}>
                <span className="material-symbols-outlined" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                Play
              </button>
              <button type="button" className="sgm-cta sgm-cta--outline" onClick={playShuffled}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>shuffle</span>
                Shuffle
              </button>
            </>
          )}
          {kind === 'playlist' && (
            <button type="button" className="sgm-cta sgm-cta--outline" onClick={() => setAddOpen(true)}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>playlist_add</span>
              Add songs
            </button>
          )}
        </div>
      </section>

      {error && (
        <p role="alert" className="sgm-empty__text" style={{ color: 'var(--sgm-danger)', padding: '0 var(--sgm-page-margin)' }}>
          {error}
        </p>
      )}

      {tracks.length === 0 ? (
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">queue_music</span></div>
          <h3 className="sgm-empty__title">This {kind} is empty</h3>
          <p className="sgm-empty__text">
            {kind === 'playlist'
              ? 'Add songs from Search to bring this playlist to life.'
              : 'No playable tracks are available for this release.'}
          </p>
          {kind === 'playlist' && (
            <button type="button" className="sgm-cta" onClick={() => setAddOpen(true)}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>playlist_add</span>
              Find songs
            </button>
          )}
        </div>
      ) : (
        <section className="sgm-section">
          <div className="sgm-section__head">
            <h2 className="sgm-section__title">Tracks</h2>
            <span className="sgm-row__time">{tracks.length} songs</span>
          </div>
          {removeError && (
            <p role="alert" className="sgm-empty__text" style={{ color: 'var(--sgm-danger)', margin: 0 }}>
              {removeError}
            </p>
          )}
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
                    <>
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
                      {kind === 'playlist' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeTrack(track)
                          }}
                          aria-label={`Remove ${track.title} from playlist`}
                          style={{
                            width: 36,
                            height: 36,
                            border: 0,
                            background: 'transparent',
                            color: 'var(--sgm-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>close</span>
                        </button>
                      )}
                    </>
                  }
                />
              )
            })}
          </div>
        </section>
      )}

      {menuOpen && (
        <div
          className="sgm-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Playlist options"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <div className="sgm-sheet">
            <span className="sgm-sheet__grab" aria-hidden="true" />
            <p className="sgm-sheet__title">{data.name}</p>
            <button type="button" className="sgm-sheet__row" onClick={openRename}>
              <span className="material-symbols-outlined">edit</span>
              Rename playlist
            </button>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); setThemesOpen(true) }}
            >
              <span className="material-symbols-outlined">palette</span>
              Cover themes
            </button>
            <button
              type="button"
              className="sgm-sheet__row"
              onClick={() => { setMenuOpen(false); setAddOpen(true) }}
            >
              <span className="material-symbols-outlined">add</span>
              Add songs
            </button>
            <button
              type="button"
              className="sgm-sheet__row sgm-sheet__row--danger"
              onClick={() => { setMenuOpen(false); setConfirmDelete(true) }}
            >
              <span className="material-symbols-outlined">delete</span>
              Delete playlist
            </button>
          </div>
        </div>
      )}

      {renaming && (
        <div
          className="sgm-sheet-backdrop sgm-sheet-backdrop--center"
          role="dialog"
          aria-modal="true"
          aria-label="Rename playlist"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRenaming(false)
          }}
        >
          <form className="sgm-sheet sgm-sheet--center" onSubmit={submitRename}>
            <p className="sgm-sheet__title">Rename playlist</p>
            <label className="sgm-field">
              <span className="sgm-field__label">Playlist name</span>
              <input
                autoFocus
                className="sgm-input"
                value={renameValue}
                maxLength={80}
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </label>
            <div className="sgm-sheet__actions">
              <button type="button" className="sgm-cta sgm-cta--outline" onClick={() => setRenaming(false)}>Cancel</button>
              <button type="submit" className="sgm-cta" disabled={saving || !renameValue.trim()}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div
          className="sgm-sheet-backdrop sgm-sheet-backdrop--center"
          role="dialog"
          aria-modal="true"
          aria-label="Delete playlist"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDelete(false)
          }}
        >
          <div className="sgm-sheet sgm-sheet--center">
            <p className="sgm-sheet__title">Delete “{data.name}”?</p>
            <p className="sgm-empty__text" style={{ margin: 0 }}>
              This removes the playlist permanently. Your liked songs stay untouched.
            </p>
            <div className="sgm-sheet__actions">
              <button type="button" className="sgm-cta sgm-cta--outline" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button type="button" className="sgm-cta sgm-cta--danger" onClick={submitDelete} disabled={saving}>
                {saving ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {kind === 'playlist' && (
        <>
          <AddSongsModal
            open={addOpen}
            playlistId={data.id}
            playlistName={data.name}
            onClose={() => setAddOpen(false)}
            onAdded={refresh}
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
    </MobilePage>
  )
}
