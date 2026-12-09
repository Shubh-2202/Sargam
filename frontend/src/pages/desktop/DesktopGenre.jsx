import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { DISCOVERY_CATEGORIES } from '../../lib/categories'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { SectionHead, TrackListRow, TrackListHead, DesktopEmpty } from '../../components/desktop/DesktopUI'

const EXTRA = {
  'on-repeat': { id: 'on-repeat', title: 'On Repeat' },
  recommended: { id: 'recommended', title: 'Recommended for you' },
}

function metaFor(id) {
  return DISCOVERY_CATEGORIES.find((c) => c.id === id) || EXTRA[id] || { id, title: id }
}

/** Full curated genre page (all 20 tracks), opened from Show all. */
export default function DesktopGenre() {
  const { id } = useParams()
  const navigate = useNavigate()
  const meta = metaFor(id)
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    endpoints
      .curated(id, { limit: 20 })
      .then(({ data }) => {
        if (alive) setTracks(data.tracks || [])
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
  }, [id])

  const playGenre = (_tracks, index) => {
    const track = tracks[index]
    if (!track) return
    playQueue(tracks, index, { matchLanguage: true })
  }

  const shuffle = () => {
    if (!tracks.length) return
    const copy = [...tracks]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playQueue(copy, 0, { matchLanguage: true })
  }

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <p className="sgd-hero__label">Collection</p>
          <h1 className="sgd-page-title" style={{ margin: 0 }}>{meta.title}</h1>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--d-muted)' }}>
            {tracks.length} songs · rotated hourly
          </p>
        </div>
        {tracks.length > 0 && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="sgd-btn sgd-btn--primary" onClick={() => playQueue(tracks, 0, { matchLanguage: true })}>
              <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>
              Play
            </button>
            <button type="button" className="sgd-btn sgd-btn--secondary" onClick={shuffle}>
              <span className="material-symbols-outlined" aria-hidden="true">shuffle</span>
              Shuffle
            </button>
          </div>
        )}
      </header>

      {loading ? (
        <DesktopEmpty icon="hourglass_top" title={`Loading ${meta.title}`} />
      ) : error ? (
        <DesktopEmpty icon="cloud_off" title="Could not load this collection" message={error} />
      ) : tracks.length === 0 ? (
        <DesktopEmpty icon="music_off" title="No tracks available" />
      ) : (
        <section className="sgd-section">
          <SectionHead title="Tracks" />
          <div className="sgd-tracks">
            <TrackListHead />
            {tracks.map((track, i) => (
              <TrackListRow
                key={`${track.id}-${i}`}
                track={track}
                index={i}
                tracks={tracks}
                currentId={currentId}
                liked={likedSongs.some((t) => t.id === track.id)}
                onPlay={playGenre}
                onLike={toggleLike}
              />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
