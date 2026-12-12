import axios from 'axios'
import { withCache, warmImages } from './mediaCache'
import { bestArtwork } from './artwork'

/**
 * Central backend URL configuration.
 *
 * Dev:  leave VITE_API_URL unset → the Vite proxy forwards `/api` to :5000.
 * Prod: set VITE_API_URL to the deployed API root, e.g.
 *       VITE_API_URL=https://sargam-api.onrender.com/api
 * Trailing slashes are normalized so request paths never double up.
 */
const rawBase = import.meta.env.VITE_API_URL || '/api'
const baseURL = rawBase.replace(/\/+$/, '')

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20000,
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'Something went wrong'
    const details = error.response?.data?.error?.details
    return Promise.reject(
      Object.assign(new Error(message), {
        status: error.response?.status,
        details,
      })
    )
  }
)

/** Prefetch covers for a freshly loaded list so first paint has them cached. */
function warmTracks(data) {
  try {
    if (data && Array.isArray(data.tracks)) {
      // Warm the SAME (right-sized) URLs the cards will request, so they hit the
      // browser cache instantly instead of downloading full-res art twice.
      warmImages(data.tracks.map((track) => track && bestArtwork(track.artwork, track.mirrors, 544)))
    }
  } catch {
    /* ignore */
  }
  return data
}

const TTL = {
  search: 10 * 60 * 1000,
  trending: 15 * 60 * 1000,
  related: 30 * 60 * 1000,
  curated: 30 * 60 * 1000,
  artist: 30 * 60 * 1000,
}

// Instant in-memory search cache: repeat queries and backspacing resolve
// synchronously, without waiting on IndexedDB or the network. Bounded so memory
// stays flat.
const searchMem = new Map()
const SEARCH_MEM_MAX = 120

function rememberSearch(key, data) {
  searchMem.delete(key)
  searchMem.set(key, { at: Date.now(), data })
  while (searchMem.size > SEARCH_MEM_MAX) searchMem.delete(searchMem.keys().next().value)
}

// Wake the API (Render free tier sleeps when idle). Called on app load, on a
// slow interval, and when the user focuses the search box so the first search
// isn't paying a cold start.
let lastWarmAt = 0
export function warmApi() {
  const now = Date.now()
  if (now - lastWarmAt < 30000) return
  lastWarmAt = now
  Promise.resolve(api.get('/health', { timeout: 6000 })).catch(() => {})
}

export const endpoints = {
  // auth
  register: (body) => api.post('/auth/register', body),
  login: (body) => api.post('/auth/login', body),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  forgot: (body) => api.post('/auth/forgot', body),
  reset: (body) => api.post('/auth/reset', body),

  // music
  search: (q, type = 'all', provider = 'youtube', params = {}) => {
    const key = `search:v2:${provider}:${type}:${JSON.stringify(params)}:${String(q).trim().toLowerCase()}`
    const hot = searchMem.get(key)
    if (hot && Date.now() - hot.at < TTL.search) {
      return Promise.resolve({ data: hot.data, cached: true })
    }
    const load = async () => {
      const res = await api.get('/music/search', { params: { q, type, provider, ...params } })
      warmTracks(res.data)
      rememberSearch(key, res.data)
      return res
    }
    return withCache(key, load, { ttl: TTL.search }).then((res) => {
      if (res?.data) rememberSearch(key, res.data)
      return res
    })
  },
  // Fast typeahead suggestions (tiny payload) so the search bar gives instant
  // feedback while the full song search resolves.
  suggestions: (q) => api.get('/music/suggest', { params: { q } }),
  trending: (params = {}) => {
    const load = async () => {
      const res = await api.get('/music/trending', {
        params: { provider: 'youtube', ...params },
      })
      warmTracks(res.data)
      return res
    }
    if (params.force) return load()
    return withCache(`trending:v2:${JSON.stringify(params)}`, load, { ttl: TTL.trending })
  },
  related: (id, params = {}) => {
    const load = async () => {
      const res = await api.get(`/music/related/${id}`, { params })
      warmTracks(res.data)
      return res
    }
    return withCache(`related:v2:${id}:${JSON.stringify(params)}`, load, { ttl: TTL.related })
  },
  // Personalized and cheap; not persisted to avoid cross-user leakage.
  forYou: (params) => api.get('/music/for-you', { params }),
  onRepeat: (params = {}) => {
    const load = async () => {
      const res = await api.get('/music/on-repeat', { params })
      warmTracks(res.data)
      return res
    }
    return withCache(`onRepeat:v2:${JSON.stringify(params)}`, load, { ttl: TTL.curated })
  },
  curated: (id, params = {}) => {
    const load = async () => {
      const res = await api.get(`/music/curated/${id}`, { params })
      warmTracks(res.data)
      return res
    }
    return withCache(`curated:v2:${id}:${JSON.stringify(params)}`, load, { ttl: TTL.curated })
  },
  track: (id, provider = 'youtube') => api.get(`/music/track/${id}`, { params: { provider } }),
  artist: (id, params = {}) => {
    const load = async () => {
      const res = await api.get(`/music/artist/${id}`, { params })
      warmTracks(res.data)
      return res
    }
    return withCache(`artist:${id}:${JSON.stringify(params)}`, load, { ttl: TTL.artist })
  },
  playlistMeta: (id) => api.get(`/music/playlist/${id}`),
  streamUrl: (id) => `${baseURL}/music/stream/${id}`,
  // Audio fallback for YouTube videos that can't be embedded (error 150).
  youtubeAudio: (id) => `${baseURL}/music/audio/${id}`,
  // Lyrics are looked up by title/artist (no provider exposes them per id).
  lyrics: (title, artist, duration) =>
    api.get('/music/lyrics', { params: { title, artist, duration } }),

  // playlists
  playlists: () => api.get('/playlists'),
  playlist: (id) => api.get(`/playlists/${id}`),
  createPlaylist: (body) => api.post('/playlists', body),
  updatePlaylist: (id, body) => api.put(`/playlists/${id}`, body),
  deletePlaylist: (id) => api.delete(`/playlists/${id}`),
  addTracks: (id, trackIds, tracks = []) =>
    api.post(`/playlists/${id}/tracks`, { trackIds, tracks }),
  removeTrack: (id, trackId) =>
    api.delete(`/playlists/${id}/tracks/${trackId}`),
  reorderTracks: (id, trackIds) =>
    api.put(`/playlists/${id}/reorder`, { trackIds }),

  // library
  // `track` carries the client's already-loaded metadata so the server can
  // cache YouTube tracks, which Audius cannot resolve by id.
  library: () => api.get('/library'),
  like: (trackId, track) => api.post(`/library/like/${trackId}`, track ? { track } : undefined),
  unlike: (trackId) => api.delete(`/library/like/${trackId}`),
  saveAlbum: (id, album) => api.post(`/library/save-album/${id}`, { album }),
  unsaveAlbum: (id) => api.delete(`/library/save-album/${id}`),
  follow: (artistId, artist) => api.post(`/library/follow/${artistId}`, { artist }),
  unfollow: (artistId) => api.delete(`/library/follow/${artistId}`),
  recent: (trackId, track) => api.post(`/library/recent/${trackId}`, track ? { track } : undefined),

  // users
  updateProfile: (body) => api.patch('/users/me', body),
  updateSettings: (body) => api.patch('/users/me/settings', body),
}

export { baseURL }
