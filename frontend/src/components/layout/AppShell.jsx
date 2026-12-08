import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import MobileNav from './MobileNav'
import MobileMiniPlayer from './MobileMiniPlayer'
import PlayerBar from '../player/PlayerBar'
import QueuePanel from '../player/QueuePanel'
import NowPlayingFull from '../player/NowPlayingFull'
import MobileNowPlaying from '../../pages/mobile/MobileNowPlaying'
import MobileQueue from '../../pages/mobile/MobileQueue'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'
import { useUiStore } from '../../store/uiStore'
import { useIsMobile } from '../../lib/useMediaQuery'

export default function AppShell() {
  const user = useAuthStore((s) => s.user)
  const loadLibrary = useLibraryStore((s) => s.load)
  const [playlists, setPlaylists] = useState([])
  const isMobile = useIsMobile()

  const nowPlayingOpen = useUiStore((s) => s.nowPlayingOpen)
  const queueOpen = useUiStore((s) => s.queueOpen)

  useEffect(() => {
    if (user) loadLibrary()
  }, [user, loadLibrary])

  useEffect(() => {
    if (!user) {
      setPlaylists([])
      return
    }
    let alive = true
    endpoints
      .playlists()
      .then(({ data }) => alive && setPlaylists(data.playlists || []))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user])

  // ---- Mobile (Stitch) shell -------------------------------------------------
  // The Stitch screens carry their own header, bottom nav and mini-player, so
  // this branch renders no sidebar, top bar or desktop padding. Desktop never
  // reaches this code path, keeping its markup and styling identical.
  if (isMobile) {
    return (
      <div className="min-h-screen bg-surface">
        <div
          style={{
            paddingBottom: nowPlayingOpen || queueOpen ? 0 : undefined,
          }}
        >
          <Outlet />
        </div>

        <MobileMiniPlayer />
        <MobileNav />

        {/* Queue is a full-screen surface on mobile. It sits above Now Playing
            so opening it from the player shows the queue, and its back arrow
            returns to the player — matching the Stitch flow. */}
        {queueOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 65, background: '#090909', overflowY: 'auto' }}>
            <MobileQueue />
          </div>
        )}

        {/* Stitch Now Playing overlay, driven by the same global player. */}
        {nowPlayingOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto' }}>
            <MobileNowPlaying />
          </div>
        )}
      </div>
    )
  }

  // ---- Desktop shell (unchanged) --------------------------------------------
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-gutter-sm p-gutter-sm pb-0 items-start">
        <Sidebar playlists={playlists} />
        <main className="bg-surface-container lg:rounded lg:border lg:border-outline-variant flex flex-col min-w-0 min-h-[calc(100vh-2rem)]">
          <TopBar />
          <div className="flex-1 pb-[160px] lg:pb-[110px]">
            <Outlet />
          </div>
        </main>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30">
        <PlayerBar />
      </div>

      <QueuePanel />
      <NowPlayingFull />
    </div>
  )
}
