import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { endpoints } from '../../lib/api'
import { secondsToTime } from '../../lib/format'
import { useUiStore } from '../../store/uiStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { MobilePage, SectionHead, TrackRowMobile, RowSkeleton } from '../../components/mobile/MobileUI'

const TRENDING_TERMS = ['Arijit Singh', 'Bollywood new song', 'Punjabi song', 'Hindi romantic', 'Shreya Ghoshal', 'Hindi lofi']
const CATEGORIES = [
  { name: 'Bollywood', query: 'bollywood new song 2024', image: '/images/cat-bollywood.jpg' },
  { name: 'Punjabi', query: 'punjabi song 2024', image: '/images/cat-punjabi.jpg' },
  { name: 'Hindi Lo-Fi', query: 'hindi lofi song', image: '/images/cat-lofi.jpg' },
  { name: 'Romantic', query: 'hindi romantic song', image: '/images/cat-romantic.jpg' },
]

/** Stitch mobile Search — real provider search with debounce + stale guard. */
export default function MobileSearch() {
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

  // Subscribe to the array itself, not just the `isLiked` function reference.
  // Selecting only the function never re-renders, because that reference is
  // stable across likes — so the heart icon appeared stuck on "Like".
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const isLiked = useCallback(
    (id) => likedSongs.some((t) => t.id === id),
    [likedSongs]
  )
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playQueue = usePlayerStore((s) => s.playQueue)

  const requestRef = useRef(0)
  const debounceRef = useRef(null)

  const runSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (!trimmed) return
    const requestId = ++requestRef.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    try {
      const { data } = await endpoints.search(trimmed, 'tracks')
      if (requestId !== requestRef.current) return
      setTracks(data.tracks || [])
    } catch {
      if (requestId !== requestRef.current) return
      setTracks([])
      setFailed(true)
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }, [])

  const scheduleSearch = useCallback(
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

  const clearSearch = () => {
    window.clearTimeout(debounceRef.current)
    requestRef.current += 1
    setTerm('')
    setTracks([])
    setSearched(false)
    setFailed(false)
    setLoading(false)
    setParams({})
  }

  return (
    <MobilePage>
      <header className="sgm-header sgm-header--column">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h1 className="sgm-page-title">Search</h1>
          <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 28, height: 28, fontSize: 14 }}>S</span>
        </div>

        <form className="sgm-searchbar" role="search" onSubmit={submit}>
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input
            type="search"
            value={term}
            aria-label="Search songs, artists, albums, or moods"
            placeholder="Songs, artists, or moods..."
            onChange={(e) => {
              const v = e.target.value
              setTerm(v)
              if (v.trim().length >= 2) scheduleSearch(v)
              else if (!v.trim()) {
                requestRef.current += 1
                setTracks([])
                setSearched(false)
                setFailed(false)
                setLoading(false)
              }
            }}
          />
          {term ? (
            <button type="button" className="sgm-searchbar__clear" onClick={clearSearch} aria-label="Clear search">
              <span className="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          ) : null}
        </form>
      </header>

      {loading && <RowSkeleton count={4} />}

      {!loading && searched && tracks.length === 0 && (
        <div className="sgm-empty">
          <div className="sgm-empty__icon"><span className="material-symbols-outlined">search_off</span></div>
          <h3 className="sgm-empty__title">{failed ? 'Search unavailable' : 'No results'}</h3>
          <p className="sgm-empty__text">
            {failed
              ? 'Could not reach the music provider. Please try again.'
              : `Nothing matched “${term}”. Try a different song, artist, or genre.`}
          </p>
          <button type="button" className="sgm-cta" onClick={() => runSearch(term)}>Try again</button>
        </div>
      )}

      {!loading && tracks.length > 0 && (
        <section className="sgm-section">
          <SectionHead title="Songs" />
          <div className="sgm-list">
            {tracks.map((track, i) => (
              <TrackRowMobile
                key={track.id}
                title={track.title}
                subtitle={track.artist}
                artwork={track.artwork}
                mirrors={track.mirrors}
                duration={track.duration ? secondsToTime(track.duration) : undefined}
                onPress={() => playQueue(tracks, i)}
                trailing={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleLike(track).catch(() => {})
                    }}
                    aria-label={isLiked(track.id) ? 'Unlike' : 'Like'}
                    style={{
                      width: 36,
                      height: 36,
                      border: 0,
                      background: 'transparent',
                      color: isLiked(track.id) ? 'var(--sgm-primary)' : 'var(--sgm-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 20, fontVariationSettings: isLiked(track.id) ? "'FILL' 1" : "'FILL' 0" }}
                    >
                      favorite
                    </span>
                  </button>
                }
              />
            ))}
          </div>
        </section>
      )}

      {!searched && (
        <>
          {history.length > 0 && (
            <section className="sgm-section">
              <SectionHead
                title="Recent searches"
                action={<button type="button" className="sgm-section__cta" onClick={clearHistory}>Clear</button>}
              />
              <div className="sgm-pills">
                {history.map((h) => (
                  <button key={h} type="button" className="sgm-pill" onClick={() => quickSearch(h)}>
                    {h}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="sgm-section">
            <SectionHead
              title="Trending searches"
              action={<span className="sgm-section__cta sgm-section__cta--accent">Live</span>}
            />
            <div className="sgm-pills">
              {TRENDING_TERMS.map((t) => (
                <button key={t} type="button" className="sgm-pill" onClick={() => quickSearch(t)}>
                  {t}
                </button>
              ))}
            </div>
          </section>

          <section className="sgm-section">
            <SectionHead title="Browse categories" />
            <div className="sgm-browse">
              {CATEGORIES.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className="sgm-browse__tile"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(c.query)}`)}
                >
                  <span className="sgm-browse__name">{c.name}</span>
                  <img src={c.image} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </MobilePage>
  )
}
