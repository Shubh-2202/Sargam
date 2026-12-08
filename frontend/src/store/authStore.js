import { create } from 'zustand'
import { endpoints } from '../lib/api'
import { usePlayerStore } from './playerStore'
import { useLibraryStore } from './libraryStore'

/**
 * Centralized logout teardown.
 *
 * Every logout entry point must call this. Order is deliberate: playback is
 * stopped FIRST (while the audio/player references are still alive), then UI
 * and user state are cleared. Safe to call more than once.
 */
export function teardownSession() {
  try {
    usePlayerStore.getState().resetPlayback()
  } catch {
    /* never block logout on audio cleanup */
  }

  try {
    useLibraryStore.getState().reset()
  } catch {
    /* ignore */
  }
}

export const useAuthStore = create((set, get) => ({
  user: null,
  ready: false,
  loading: false,
  error: null,

  async init() {
    if (get().ready) return
    try {
      const { data } = await endpoints.me()
      set({ user: data.user, ready: true })
    } catch {
      set({ user: null, ready: true })
    }
  },

  async login(identifier, password) {
    set({ loading: true, error: null })
    try {
      const { data } = await endpoints.login({ identifier, password })
      set({ user: data.user, loading: false })
      return data.user
    } catch (err) {
      set({ loading: false, error: err.message })
      throw err
    }
  },

  async register(payload) {
    set({ loading: true, error: null })
    try {
      const { data } = await endpoints.register(payload)
      set({ user: data.user, loading: false })
      return data.user
    } catch (err) {
      set({ loading: false, error: err.message })
      throw err
    }
  },

  async logout() {
    // Stop playback immediately — do not wait on the network round-trip, so
    // audio cannot continue even if the server call hangs or fails.
    teardownSession()
    try {
      await endpoints.logout()
    } catch {
      /* the session is already cleared locally */
    } finally {
      set({ user: null })
    }
  },

  setUser(user) {
    set({ user })
  },

  clearError() {
    set({ error: null })
  },
}))
