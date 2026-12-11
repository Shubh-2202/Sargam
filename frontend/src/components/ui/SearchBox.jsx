import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { endpoints, warmApi } from '../../lib/api'
import { useUiStore } from '../../store/uiStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from './Artwork'

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}

export default function SearchBox({
  autoFocus = false,
  placeholder = 'What do you want to play?',
  className = '',
  shortcut = false,
}) {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(-1)
  const [suggestions, setSuggestions] = useState([])
  const boxRef = useRef(null)
  const inputRef = useRef(null)

  const history = useUiStore((s) => s.searchHistory)
  const pushSearch = useUiStore((s) => s.pushSearch)
  const clearSearchHistory = useUiStore((s) => s.clearSearchHistory)
  const playTrackWithRelated = usePlayerStore((s) => s.playTrackWithRelated)

  const debouncedTerm = useDebounced(term.trim(), 250)
  const debouncedSuggest = useDebounced(term.trim(), 130)

  useEffect(() => {
    if (!shortcut) return
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcut])

  useEffect(() => {
    if (debouncedTerm.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    endpoints
      .search(debouncedTerm, 'tracks')
      .then(({ data }) => {
        if (!alive) return
        setResults((data.tracks || []).slice(0, 6))
      })
      .catch(() => alive && setResults([]))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [debouncedTerm])

  // Instant typeahead suggestions (separate, faster debounce than results).
  useEffect(() => {
    if (debouncedSuggest.length < 2) {
      setSuggestions([])
      return
    }
    let alive = true
    endpoints
      .suggestions(debouncedSuggest)
      .then(({ data }) => {
        if (alive) setSuggestions((data.suggestions || []).slice(0, 6))
      })
      .catch(() => alive && setSuggestions([]))
    return () => {
      alive = false
    }
  }, [debouncedSuggest])

  useEffect(() => {
    const onClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const goToResults = useCallback(
    (q) => {
      const value = q.trim()
      if (!value) return
      pushSearch(value)
      setOpen(false)
      inputRef.current?.blur()
      navigate(`/search?q=${encodeURIComponent(value)}`)
    },
    [navigate, pushSearch]
  )

  const playSuggestion = (track) => {
    pushSearch(track.title)
    setOpen(false)
    inputRef.current?.blur()
    playTrackWithRelated(track)
  }

  const showHistory = term.trim().length === 0
  const showResults = !showHistory

  const historyItems = history.slice(0, 6)
  const items = showHistory
    ? historyItems.map((value) => ({ kind: 'history', value }))
    : results.map((track) => ({ kind: 'track', track }))

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const chosen = active >= 0 ? items[active] : null
      if (chosen?.kind === 'history') goToResults(chosen.value)
      else if (chosen?.kind === 'track') playSuggestion(chosen.track)
      else goToResults(term)
    } else if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  return (
    <div className={`relative w-full ${className}`} ref={boxRef}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const chosen = active >= 0 ? items[active] : null
          if (chosen?.kind === 'history') goToResults(chosen.value)
          else if (chosen?.kind === 'track') playSuggestion(chosen.track)
          else goToResults(term)
        }}
        className="relative flex items-center"
      >
        <span className="material-symbols-outlined absolute left-gutter-md text-on-surface-muted text-title-md">
          search
        </span>
        <input
          ref={inputRef}
          type="search"
          autoFocus={autoFocus}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => {
            setOpen(true)
            warmApi()
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Search songs, artists, albums, or playlists"
          style={shortcut ? { paddingRight: 58 } : undefined}
          className="w-full rounded-full bg-surface-card border border-outline pl-10 pr-gutter-md py-gutter-xs text-body-md text-on-surface placeholder-on-surface-muted focus:border-on-surface focus:outline-none"
        />
        {shortcut && (
          <kbd className="sg-search-kbd" aria-hidden="true">⌘ K</kbd>
        )}
      </form>

      {open && (showHistory ? history.length > 0 : results.length > 0 || loading || suggestions.length > 0) && (
        <div className="sg-search-menu absolute left-0 right-0 mt-gutter-xs rounded-md bg-surface-elevated border border-outline shadow-xl overflow-hidden z-50">
          {showHistory && (
            <>
              <div className="sg-search-menu__head flex items-center justify-between px-gutter-md pt-gutter-sm pb-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">
                  Recent searches
                </span>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="font-body text-label-sm text-on-surface-muted hover:text-on-surface"
                >
                  Clear
                </button>
              </div>
              {historyItems.map((h, i) => (
                <button
                  key={h}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => {
                    setTerm(h)
                    goToResults(h)
                  }}
                  className={`sg-search-row sg-search-row--history w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-left hover:bg-surface-card transition-colors ${
                    active === i ? 'bg-surface-card is-active' : ''
                  }`}
                >
                  <span className="material-symbols-outlined sg-search-row__icon text-on-surface-muted text-title-md">history</span>
                  <span className="sg-search-row__text font-body text-body-md text-on-surface truncate">{h}</span>
                </button>
              ))}
            </>
          )}

          {showResults && suggestions.length > 0 && (
            <>
              <div className="sg-search-menu__head flex items-center px-gutter-md pt-gutter-sm pb-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-muted uppercase tracking-wider">
                  Suggestions
                </span>
              </div>
              {suggestions.map((s) => (
                <button
                  key={`sug-${s}`}
                  type="button"
                  onClick={() => {
                    setTerm(s)
                    goToResults(s)
                  }}
                  className="sg-search-row sg-search-row--history w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-left hover:bg-surface-card transition-colors"
                >
                  <span className="material-symbols-outlined sg-search-row__icon text-on-surface-muted text-title-md">search</span>
                  <span className="sg-search-row__text font-body text-body-md text-on-surface truncate">{s}</span>
                </button>
              ))}
            </>
          )}

          {showResults && loading && results.length === 0 && (
            <div className="sg-search-menu__hint px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-muted">
              Searching…
            </div>
          )}

          {showResults &&
            results.map((track, i) => (
              <button
                key={track.id}
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => playSuggestion(track)}
                className={`sg-search-row sg-search-row--result w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-xs text-left transition-colors ${
                  active === i ? 'bg-surface-card is-active' : 'hover:bg-surface-card'
                }`}
              >
                <Artwork
                  src={track.artwork}
                  mirrors={track.mirrors}
                  alt={track.title}
                  className="w-9 h-9 shrink-0"
                  rounded="rounded-sm"
                />
                <div className="sg-search-row__body min-w-0 flex-1">
                  <p className="sg-search-row__title font-body text-body-md text-on-surface truncate">{track.title}</p>
                  <p className="sg-search-row__artist font-body text-label-sm text-on-surface-muted truncate">{track.artist}</p>
                </div>
                <span className="material-symbols-outlined sg-search-row__icon sg-search-row__icon--end text-on-surface-muted text-title-md ms-fill">
                  play_arrow
                </span>
              </button>
            ))}

          {showResults && results.length > 0 && (
            <button
              type="button"
              onClick={() => goToResults(term)}
              className="sg-search-menu__all w-full px-gutter-md py-gutter-sm text-left font-body text-label-lg text-primary hover:bg-surface-card transition-colors border-t border-outline-variant"
            >
              See all results for “{term}”
            </button>
          )}
        </div>
      )}
    </div>
  )
}
