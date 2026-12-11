import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { endpoints, warmApi } from '../../lib/api'
import { DISCOVERY_CATEGORIES, genreCover } from '../../lib/categories'
import { secondsToTime } from '../../lib/format'
import { useUiStore } from '../../store/uiStore'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import Artwork from '../../components/ui/Artwork'
import { MobilePage, SectionHead, TrackRowMobile, RowSkeleton } from '../../components/mobile/MobileUI'

const TRENDING_TERMS = ['Arijit Singh', 'Bollywood new song', 'Punjabi song', 'Hindi romantic', 'Shreya Ghoshal', 'Hindi lofi']

function normalize(value) {
  return String(value || '').toLowerCase()
}

/** Mobile Search — real provider search plus matching items from the library. */
export default function MobileSearch() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const initial = params.get('q') || ''

  const [term, setTerm] = useState(initial)
  const [tracks, setTracks] = useState([])
  const [artists, setArtists] = useState([])
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [failed, setFailed] = useState(false)
  const [playlists, setPlaylists] = useState([])
  const [suggestions, setSuggestions] = useState([])

  const history = useUiStore((s) => s.searchHistory)
  const pushSearch = useUiStore((s) => s.pushSearch)
  const clearHistory = useUiStore((s) => s.clearSearchHistory)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)
  const loadLibrary = useLibraryStore((s) => s.load)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const playTrackWithRelated = usePlayerStore((s) => s.playTrackWithRelated)

  const requestRef = useRef(0)
  const debounceRef = useRef(null)

  useEffect(() => {
    loadLibrary()
    let alive = true
    endpoints
      .playlists()
      .then(({ data }) => {
        if (alive) setPlaylists(data.playlists || [])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [loadLibrary])

  const runSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (!trimmed) return
    const requestId = ++requestRef.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    try {
      // Songs first: paint the primary list the moment it resolves.
      const main = await endpoints.search(trimmed, 'tracks', 'youtube', {
        limit: 30,
        quality: 'high',
      })
      if (requestId !== requestRef.current) return
      setTracks(main.data.tracks || [])
      setLoading(false)
    } catch {
      if (requestId !== requestRef.current) return
      setTracks([])
      setFailed(true)
      setLoading(false)
    }
    // Secondary discovery (artists / albums) must never delay the song list.
    endpoints
      .search(trimmed, 'all', 'audius')
      .then(({ data }) => {
        if (requestId !== requestRef.current) return
        setArtists(data.artists || [])
        setReleases(data.playlists || [])
      })
      .catch(() => {
        if (requestId !== requestRef.current) return
        setArtists([])
        setReleases([])
      })
  }, [])

  const scheduleSearch = useCallback(
    (q) => {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = window.setTimeout(() => runSearch(q), 250)
    },
    [runSearch]
  )

  useEffect(() => () => window.clearTimeout(debounceRef.current), [])

  // Instant typeahead suggestions while typing (faster than the full search).
  useEffect(() => {
    const t = term.trim()
    if (t.length < 2) {
      setSuggestions([])
      return
    }
    let alive = true
    const id = window.setTimeout(() => {
      endpoints
        .suggestions(t)
        .then(({ data }) => {
          if (alive) setSuggestions((data.suggestions || []).slice(0, 6))
        })
        .catch(() => {
          if (alive) setSuggestions([])
        })
    }, 130)
    return () => {
      alive = false
      window.clearTimeout(id)
    }
  }, [term])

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
    setArtists([])
    setReleases([])
    setSearched(false)
    setFailed(false)
    setLoading(false)
    setParams({})
  }

  const q = normalize(term)
  const libraryArtists = q
    ? followedArtists.filter((a) => normalize(a.name).includes(q))
    : []
  const libraryAlbums = q
    ? savedAlbums.filter((a) => normalize(a.title).includes(q) || normalize(a.artist).includes(q))
    : []
  const libraryPlaylists = q
    ? playlists.filter((p) => normalize(p.name).includes(q))
    : []

  const mergedArtists = [...libraryArtists]
  for (const artist of artists) {
    if (!mergedArtists.some((a) => (a.providerId || a.id) === artist.id)) {
      mergedArtists.push({
        providerId: artist.id,
        name: artist.name,
        artwork: artist.artwork,
        followers: artist.followers,
      })
    }
  }

  const hasAnyResult =
    tracks.length > 0 ||
    mergedArtists.length > 0 ||
    releases.length > 0 ||
    libraryAlbums.length > 0 ||
    libraryPlaylists.length > 0

  return (
    <MobilePage>
      <header className="sgm-header sgm-header--column">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h1 className="sgm-page-title">Search</h1>
          <span className="sgm-brand__mark" aria-hidden="true" style={{ width: 30, height: 30, fontSize: 15 }}>S</span>
        </div>

        <form className="sgm-searchbar" role="search" onSubmit={submit}>
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input
            type="search"
            value={term}
            onFocus={() => warmApi()}
            aria-label="Search songs, artists, albums, or playlists"
            placeholder="Songs, artists, albums…"
            onChange={(e) => {
              const v = e.target.value
              setTerm(v)
              if (v.trim().length >= 2) scheduleSearch(v)
              else if (!v.trim()) {
                requestRef.current += 1
                setTracks([])
                setArtists([])
                setReleases([])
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

      {term.trim().length >= 2 && suggestions.length > 0 && (loading || !searched) && (
        <div
          className="sgm-pills"
          style={{ padding: '0 var(--sgm-page-margin)', flexWrap: 'wrap', overflow: 'visible' }}
        >
          {suggestions.map((s) => (
            <button key={s} type="button" className="sgm-pill" onClick={() => quickSearch(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      {loading && tracks.length === 0 && mergedArtists.length === 0 && releases.length === 0 && (
        <RowSkeleton count={4} />
      )}

      {!loading && searched && !hasAnyResult && (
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

      {tracks.length > 0 && (
        <section className="sgm-section">
          <SectionHead title="Songs" />
          <div className="sgm-list">
            {tracks.map((track, i) => {
              const liked = likedSongs.some((t) => t.id === track.id)
              return (
                <TrackRowMobile
                  key={track.id}
                  title={track.title}
                  subtitle={track.artist}
                  artwork={track.artwork}
                  mirrors={track.mirrors}
                  duration={track.duration ? secondsToTime(track.duration) : undefined}
                  onPress={() => playTrackWithRelated(track)}
                  trailing={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleLike(track).catch(() => {})
                      }}
                      aria-label={liked ? 'Unlike' : 'Like'}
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
                  }
                />
              )
            })}
          </div>
        </section>
      )}

      {mergedArtists.length > 0 && (
        <section className="sgm-section">
          <SectionHead title="Artists" />
          <div className="sgm-list">
            {mergedArtists.slice(0, 8).map((artist) => (
              <Link key={artist.providerId} to={`/artist/${artist.providerId}`} className="sgm-row">
                <span className="sgm-row__art" style={{ borderRadius: 999 }}>
                  <Artwork src={artist.artwork} alt={artist.name} className="w-full h-full" rounded="rounded-full" icon="person" />
                </span>
                <span className="sgm-row__body">
                  <span className="sgm-row__title">{artist.name}</span>
                  <span className="sgm-row__sub">Artist</span>
                </span>
                <span className="material-symbols-outlined" style={{ color: 'var(--sgm-muted)', fontSize: 20 }}>chevron_right</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {(libraryPlaylists.length > 0 || releases.length > 0 || libraryAlbums.length > 0) && (
        <section className="sgm-section">
          <SectionHead title="Playlists & albums" />
          <div className="sgm-list">
            {libraryPlaylists.slice(0, 5).map((pl) => (
              <Link key={`pl-${pl.id}`} to={`/playlist/${pl.id}`} className="sgm-row">
                <span className="sgm-row__art">
                  <Artwork src={pl.artwork} alt={pl.name} className="w-full h-full" rounded="rounded-none" icon="queue_music" />
                </span>
                <span className="sgm-row__body">
                  <span className="sgm-row__title">{pl.name}</span>
                  <span className="sgm-row__sub">Playlist · {pl.trackCount} songs</span>
                </span>
              </Link>
            ))}
            {releases.slice(0, 8).map((pl) => (
              <Link key={`aud-${pl.id}`} to={`/playlist/meta/${pl.id}`} className="sgm-row">
                <span className="sgm-row__art">
                  <Artwork src={pl.artwork} alt={pl.name} className="w-full h-full" rounded="rounded-none" icon="album" />
                </span>
                <span className="sgm-row__body">
                  <span className="sgm-row__title">{pl.name}</span>
                  <span className="sgm-row__sub">
                    {pl.isAlbum ? 'Album' : 'Playlist'} · {pl.owner || 'Audius'}
                  </span>
                </span>
              </Link>
            ))}
            {libraryAlbums.slice(0, 5).map((album) => (
              <Link key={`al-${album.providerId}`} to={`/album/${album.providerId}`} className="sgm-row">
                <span className="sgm-row__art">
                  <Artwork src={album.artwork} alt={album.title} className="w-full h-full" rounded="rounded-none" icon="album" />
                </span>
                <span className="sgm-row__body">
                  <span className="sgm-row__title">{album.title}</span>
                  <span className="sgm-row__sub">Album · {album.artist || 'Various'}</span>
                </span>
              </Link>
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
              <div className="sgm-pills" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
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
            <div className="sgm-pills" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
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
              {DISCOVERY_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="sgm-browse__tile"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(c.query)}`)}
                >
                  <Artwork
                    src={genreCover(c.id)}
                    alt=""
                    className="sgm-browse__bg"
                    rounded="rounded-none"
                    icon="music_note"
                  />
                  <span className="sgm-browse__name">{c.title}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </MobilePage>
  )
}
