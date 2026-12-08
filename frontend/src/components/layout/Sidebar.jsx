import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useUiStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import Artwork from '../ui/Artwork'

const primaryNav = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/search', label: 'Search', icon: 'search' },
  { to: '/explore', label: 'Explore', icon: 'explore' },
]

export default function Sidebar({ playlists = [] }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggle = useUiStore((s) => s.toggleSidebar)
  const user = useAuthStore((s) => s.user)
  const likedSongs = useLibraryStore((s) => s.likedSongs)
  const recentlyPlayed = useLibraryStore((s) => s.recentlyPlayed)

  const likedCount = likedSongs.length

  return (
    <aside
      className={`hidden lg:flex bg-surface-container rounded p-gutter-md flex-col border border-outline-variant transition-[width] duration-surface-enter sticky top-2 h-[calc(100dvh-104px)] overflow-hidden ${
        collapsed ? 'w-[72px]' : 'w-[240px]'
      }`}
    >
      {/* Brand + collapse */}
      <div className="flex items-center justify-between gap-gutter-sm shrink-0">
        <Link to="/" aria-label="SARGAM Home" className="inline-flex items-center">
          <div className="w-9 h-9 aspect-square bg-primary flex items-center justify-center shrink-0">
            <span className="font-headline text-headline-md text-on-primary leading-none">S</span>
          </div>
          {!collapsed && (
            <span className="ml-gutter-sm font-headline text-title-lg text-on-surface">SARGAM</span>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            aria-label="Collapse sidebar"
            onClick={toggle}
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors"
          >
            <span className="material-symbols-outlined text-title-md">dock_to_left</span>
          </button>
        )}
      </div>

      {collapsed && (
        <button
          type="button"
          aria-label="Expand sidebar"
          onClick={toggle}
          className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors self-center shrink-0"
        >
          <span className="material-symbols-outlined text-title-md">dock_to_right</span>
        </button>
      )}

      {/* Primary nav */}
      <nav aria-label="Main navigation" className="flex flex-col gap-gutter-xs mt-gutter-md shrink-0">
        {primaryNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-gutter-md px-gutter-sm py-gutter-sm rounded transition-colors duration-state-change ${
                isActive
                  ? 'bg-surface-card text-on-surface'
                  : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-card'
              }`
            }
            title={collapsed ? item.label : undefined}
          >
            {({ isActive }) => (
              <>
                <span
                  className={`material-symbols-outlined text-title-lg ${isActive ? 'text-primary ms-fill' : ''}`}
                >
                  {item.icon}
                </span>
                {!collapsed && <span className="font-body text-label-lg">{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Library shortcuts */}
      <div className="flex flex-col gap-gutter-sm pt-gutter-sm mt-gutter-md border-t border-outline-variant shrink-0">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} px-gutter-sm`}>
          <Link
            to="/library"
            className="flex items-center gap-gutter-sm text-on-surface-muted hover:text-on-surface transition-colors"
            title={collapsed ? 'Your Library' : undefined}
          >
            <span className="material-symbols-outlined text-title-lg">library_music</span>
            {!collapsed && <span className="font-body text-label-lg">Your Library</span>}
          </Link>
          {!collapsed && (
            <Link
              to="/library"
              aria-label="Create playlist"
              className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
            >
              <span className="material-symbols-outlined text-title-md">add</span>
            </Link>
          )}
        </div>

        {!collapsed && (
          <div className="flex flex-col gap-gutter-xs">
            <Link
              to="/library"
              className="flex items-center gap-gutter-md px-gutter-sm py-gutter-xs rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-card transition-colors"
            >
              <span className="w-6 h-6 rounded-sm bg-surface-elevated flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-label-lg">add</span>
              </span>
              <span className="font-body text-body-md">Create Playlist</span>
            </Link>
            <Link
              to="/liked"
              className="flex items-center gap-gutter-md px-gutter-sm py-gutter-xs rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-card transition-colors"
            >
              <span className="w-6 h-6 rounded-sm bg-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-on-primary text-label-sm ms-fill">favorite</span>
              </span>
              <span className="font-body text-body-md">Liked Songs</span>
            </Link>
            <Link
              to="/library"
              className="flex items-center gap-gutter-md px-gutter-sm py-gutter-xs rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-card transition-colors"
            >
              <span className="w-6 h-6 rounded-sm bg-surface-elevated flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-label-sm">history</span>
              </span>
              <span className="font-body text-body-md">Recently Played</span>
            </Link>
          </div>
        )}
      </div>

      {/* Scrollable middle: Your Playlists + Made For You */}
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col gap-gutter-md pt-gutter-sm mt-gutter-md border-t border-outline-variant">
          {/* Your Playlists */}
          <section className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-muted px-gutter-sm uppercase tracking-wider">
              Your Playlists
            </span>
            {playlists.length > 0 ? (
              playlists.map((pl) => (
                <PlaylistRow key={pl.id} playlist={pl} />
              ))
            ) : (
              <Link
                to="/library"
                className="mx-gutter-sm mt-gutter-xs rounded-md border border-dashed border-outline px-gutter-sm py-gutter-md flex flex-col items-center gap-gutter-xs text-center hover:border-outline hover:bg-surface-card transition-colors"
              >
                <span className="material-symbols-outlined text-title-lg text-primary">queue_music</span>
                <span className="font-body text-label-sm text-on-surface-muted">
                  Create your first playlist
                </span>
              </Link>
            )}
          </section>

          {/* Made For You — built only from the user's real library data */}
          <MadeForYou likedSongs={likedSongs} recentlyPlayed={recentlyPlayed} likedCount={likedCount} />
        </div>
      )}

      {/* Bottom promo + settings */}
      {!collapsed && (
        <div className="shrink-0 pt-gutter-sm mt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
          <div className="relative overflow-hidden rounded-md bg-gradient-to-br from-primary/20 via-surface-card to-surface-card border border-outline-variant px-gutter-sm py-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-8 h-8 rounded-md bg-primary flex items-center justify-center shrink-0">
                <span className="font-headline text-label-lg text-on-primary leading-none">S</span>
              </span>
              <div className="min-w-0">
                <p className="font-headline text-label-sm text-on-surface uppercase tracking-wider truncate">
                  SARGAM
                </p>
                <p className="font-body text-label-sm text-on-surface-muted truncate">
                  Music that moves you.
                </p>
              </div>
              <span className="material-symbols-outlined text-primary text-title-md ml-auto shrink-0">graphic_eq</span>
            </div>
          </div>

      {user && (
        <Link
          to="/settings"
          className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-card transition-colors"
        >
          <span className="material-symbols-outlined text-title-md">settings</span>
          <span className="font-body text-label-sm truncate">Settings</span>
        </Link>
      )}
        </div>
      )}
    </aside>
  )
}

