import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { useUiStore } from '../../store/uiStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import {
  SectionHead,
  TrackListRow,
  TrackListHead,
  CardSkeletonGrid,
  DesktopEmpty,
} from '../../components/desktop/DesktopUI'

const CATEGORIES = [
  { name: 'Bollywood', query: 'bollywood new song 2024', image: '/images/cat-bollywood.jpg' },
  { name: 'Punjabi', query: 'punjabi song 2024', image: '/images/cat-punjabi.jpg' },
  { name: 'Hindi Lo-Fi', query: 'hindi lofi song', image: '/images/cat-lofi.jpg' },
  { name: 'Romantic', query: 'hindi romantic song', image: '/images/cat-romantic.jpg' },
]

const TRENDING_TERMS = [
  'Arijit Singh',
  'Bollywood new song',
  'Punjabi song',
  'Hindi romantic',
  'Shreya Ghoshal',
  'Hindi lofi',
]

export default function DesktopSearch() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const initial = params.get('q') || ''

  const [term, setTerm] = useState(initial)
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [failed, setFailed] = useState(false)

  const history = useUiStore((s) => s.searchHistory)
  const pushSearch = useUiStore((s) => s.pushSearch)
  const clearHistory = useUiStore((s) => s.clearSearchHistory)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const currentId = usePlayerStore((s) => s.current?.id)

  const requestRef = useRef(0)
  const debounceRef = useRef(null)

  const runSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (!trimmed) return
    const id = ++requestRef.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    try {
      const { data } = await endpoints.search(trimmed, 'tracks')
      if (id !== requestRef.current) return
      setTracks(data.tracks || [])
    } catch {
      if (id !== requestRef.current) return
      setTracks([])
      setFailed(true)
    } finally {
      if (id === requestRef.current) setLoading(false)
    }
  }, [])

  const schedule = useCallback(
    (q) => {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = window.setTimeout(() => runSearch(q), 400)
    },
    [runSearch]
  )

  useEffect(() => () => window.clearTimeout(debounceRef.current), [])

  useEffect(() => {
    if (initial) {
      setTerm(initial)
      runSearch(initial)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial])

  const submit = (e) => {
    e.preventDefault()
    const q = term.trim()
    if (!q) return
    window.clearTimeout(debounceRef.current)
    pushSearch(q)
    setParams({ q })
  }

  const quickSearch = (q) => {
    window.clearTimeout(debounceRef.current)
    setTerm(q)
    pushSearch(q)
    setParams({ q })
  }

  return (
    <>
      <h1 className="sgd-page-title">Search</h1>

      <form onSubmit={submit} style={{ maxWidth: 640 }}>
        <label className="sgd-search" style={{ width: '100%' }}>
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input
            type="search"
            value={term}
            aria-label="Search songs, artists, albums or playlists"
            placeholder="What do you want to listen to?"
            onChange={(e) => {
              const v = e.target.value
              setTerm(v)
              if (v.trim().length >= 2) schedule(v)
              else if (!v.trim()) {
                requestRef.current += 1
                setTracks([])
                setSearched(false)
                setFailed(false)
                setLoading(false)
              }
            }}
          />
        </label>
      </form>

      {loading && <CardSkeletonGrid count={4} />}

      {!loading && searched && tracks.length === 0 && (
        <DesktopEmpty
          icon={failed ? 'cloud_off' : 'search_off'}
          title={failed ? 'Search unavailable' : 'No results'}
          message={
            failed
              ? 'Could not reach the music provider. Please try again.'
              : `Nothing matched “${term}”. Try a different song, artist, or genre.`
          }
          action={
            <button type="button" className="sgd-btn sgd-btn--secondary" onClick={() => runSearch(term)}>
              Try again
            </button>
          }
        />
      )}

      {!loading && tracks.length > 0 && (
        <section className="sgd-section">
          <SectionHead title="Songs" />
          <div className="sgd-tracks">
            <TrackListHead />
            {tracks.map((track, i) => (
              <TrackListRow
                key={track.id}
                track={track}
                index={i}
                tracks={tracks}
                currentId={currentId}
                liked={likedSongs.some((t) => t.id === track.id)}
                onPlay={playQueue}
                onLike={toggleLike}
              />
            ))}
          </div>
        </section>
      )}

      {!searched && (
        <>
          {history.length > 0 && (
            <section className="sgd-section">
              <SectionHead
                title="Recent searches"
                action={
                  <button type="button" className="sgd-section__cta" onClick={clearHistory}>
                    Clear
                  </button>
                }
              />
              <div className="sgd-chips" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
                {history.map((h) => (
                  <button key={h} type="button" className="sgd-chip" onClick={() => quickSearch(h)}>
                    {h}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="sgd-section">
            <SectionHead title="Trending searches" />
            <div className="sgd-chips" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
              {TRENDING_TERMS.map((t) => (
                <button key={t} type="button" className="sgd-chip" onClick={() => quickSearch(t)}>
                  {t}
                </button>
              ))}
            </div>
          </section>

          <section className="sgd-section">
            <SectionHead title="Browse all" />
            <div className="sgd-cats">
              {CATEGORIES.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className="sgd-cat"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(c.query)}`)}
                >
                  {c.name}
                  <img src={c.image} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  )
}
