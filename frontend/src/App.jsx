import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import ProtectedRoute from './routes/ProtectedRoute'
import { useAuthStore } from './store/authStore'
import { usePlayerStore } from './store/playerStore'
import { youtubeEngine } from './lib/youtubeEngine'

import Settings from './pages/Settings'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import NotFound from './pages/NotFound'

import ResponsivePage from './pages/ResponsivePage'
import MobileHome from './pages/mobile/MobileHome'
import MobileSearch from './pages/mobile/MobileSearch'
import MobileLibrary from './pages/mobile/MobileLibrary'
import MobileProfile from './pages/mobile/MobileProfile'
import MobileQueue from './pages/mobile/MobileQueue'
import MobileCollection from './pages/mobile/MobileCollection'
import MobileGenre from './pages/mobile/MobileGenre'
import MobileArtist from './pages/mobile/MobileArtist'
import MobileLikedSongs from './pages/mobile/MobileLikedSongs'
import MobileSettings from './pages/mobile/MobileSettings'

import DesktopHome from './pages/desktop/DesktopHome'
import DesktopSearch from './pages/desktop/DesktopSearch'
import DesktopLibrary from './pages/desktop/DesktopLibrary'
import DesktopLikedSongs from './pages/desktop/DesktopLikedSongs'
import DesktopCollection from './pages/desktop/DesktopCollection'
import DesktopGenre from './pages/desktop/DesktopGenre'
import DesktopArtist from './pages/desktop/DesktopArtist'
import DesktopTrending from './pages/desktop/DesktopTrending'

const MobilePlaylist = () => <MobileCollection kind="playlist" />
const MobileAlbum = () => <MobileCollection kind="album" />
const DesktopPlaylist = () => <DesktopCollection kind="playlist" />
const DesktopAlbum = () => <DesktopCollection kind="album" />

function useMediaSession() {
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    // After logout the handlers were cleared by resetPlayback(); only
    // re-register for a signed-in user so OS media keys do nothing on /login.
    if (!user) return
    const { next, prev, toggle } = usePlayerStore.getState()
    try {
      navigator.mediaSession.setActionHandler('play', toggle)
      navigator.mediaSession.setActionHandler('pause', toggle)
      navigator.mediaSession.setActionHandler('nexttrack', () => next(false))
      navigator.mediaSession.setActionHandler('previoustrack', prev)
    } catch {
      /* unsupported */
    }
  }, [user])
}

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return
      const el = e.target
      const tag = (el?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return
      // Never hijack Space on a focused control (button, link, switch, slider,
      // tab) — Space must activate that control, not toggle playback. The
      // global playback shortcut only applies when the page itself has focus.
      const interactive = el?.closest?.(
        'button, a, [role="button"], [role="switch"], [role="slider"], [role="tab"], [role="link"]'
      )
      const store = usePlayerStore.getState()
      if (e.code === 'Space') {
        if (interactive) return
        e.preventDefault()
        store.toggle()
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        store.next(false)
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        store.prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  const init = useAuthStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  // Warm the hidden YouTube player on the very first interaction so the first
  // track starts faster (the iframe API + player build otherwise happens on the
  // exact click that is supposed to begin playback).
  useEffect(() => {
    const warm = () => {
      try {
        youtubeEngine.preload()
      } catch {
        /* ignore */
      }
    }
    window.addEventListener('pointerdown', warm, { once: true, passive: true })
    window.addEventListener('keydown', warm, { once: true })
    return () => {
      window.removeEventListener('pointerdown', warm)
      window.removeEventListener('keydown', warm)
    }
  }, [])

  useMediaSession()
  useKeyboardShortcuts()

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Premium is temporarily disabled for the free-first launch. The page,
          subscription APIs, and Razorpay integration are kept intact in the
          codebase so this can be re-enabled by restoring the <Premium /> route. */}
      <Route path="/premium" element={<Navigate to="/" replace />} />

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route
          path="/"
          element={<ResponsivePage mobile={MobileHome} desktop={DesktopHome} />}
        />
        <Route
          path="/search"
          element={<ResponsivePage mobile={MobileSearch} desktop={DesktopSearch} />}
        />
        <Route path="/explore" element={<DesktopTrending />} />
        <Route path="/trending" element={<DesktopTrending />} />
        <Route
          path="/genre/:id"
          element={<ResponsivePage mobile={MobileGenre} desktop={DesktopGenre} />}
        />
        <Route
          path="/library"
          element={<ResponsivePage mobile={MobileLibrary} desktop={DesktopLibrary} />}
        />
        <Route
          path="/profile"
          element={<ResponsivePage mobile={MobileProfile} desktop={Settings} />}
        />
        <Route path="/queue" element={<MobileQueue />} />
        <Route
          path="/liked"
          element={<ResponsivePage mobile={MobileLikedSongs} desktop={DesktopLikedSongs} />}
        />
        <Route
          path="/playlist/meta/:id"
          element={<ResponsivePage mobile={MobileAlbum} desktop={DesktopAlbum} />}
        />
        <Route
          path="/playlist/:id"
          element={<ResponsivePage mobile={MobilePlaylist} desktop={DesktopPlaylist} />}
        />
        <Route
          path="/album/:id"
          element={<ResponsivePage mobile={MobileAlbum} desktop={DesktopAlbum} />}
        />
        <Route
          path="/artist/:id"
          element={<ResponsivePage mobile={MobileArtist} desktop={DesktopArtist} />}
        />
        <Route
          path="/settings"
          element={<ResponsivePage mobile={MobileSettings} desktop={Settings} />}
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
