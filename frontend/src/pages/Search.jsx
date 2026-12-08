import { useEffect, useState, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { endpoints } from '../lib/api'
import { useUiStore } from '../store/uiStore'
import { useLibraryStore } from '../store/libraryStore'
import TrackRow from '../components/ui/TrackRow'
import { Skeleton } from '../components/ui/States'

const TRENDING_TERMS = ['Arijit Singh', 'Bollywood new song', 'Punjabi song', 'Hindi romantic', 'Shreya Ghoshal', 'Hindi lofi']
const GENRES = [
  { name: 'Bollywood', query: 'bollywood new song 2024' },
  { name: 'Hindi', query: 'new hindi song 2024' },
  { name: 'Punjabi', query: 'punjabi song 2024' },
  { name: 'Romantic', query: 'hindi romantic song' },
  { name: 'Lo-Fi', query: 'hindi lofi song' },
  { name: 'New Releases', query: 'new hindi song 2024' },
]

export default function Search() {
  const [params, setParams] = useSearchParams()
  const initial = params.get('q') || ''
  const [term, setTerm] = useState(initial)
  const [results, setResults] = useState({ tracks: [], artists: [], playlists: [] })
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [failed, setFailed] = useState(false)

  const history = useUiStore((s) => s.searchHistory)
  const pushSearch = useUiStore((s) => s.pushSearch)
  const clearHistory = useUiStore((s) => s.clearSearchHistory)
  const isLiked = useLibraryStore((s) => s.isLiked)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  // Only the newest request may write results. Without this, typing quickly
  // let an older (slower) response overwrite the current query's results.
  const requestRef = useRef(0)
  const debounceRef = useRef(null)

  const runSearch = useCallback(async (q) => {
    if (!q.trim()) return
    const requestId = ++requestRef.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    try {
      const { data } = await endpoints.search(q.trim())
      if (requestId !== requestRef.current) return
      setResults({ tracks: data.tracks, artists: data.artists, playlists: data.playlists })
    } catch {
      if (requestId !== requestRef.current) return
      setResults({ tracks: [], artists: [], playlists: [] })
      setFailed(true)
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }, [])

  // Debounced typing: the provider is slow enough that firing on every
  // keystroke queued up six multi-second requests for one word.
  const scheduleSearch = useCallback(
    (q) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => runSearch(q), 400)
    },
    [runSearch]
  )

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
  }, [])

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
    if (debounceRef.current) clearTimeout(debounceRef.current)
    pushSearch(q)
    setParams({ q })
  }

  const quickSearch = (q) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setTerm(q)
    pushSearch(q)
    setParams({ q })
  }

  const hasResults =
    results.tracks.length || results.artists.length || results.playlists.length

  return (
    <div className="p-gutter-lg flex flex-col gap-gutter-lg">
      <form onSubmit={submit} className="flex flex-col gap-gutter-md">
        <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface">Search</h1>
        <label className="relative flex items-center w-full max-w-xl">
          <span className="material-symbols-outlined absolute left-gutter-md text-on-surface-muted text-title-md">search</span>
          <input
            autoFocus
            type="search"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              const v = e.target.value.trim()
              if (v.length >= 2) scheduleSearch(v)
              else if (v.length === 0) {
                if (debounceRef.current) clearTimeout(debounceRef.current)
                requestRef.current += 1
                setLoading(false)
                setSearched(false)
                setFailed(false)
                setResults({ tracks: [], artists: [], playlists: [] })
              }
            }}
            placeholder="What do you want to listen to?"
            className="w-full rounded-full bg-surface-card border border-outline pl-10 pr-gutter-md py-gutter-sm text-body-lg text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none"
          />
        </label>
      </form>

      {loading && (
        <div className="flex flex-col gap-gutter-md">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      )}

      {!loading && searched && !hasResults && (
        <div className="flex flex-col gap-gutter-md items-start">
          <p className="text-body-md text-on-surface-muted">
            {failed
              ? 'Search is having trouble reaching the music provider right now.'
              : `No results for “${term}”. Try a different artist, song, or genre.`}
          </p>
          <button
            onClick={() => runSearch(term)}
            className="rounded-full bg-surface-card border border-outline px-gutter-md py-gutter-xs text-label-lg text-on-surface hover:bg-surface-elevated"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && hasResults && (
        <div className="flex flex-col gap-section">
          {results.tracks.length > 0 && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-on-surface">Songs</h2>
              <div className="flex flex-col gap-gutter-xs bg-surface-card rounded-md p-gutter-sm border border-outline-variant">
                {results.tracks.map((track, i) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={i}
                    tracks={results.tracks}
                    liked={isLiked(track.id)}
                    onLike={(t) => toggleLike(t).catch(() => {})}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {!searched && (
        <div className="flex flex-col gap-section">
          {history.length > 0 && (
            <section className="flex flex-col gap-gutter-sm">
              <div className="flex items-baseline justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Recent searches</h2>
                <button onClick={clearHistory} className="font-body text-label-sm text-on-surface-muted hover:text-on-surface">
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-gutter-xs">
                {history.map((h) => (
                  <button
                    key={h}
                    onClick={() => quickSearch(h)}
                    className="rounded-full bg-surface-card border border-outline px-gutter-md py-gutter-xs text-label-lg text-on-surface hover:bg-surface-elevated"
                  >
                    {h}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">Trending searches</h2>
            <div className="flex flex-wrap gap-gutter-xs">
              {TRENDING_TERMS.map((t) => (
                <button
                  key={t}
                  onClick={() => quickSearch(t)}
                  className="rounded-full bg-surface-card border border-outline px-gutter-md py-gutter-xs text-label-lg text-on-surface hover:bg-surface-elevated"
                >
                  {t}
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">Browse all</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm">
              {GENRES.map((g, i) => (
                <button
                  key={g.name}
                  onClick={() => quickSearch(g.query)}
                  className={`relative h-24 rounded-md border border-outline p-gutter-md overflow-hidden flex items-start text-left ${
                    i % 3 === 0 ? 'bg-primary-container' : 'bg-surface-card'
                  }`}
                >
                  <span className="font-body text-title-lg text-on-surface">{g.name}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
