import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import MobileNav from './MobileNav'
import MobileMiniPlayer from './MobileMiniPlayer'
import QueuePanel from '../player/QueuePanel'
import NowPlayingFull from '../player/NowPlayingFull'
import MobileNowPlaying from '../../pages/mobile/MobileNowPlaying'
import MobileQueue from '../../pages/mobile/MobileQueue'
import DesktopShell from '../desktop/DesktopShell'
import Doodles from '../decor/Doodles'
import { useUiStore } from '../../store/uiStore'
import { usePlayerStore } from '../../store/playerStore'
import { useAuthStore } from '../../store/authStore'
import { useAudioStore } from '../../store/audioStore'
import { useIsMobile } from '../../lib/useMediaQuery'

function doodleVariant(pathname) {
  if (pathname.startsWith('/search')) return 'search'
  if (pathname.startsWith('/liked')) return 'liked'
  if (pathname.startsWith('/library')) return 'library'
  if (pathname.startsWith('/playlist') || pathname.startsWith('/album')) return 'detail'
  if (pathname.startsWith('/artist')) return 'detail'
  if (pathname.startsWith('/profile') || pathname.startsWith('/settings')) return 'profile'
  if (pathname.startsWith('/queue')) return 'queue'
  return 'home'
}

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
  const location = useLocation()

  const nowPlayingOpen = useUiStore((s) => s.nowPlayingOpen)
  const queueOpen = useUiStore((s) => s.queueOpen)
  const doodlesEnabled = useUiStore((s) => s.doodlesEnabled)
  const hasTrack = usePlayerStore((s) => Boolean(s.current))
  const user = useAuthStore((s) => s.user)
  const eqSettings = user?.settings?.equalizer
  const autoplay = user?.settings?.autoplay ?? true

  // Adopt the account's saved equalizer the first time this user signs in.
  useEffect(() => {
    if (user?.id) {
      useAudioStore.getState().hydrateFromUser(eqSettings, user.id)
    }
  }, [user?.id, eqSettings])

  // Keep the player's end-of-queue discovery in sync with the account setting.
  useEffect(() => {
    usePlayerStore.getState().setAutoplay(autoplay)
  }, [autoplay])

  // ---- Mobile + tablet (unchanged) -----------------------------------------
  if (isMobile) {
    return (
      <div className={`sgm-shell ${hasTrack ? 'sgm-shell--has-track' : ''}`}>
        {/* Decorative doodles behind the mobile content, never interactive. */}
        {doodlesEnabled && <Doodles variant={doodleVariant(location.pathname)} kind="mobile" />}

        <div style={{ position: 'relative', zIndex: 10 }}>
          <Outlet />
        </div>

        <MobileMiniPlayer />
        <MobileNav />

        {queueOpen && (
          <div
            className="sgm-overlay sgm-overlay--queue"
            style={{ position: 'fixed', inset: 0, zIndex: 65, background: '#090909', overflowY: 'auto' }}
          >
            <MobileQueue />
          </div>
        )}

        {nowPlayingOpen && (
          <div className="sgm-overlay sgm-overlay--np" style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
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