function PlaylistRow({ playlist }) {
  const navigate = useNavigate()
  return (
    <div className="group relative px-gutter-sm py-gutter-xs rounded hover:bg-surface-card transition-colors flex items-center">
      <Link to={`/playlist/${playlist.id}`} className="flex items-center gap-gutter-sm min-w-0 flex-1">
        <Artwork
          src={playlist.artwork}
          alt={playlist.name}
          className="w-10 h-10 shrink-0"
          rounded="rounded"
          icon="queue_music"
        />
        <div className="min-w-0 flex-1">
          <p className="font-body text-body-md text-on-surface truncate leading-tight">{playlist.name}</p>
          <p className="font-body text-label-sm text-on-surface-muted truncate">Playlist</p>
        </div>
      </Link>

      <details className="relative shrink-0">
        <summary
          className="list-none w-7 h-7 rounded-full flex items-center justify-center text-on-surface-muted opacity-0 group-hover:opacity-100 hover:text-on-surface hover:bg-surface-elevated cursor-pointer transition-opacity"
          aria-label={`Options for ${playlist.name}`}
        >
          <span className="material-symbols-outlined text-title-md">more_horiz</span>
        </summary>
        <div className="absolute right-0 z-30 mt-1 w-40 rounded-md bg-surface-elevated border border-outline shadow-xl overflow-hidden">
          <button
            type="button"
            onClick={() => navigate(`/playlist/${playlist.id}`)}
            className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm font-body text-body-md text-on-surface hover:bg-surface-card text-left"
          >
            <span className="material-symbols-outlined text-title-md">play_arrow</span>
            Open playlist
          </button>
        </div>
      </details>
    </div>
  )
}

function MadeForYou({ likedSongs, recentlyPlayed, likedCount }) {
  // Only real, derived-from-library mixes — no fabricated history.
  const recent = recentlyPlayed.filter((r) => r.track)
  const mixes = []

  if (likedSongs.length > 0) {
    mixes.push({
      key: 'liked-mix',
      title: 'Daily Mix 1',
      subtitle: `${likedSongs.length} liked songs`,
      artwork: likedSongs[0]?.artwork,
      to: '/liked',
    })
  }
  if (recent.length > 0) {
    mixes.push({
      key: 'recent-mix',
      title: 'Recently Played',
      subtitle: `${recent.length} tracks`,
      artwork: recent[0].track.artwork,
      to: '/library',
    })
  }
  if (likedSongs.length > 3) {
    mixes.push({
      key: 'chill-mix',
      title: 'Chill Mix',
      subtitle: `Based on your likes`,
      artwork: likedSongs[1]?.artwork || likedSongs[0]?.artwork,
      to: '/liked',
    })
  }

  if (mixes.length === 0) return null

  return (
    <section className="flex flex-col gap-gutter-xs">
      <span className="font-body text-label-sm text-on-surface-muted px-gutter-sm uppercase tracking-wider">
        Made For You
      </span>
      {mixes.map((m) => (
        <Link
          key={m.key}
          to={m.to}
          className="px-gutter-sm py-gutter-xs rounded hover:bg-surface-card transition-colors flex items-center gap-gutter-sm"
        >
          <Artwork src={m.artwork} alt={m.title} className="w-10 h-10 shrink-0" rounded="rounded" icon="auto_awesome" />
          <div className="min-w-0 flex-1">
            <p className="font-body text-body-md text-on-surface truncate leading-tight">{m.title}</p>
            <p className="font-body text-label-sm text-on-surface-muted truncate">{m.subtitle}</p>
          </div>
        </Link>
      ))}
    </section>
  )
}
