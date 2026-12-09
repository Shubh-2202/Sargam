import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import DesktopSidebar from './DesktopSidebar'
import DesktopTopBar from './DesktopTopBar'
import DesktopNowPlaying from './DesktopNowPlaying'
import DesktopPlayerBar from './DesktopPlayerBar'
import DesktopCreatePlaylist from './DesktopCreatePlaylist'
import Doodles from '../decor/Doodles'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import './desktop.css'

/** Map the active route to its doodle composition. */
function doodleVariant(pathname) {
  if (pathname.startsWith('/search')) return 'search'
  if (pathname.startsWith('/library') || pathname.startsWith('/liked')) return 'library'
  if (pathname.startsWith('/playlist') || pathname.startsWith('/album')) return 'detail'
  if (pathname.startsWith('/artist')) return 'detail'
  if (pathname.startsWith('/profile') || pathname.startsWith('/settings')) return 'profile'
  if (pathname.startsWith('/queue')) return 'queue'
  if (pathname.startsWith('/explore') || pathname.startsWith('/trending')) return 'home'
  return 'home'
}

/**
 * Desktop application shell (1024px and above).
 *
 * Layout contract:
 *   .sgd                -> 100dvh, overflow hidden (no body scroll)
 *   .sgd__workspace     -> flex row, min-height: 0
 *   .sgd__left          -> fixed height, overflow hidden (never scrolls)
 *   .sgd__center-scroll -> the ONLY full-column vertical scroll container
 *   .sgd__right         -> fixed height, overflow hidden; its inner body
 *                          (`.sgd-right__body`) scrolls independently
 *   .sgd-player         -> flex child, always visible at the bottom
 *
 * Because the workspace is a flex child with `min-height: 0`, the centre
 * column scrolls internally and the sidebars + player never move.
 */
export default function DesktopShell() {
  const user = useAuthStore((s) => s.user)
  const loadLibrary = useLibraryStore((s) => s.load)
  const [playlists, setPlaylists] = useState([])
  const [creating, setCreating] = useState(false)
  const location = useLocation()
  const doodlesEnabled = useUiStore((s) => s.doodlesEnabled)

  useEffect(() => {
    if (user) loadLibrary()
  }, [user, loadLibrary])

  const loadPlaylists = () => {
    if (!user) {
      setPlaylists([])
      return
    }
    endpoints
      .playlists()
      .then(({ data }) => setPlaylists(data.playlists || []))
      .catch(() => {})
  }

  useEffect(() => {
    loadPlaylists()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  return (
    <div className="sgd">
      {/* Decorative, non-interactive hand-drawn doodles behind the UI. */}
      {doodlesEnabled && <Doodles variant={doodleVariant(location.pathname)} kind="desktop" />}

      <div className="sgd__workspace">
        <DesktopSidebar playlists={playlists} onCreatePlaylist={() => setCreating(true)} />

        <main className="sgd__panel sgd__center">
          <DesktopTopBar />
          <div className="sgd__center-scroll">
            <div className="sgd-content">
              <Outlet />
            </div>
          </div>
        </main>

        <DesktopNowPlaying />
      </div>

      <DesktopPlayerBar />

      <DesktopCreatePlaylist
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={loadPlaylists}
      />
    </div>
  )
}
