import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import DesktopSidebar from './DesktopSidebar'
import DesktopTopBar from './DesktopTopBar'
import DesktopNowPlaying from './DesktopNowPlaying'
import DesktopPlayerBar from './DesktopPlayerBar'
import DesktopCreatePlaylist from './DesktopCreatePlaylist'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import './desktop.css'

/**
 * Desktop application shell (1024px and above).
 *
 * Layout contract:
 *   .sgd                -> 100dvh, overflow hidden (no body scroll)
 *   .sgd__workspace     -> flex row, min-height: 0
 *   .sgd__left/right    -> fixed height, overflow hidden
 *   .sgd__center-scroll -> the ONLY vertical scroll container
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
