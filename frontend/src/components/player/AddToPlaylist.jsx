import { useEffect, useRef, useState } from 'react'
import { endpoints } from '../../lib/api'
import Spinner from '../ui/Spinner'
import './addToPlaylist.css'

/**
 * Small playlist picker used by the player bar and full-screen player.
 * Adding sends the track metadata so a search result can be added before it has
 * ever been played/cached on the server.
 */
export default function AddToPlaylist({
  track,
  buttonClassName = 'sgp-action sgp-action--icon',
  showLabel = false,
  label = 'Add to playlist',
  panelAlign = 'right',
}) {
  const [open, setOpen] = useState(false)
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [added, setAdded] = useState('')
  const [error, setError] = useState('')
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    let alive = true
    setLoading(true)
    setError('')
    setAdded('')
    endpoints
      .playlists()
      .then(({ data }) => {
        if (alive) setPlaylists(data.playlists || [])
      })
      .catch((err) => {
        if (alive) setError(err.message || 'Could not load playlists')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [open])

  const addTo = async (playlist) => {
    if (!track || busy) return
    setBusy(playlist.id)
    setError('')
    try {
      await endpoints.addTracks(playlist.id, [track.id], [track])
      setAdded(playlist.id)
      window.setTimeout(() => setOpen(false), 900)
    } catch (err) {
      setError(err.message || 'Could not add this track')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="sgp-addpl" ref={boxRef}>
      <button
        type="button"
        className={buttonClassName}
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        disabled={!track}
      >
        <span className="material-symbols-outlined" aria-hidden="true">playlist_add</span>
        {showLabel && <span>{label}</span>}
      </button>

      {open && track && (
        <div
          className={`sgp-addpl__panel sgp-addpl__panel--${panelAlign}`}
          role="menu"
          aria-label="Choose a playlist"
        >
          <p className="sgp-addpl__title">Add to playlist</p>

          {loading && (
            <div className="sgp-addpl__state">
              <Spinner size={16} /> Loading playlists…
            </div>
          )}

          {!loading && error && <p className="sgp-addpl__state sgp-addpl__state--error">{error}</p>}

          {!loading && !error && playlists.length === 0 && (
            <p className="sgp-addpl__state">No playlists yet. Create one from your library.</p>
          )}

          {!loading &&
            !error &&
            playlists.map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                className="sgp-addpl__item"
                onClick={() => addTo(playlist)}
                disabled={Boolean(busy)}
                role="menuitem"
              >
                <span className="sgp-addpl__name">{playlist.name}</span>
                {added === playlist.id ? (
                  <span className="material-symbols-outlined sgp-addpl__check" aria-hidden="true">check</span>
                ) : busy === playlist.id ? (
                  <Spinner size={14} />
                ) : (
                  <span className="sgp-addpl__count">{playlist.trackCount || 0}</span>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
