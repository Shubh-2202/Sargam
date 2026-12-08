import { Outlet } from 'react-router-dom'
import MobileNav from './MobileNav'
import MobileMiniPlayer from './MobileMiniPlayer'
import QueuePanel from '../player/QueuePanel'
import NowPlayingFull from '../player/NowPlayingFull'
import MobileNowPlaying from '../../pages/mobile/MobileNowPlaying'
import MobileQueue from '../../pages/mobile/MobileQueue'
import DesktopShell from '../desktop/DesktopShell'
import { useUiStore } from '../../store/uiStore'
import { useIsMobile } from '../../lib/useMediaQuery'

/**
 * Application shell switch.
 *
 * ≥1024px -> DesktopShell (Spotify-inspired three-column layout)
 * <1024px -> unchanged mobile / tablet shell
 *
 * The breakpoint matches the existing `lg` boundary so mobile and tablet keep
 * exactly the UI they had before the desktop redesign.
 */
export default function AppShell() {
  const isMobile = useIsMobile()

  const nowPlayingOpen = useUiStore((s) => s.nowPlayingOpen)
  const queueOpen = useUiStore((s) => s.queueOpen)

  // ---- Mobile + tablet (unchanged) -----------------------------------------
  if (isMobile) {
    return (
      <div className="min-h-screen bg-surface">
        <div style={{ paddingBottom: nowPlayingOpen || queueOpen ? 0 : undefined }}>
          <Outlet />
        </div>

        <MobileMiniPlayer />
        <MobileNav />

        {queueOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 65, background: '#090909', overflowY: 'auto' }}>
            <MobileQueue />
          </div>
        )}

        {nowPlayingOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto' }}>
            <MobileNowPlaying />
          </div>
        )}
      </div>
    )
  }

  // ---- Desktop (redesigned) -----------------------------------------------
  return (
    <>
      <DesktopShell />
      <QueuePanel />
      <NowPlayingFull />
    </>
  )
}
