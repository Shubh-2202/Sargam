import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import ProtectedRoute from './routes/ProtectedRoute'
import { useAuthStore } from './store/authStore'
import { usePlayerStore } from './store/playerStore'

import Home from './pages/Home'
import Search from './pages/Search'
import Trending from './pages/Trending'
import Library from './pages/Library'
import LikedSongs from './pages/LikedSongs'
import PlaylistDetail from './pages/PlaylistDetail'
import AlbumDetail from './pages/AlbumDetail'
import ArtistDetail from './pages/ArtistDetail'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import NotFound from './pages/NotFound'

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
      const tag = (e.target?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return
      const store = usePlayerStore.getState()
      if (e.code === 'Space') {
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
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/explore" element={<Trending />} />
        <Route path="/trending" element={<Trending />} />
        <Route path="/library" element={<Library />} />
        <Route path="/liked" element={<LikedSongs />} />
        <Route path="/playlist/meta/:id" element={<PlaylistDetail external />} />
        <Route path="/playlist/:id" element={<PlaylistDetail />} />
        <Route path="/album/:id" element={<AlbumDetail />} />
        <Route path="/artist/:id" element={<ArtistDetail />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
