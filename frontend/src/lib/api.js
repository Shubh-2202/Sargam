import axios from 'axios'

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

export const endpoints = {
  // auth
  register: (body) => api.post('/auth/register', body),
  login: (body) => api.post('/auth/login', body),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  forgot: (body) => api.post('/auth/forgot', body),
  reset: (body) => api.post('/auth/reset', body),

  // music
  search: (q, type = 'all', provider = 'youtube', params = {}) =>
    api.get('/music/search', { params: { q, type, provider, ...params } }),
  trending: (params) => api.get('/music/trending', { params: { provider: 'youtube', ...params } }),
  related: (id, params) => api.get(`/music/related/${id}`, { params }),
  forYou: (params) => api.get('/music/for-you', { params }),
  onRepeat: (params) => api.get('/music/on-repeat', { params }),
  curated: (id, params) => api.get(`/music/curated/${id}`, { params }),
  track: (id, provider = 'youtube') => api.get(`/music/track/${id}`, { params: { provider } }),
  artist: (id, params = {}) => api.get(`/music/artist/${id}`, { params }),
  playlistMeta: (id) => api.get(`/music/playlist/${id}`),
  streamUrl: (id) => `${baseURL}/music/stream/${id}`,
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
