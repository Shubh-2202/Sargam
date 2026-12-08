import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import MobileNav from './MobileNav'
import MobileMiniPlayer from './MobileMiniPlayer'
import PlayerBar from '../player/PlayerBar'
import QueuePanel from '../player/QueuePanel'
import NowPlayingFull from '../player/NowPlayingFull'
import { endpoints } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useLibraryStore } from '../../store/libraryStore'

export default function AppShell() {
  const user = useAuthStore((s) => s.user)
  const loadLibrary = useLibraryStore((s) => s.load)
  const [playlists, setPlaylists] = useState([])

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
        <div className="lg:hidden">
          <MobileMiniPlayer />
          <MobileNav />
        </div>
        <PlayerBar />
      </div>

      <QueuePanel />
      <NowPlayingFull />
    </div>
  )
}
