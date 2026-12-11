import { useEffect, useRef, useState } from 'react'
import { endpoints } from '../../lib/api'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../ui/Artwork'
import Spinner from '../ui/Spinner'
import './addToPlaylist.css'

/**
 * Search-and-add picker for the playback queue. Opens from any queue surface
 * and appends the chosen tracks to the live queue (never replaces playback).
 * Reuses the playlist picker's popover styling so it fits every queue panel.
 */
export default function AddToQueue({
  buttonClassName = 'sgn-queue__add',
  showLabel = false,
  label = 'Add songs',
  panelAlign = 'right',
}) {
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(() => new Set())
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setTerm('')
    setResults([])
    setAdded(new Set())
    setError('')
  }, [open])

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
        .search(trimmed, 'tracks', 'youtube', { limit: 15 })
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

  const add = (track) => {
    addToQueue(track)
    setAdded((prev) => new Set(prev).add(track.id))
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
      >
        <span className="material-symbols-outlined" aria-hidden="true">playlist_add</span>
        {showLabel && <span>{label}</span>}
      </button>

      {open && (
        <div
          className={`sgp-addpl__panel sgp-addpl__panel--${panelAlign}`}
          role="menu"
          aria-label="Add songs to queue"
          style={{ width: 320 }}
        >
          <p className="sgp-addpl__title">Add to queue</p>

          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search songs to add"
            aria-label="Search songs to add to the queue"
            autoFocus
            style={{
              width: '100%',
              margin: '0 0 8px',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid #2f2f2f',
              background: '#111',
              color: '#fff',
              fontSize: 13,
              outline: 'none',
            }}
          />

          {loading && (
            <div className="sgp-addpl__state">
              <Spinner size={16} /> Searching…
            </div>
          )}

          {!loading && error && <p className="sgp-addpl__state sgp-addpl__state--error">{error}</p>}

          {!loading && !error && term.trim().length >= 2 && results.length === 0 && (
            <p className="sgp-addpl__state">No songs found.</p>
          )}

          <div style={{ maxHeight: 260, overflowY: 'auto' }}>
            {!loading &&
              !error &&
              results.map((track) => {
                const isAdded = added.has(track.id)
                return (
                  <button
                    key={track.id}
                    type="button"
                    className="sgp-addpl__item"
                    onClick={() => add(track)}
                    disabled={isAdded}
                    role="menuitem"
                  >
                    <Artwork
                      src={track.artwork}
                      mirrors={track.mirrors}
                      alt=""
                      className="w-8 h-8 shrink-0"
                      rounded="rounded-sm"
                    />
                    <span className="sgp-addpl__name">
                      {track.title}
                      <span style={{ display: 'block', fontSize: 11, color: '#9b9b9b', fontWeight: 400 }}>
                        {track.artist}
                      </span>
                    </span>
                    {isAdded ? (
                      <span className="material-symbols-outlined sgp-addpl__check" aria-hidden="true">check</span>
                    ) : (
                      <span className="material-symbols-outlined" aria-hidden="true">add</span>
                    )}
                  </button>
                )
              })}
          </div>
        </div>
      )}
    </div>
  )
}
