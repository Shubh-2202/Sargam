import { useMemo, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import Artwork from '../ui/Artwork'
import './desktop.css'

/**
 * Left sidebar — fixed, never scrolls with the page.
 *
 * Shows the real user library: playlists, followed artists, saved albums and
 * liked songs, with filters and a text filter. The empty space below the list
 * stays empty and stationary (the panel is `overflow: hidden`).
 */
const FILTERS = [
  { id: 'playlists', label: 'Playlists' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'liked', label: 'Liked Songs' },
]

const SORTS = ['Recents', 'Alphabetical']

export default function DesktopSidebar({ playlists = [], onCreatePlaylist }) {
  const location = useLocation()
  const [filter, setFilter] = useState('playlists')
  const [query, setQuery] = useState('')
  const [sortIdx, setSortIdx] = useState(0)

  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)

  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const followedArtists = useLibraryStore((s) => s.followedArtists)
  const savedAlbums = useLibraryStore((s) => s.savedAlbums)

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (text) => !q || String(text || '').toLowerCase().includes(q)
    let list = []

    if (filter === 'playlists') {
      list = playlists
        .filter((p) => match(p.name))
        .map((p) => ({
          key: `pl-${p.id}`,
          to: `/playlist/${p.id}`,
          name: p.name,
          meta: `Playlist · ${p.trackCount ?? 0} songs`,
          artwork: p.artwork,
        }))
    } else if (filter === 'artists') {
      list = followedArtists
        .filter((a) => match(a.name))
        .map((a) => ({
          key: `ar-${a.providerId}`,
          to: `/artist/${a.providerId}`,
          name: a.name,
          meta: 'Artist',
          artwork: a.artwork,
          round: true,
        }))
    } else if (filter === 'albums') {
      list = savedAlbums
        .filter((a) => match(a.title))
        .map((a) => ({
          key: `al-${a.providerId}`,
          to: `/album/${a.providerId}`,
          name: a.title,
          meta: `Album · ${a.artist || 'Various'}`,
          artwork: a.artwork,
        }))
    } else {
      list = likedSongs
        .filter((t) => match(t.title))
        .map((t) => ({
          key: `lk-${t.id}`,
          to: '/liked',
          name: t.title,
          meta: t.artist,
          artwork: t.artwork,
          mirrors: t.mirrors,
        }))
    }

    if (SORTS[sortIdx] === 'Alphabetical') {
      list.sort((a, b) => a.name.localeCompare(b.name))
    }
    return list
  }, [filter, query, sortIdx, playlists, followedArtists, savedAlbums, likedSongs])

  return (
    <aside className={`sgd__panel sgd__left ${collapsed ? 'is-collapsed' : ''}`} aria-label="Your library">
      <div className="sgd-left__inner">
        {/* Brand — collapses to just the mark */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Link to="/" className="sgd-brand" style={{ padding: 0 }}>
            <span className="sgd-brand__mark" aria-hidden="true">S</span>
            {!collapsed && (
              <span className="sgd-brand__text">
                <p className="sgd-brand__name">SARGAM</p>
                <p className="sgd-brand__tag">MUSIC THAT MOVES YOU.</p>
              </span>
            )}
          </Link>
          <button
            type="button"
            className="sgd-iconbtn"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <span className="material-symbols-outlined">
              {collapsed ? 'chevron_right' : 'chevron_left'}
            </span>
          </button>
        </div>

        {/* Primary navigation */}
        <nav className="sgd-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `sgd-nav__item ${isActive ? 'is-active' : ''}`}>
            <span className="material-symbols-outlined" aria-hidden="true">home</span>
            {!collapsed && <span>Home</span>}
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => `sgd-nav__item ${isActive ? 'is-active' : ''}`}>
            <span className="material-symbols-outlined" aria-hidden="true">search</span>
            {!collapsed && <span>Search</span>}
          </NavLink>
        </nav>

        {collapsed ? (
          // Collapsed rail: library shortcuts only, no scrolling content.
          <nav className="sgd-nav" aria-label="Library shortcuts">
            <Link to="/library" className="sgd-nav__item" title="Your Library">
              <span className="material-symbols-outlined" aria-hidden="true">library_music</span>
            </Link>
            <Link to="/liked" className="sgd-nav__item" title="Liked Songs">
              <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
            </Link>
          </nav>
        ) : (
          <>
            <hr className="sgd-divider" />

            <div className="sgd-lib__head">
              <span className="sgd-lib__title">
                <span className="material-symbols-outlined" aria-hidden="true">library_music</span>
                Your Library
              </span>
              <button
                type="button"
                className="sgd-iconbtn"
                onClick={onCreatePlaylist}
                aria-label="Create playlist"
                title="Create playlist"
              >
                <span className="material-symbols-outlined">add</span>
              </button>
            </div>

            <div className="sgd-chips" role="group" aria-label="Library filters">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="sgd-chip"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="sgd-lib__tools">
              <label className="sgd-lib__search">
                <span className="material-symbols-outlined" aria-hidden="true">search</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter library…"
                  aria-label="Filter your library"
                />
              </label>
              <button
                type="button"
                className="sgd-lib__sort"
                onClick={() => setSortIdx((i) => (i + 1) % SORTS.length)}
                aria-label={`Sort: ${SORTS[sortIdx]}`}
                title="Change sort order"
              >
                {SORTS[sortIdx]}
                <span className="material-symbols-outlined" aria-hidden="true">swap_vert</span>
              </button>
            </div>

            <div className="sgd-lib__list">
              {items.length === 0 ? (
                <p className="sgd-lib__empty">
                  {query
                    ? 'Nothing matched that filter.'
                    : filter === 'liked'
                      ? 'Songs you like will appear here.'
                      : filter === 'artists'
                        ? 'Artists you follow will appear here.'
                        : filter === 'albums'
                          ? 'Albums you save will appear here.'
                          : 'Create your first playlist to get started.'}
                </p>
              ) : (
                items.map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={`sgd-lib__row ${location.pathname === item.to ? 'is-active' : ''}`}
                  >
                    <span className={`sgd-lib__art ${item.round ? 'sgd-lib__art--round' : ''}`}>
                      <Artwork
                        src={item.artwork}
                        mirrors={item.mirrors}
                        alt=""
                        className="w-full h-full"
                        rounded={item.round ? 'rounded-full' : 'rounded-none'}
                        icon={item.round ? 'person' : 'queue_music'}
                      />
                    </span>
                    <span className="sgd-lib__body">
                      <p className="sgd-lib__name">{item.name}</p>
                      <p className="sgd-lib__meta">{item.meta}</p>
                    </span>
                  </Link>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
