import { useEffect, useState } from 'react'
import { endpoints } from '../../lib/api'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import './addSongsModal.css'

/**
 * Search-and-add dialog for a user playlist. Results come from the same fast
 * provider search; the selected track's metadata is sent with the add request
 * so unplayed YouTube tracks can be inserted immediately.
 */
export default function AddSongsModal({ open, playlistId, playlistName, onClose, onAdded }) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [addedIds, setAddedIds] = useState(() => new Set())

  useEffect(() => {
    if (!open) return
    setTerm('')
    setResults([])
    setError('')
    setBusyId('')
    setAddedIds(new Set())
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const trimmed = term.trim()
    if (trimmed.length < 2) {
      setResults([])
      setLoading(false)
      setError('')
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    const timer = window.setTimeout(() => {
      endpoints
        .search(trimmed, 'tracks', 'youtube', { limit: 20 })
        .then(({ data }) => {
          if (alive) setResults(data.tracks || [])
        })
        .catch((err) => {
          if (alive) setError(err.message || 'Could not search right now.')
        })
        .finally(() => {
          if (alive) setLoading(false)
        })
    }, 280)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [term, open])

  if (!open) return null

  const add = async (track) => {
    if (!playlistId || busyId || addedIds.has(track.id)) return
    setBusyId(track.id)
    setError('')
    try {
      await endpoints.addTracks(playlistId, [track.id], [track])
      setAddedIds((prev) => new Set(prev).add(track.id))
      onAdded?.()
    } catch (err) {
      setError(err.message || 'Could not add that track.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Add songs${playlistName ? ` to ${playlistName}` : ''}`}
      className="sg-addsongs__backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div className="sg-addsongs">
        <header className="sg-addsongs__head">
          <div>
            <h2 className="sg-addsongs__title">Add songs</h2>
            {playlistName && <p className="sg-addsongs__sub">{playlistName}</p>}
          </div>
          <button type="button" className="sg-addsongs__close" onClick={onClose} aria-label="Close">
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </header>

        <label className="sg-addsongs__search">
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input
            type="search"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search for a song or artist"
            aria-label="Search songs to add"
          />
          {loading && <Spinner size={16} />}
        </label>

        {error && <p className="sg-addsongs__error" role="alert">{error}</p>}

        <div className="sg-addsongs__list">
          {!term.trim() && (
            <p className="sg-addsongs__hint">Search for a song and add it straight to this playlist.</p>
          )}
          {term.trim() && !loading && results.length === 0 && !error && (
            <p className="sg-addsongs__hint">No songs found for “{term.trim()}”.</p>
          )}
          {results.map((track) => {
            const added = addedIds.has(track.id)
            return (
              <div key={track.id} className="sg-addsongs__row">
                <Artwork
                  src={track.artwork}
                  mirrors={track.mirrors}
                  alt={track.title}
                  className="sg-addsongs__art"
                  rounded="rounded-none"
                />
                <div className="sg-addsongs__meta">
                  <p className="sg-addsongs__name">{track.title}</p>
                  <p className="sg-addsongs__artist">{track.artist}</p>
                </div>
                <button
                  type="button"
                  className={`sg-addsongs__add ${added ? 'is-added' : ''}`}
                  onClick={() => add(track)}
                  disabled={added || Boolean(busyId)}
                >
                  {busyId === track.id ? (
                    <Spinner size={14} />
                  ) : added ? (
                    <span className="material-symbols-outlined" aria-hidden="true">check</span>
                  ) : (
                    'Add'
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
