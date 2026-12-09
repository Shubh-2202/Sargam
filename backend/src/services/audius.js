import axios from 'axios'
import { ApiError } from '../utils/ApiError.js'

const BASE = 'https://api.audius.co/v1'
const APP_NAME = 'SARGAM'

const client = axios.create({
  baseURL: BASE,
  timeout: 12000,
})

client.interceptors.request.use((config) => {
  config.params = { ...(config.params || {}), app_name: APP_NAME }
  if (process.env.AUDIUS_API_KEY) {
    config.headers['x-api-key'] = process.env.AUDIUS_API_KEY
  }
  return config
})

function unwrap(res) {
  return res?.data?.data
}

/**
 * Audius returns some single-resource endpoints (`/playlists/:id`, and
 * occasionally `/tracks/:id`) wrapped in a one-element array. Normalize that
 * shape so callers always get the object they expect.
 */
function first(value) {
  return Array.isArray(value) ? value[0] : value
}

function asArray(value) {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}

function pickArtwork(artwork) {
  if (!artwork) return { url: '', mirrors: [] }
  return {
    url: artwork['480x480'] || artwork['1000x1000'] || artwork['150x150'] || '',
    mirrors: Array.isArray(artwork.mirrors) ? artwork.mirrors : [],
  }
}

function buildMirrorVariants(url, mirrors) {
  if (!url || !Array.isArray(mirrors) || mirrors.length === 0) return []
  let path = ''
  try {
    path = new URL(url).pathname
  } catch {
    return []
  }
  return mirrors.map((host) => {
    try {
      return new URL(path, host).toString()
    } catch {
      return ''
    }
  }).filter(Boolean)
}

export function normalizeTrack(t) {
  const item = first(t)
  if (!item) return null
  const art = pickArtwork(item.artwork)
  const user = item.user || {}
  return {
    id: item.id,
    provider: 'audius',
    title: item.title || 'Untitled',
    artist: user.name || user.handle || 'Unknown artist',
    artistId: user.id || '',
    artistHandle: user.handle || '',
    artistVerified: Boolean(user.is_verified),
    album: item.album_backlink?.playlist_name || '',
    genre: item.genre || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    duration: item.duration || 0,
    permalink: item.permalink ? `https://audius.co${item.permalink}` : '',
    playCount: item.play_count || 0,
    favoriteCount: item.favorite_count || 0,
    isStreamable: item.is_streamable !== false && item.access?.stream !== false,
    mood: item.mood || '',
    tags: item.tags || '',
  }
}

export function normalizeArtist(u) {
  const item = first(u)
  if (!item) return null
  const art = pickArtwork(item.profile_picture)
  const cover = pickArtwork(item.cover_photo)
  return {
    id: item.id,
    name: item.name || item.handle,
    handle: item.handle || '',
    bio: item.bio || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    coverPhoto: cover.url,
    followers: item.follower_count || 0,
    trackCount: item.track_count || 0,
    verified: Boolean(item.is_verified),
  }
}

export function normalizePlaylist(p) {
  const item = first(p)
  if (!item) return null
  const art = pickArtwork(item.artwork)
  const user = item.user || {}
  return {
    id: item.id,
    name: item.playlist_name || item.playlistName || 'Playlist',
    description: item.description || '',
    owner: user.name || user.handle || 'Audius',
    ownerId: user.id || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    trackCount: item.track_count || item.total_play_count || 0,
    isAlbum: Boolean(item.is_album),
    tracks: Array.isArray(item.tracks) ? item.tracks.map(normalizeTrack).filter(Boolean) : [],
  }
}

export const audius = {
  async searchTracks(query, limit = 24) {
    const res = await client.get('/tracks/search', {
      params: { query, limit, sort_method: 'relevant' },
    })
    return asArray(unwrap(res)).map(normalizeTrack).filter((t) => t && t.isStreamable)
  },

  async searchArtists(query, limit = 12) {
    const res = await client.get('/users/search', { params: { query, limit } })
    return asArray(unwrap(res)).map(normalizeArtist).filter(Boolean)
  },

  async searchPlaylists(query, limit = 12) {
    const res = await client.get('/playlists/search', { params: { query, limit } })
    return asArray(unwrap(res)).map(normalizePlaylist).filter(Boolean)
  },

  async getTrending({ genre, time = 'week', limit = 24 } = {}) {
    const params = { time, limit }
    if (genre) params.genre = genre
    const res = await client.get('/tracks/trending', { params })
    return asArray(unwrap(res)).map(normalizeTrack).filter((t) => t && t.isStreamable)
  },

  async getUndergroundTrending(limit = 12) {
    try {
      const res = await client.get('/tracks/trending/underground', {
        params: { limit },
      })
      return asArray(unwrap(res)).map(normalizeTrack).filter(Boolean)
    } catch {
      return []
    }
  },

  async getTrack(trackId) {
    const res = await client.get(`/tracks/${trackId}`)
    return normalizeTrack(unwrap(res))
  },

  async getTrackRaw(trackId) {
    const res = await client.get(`/tracks/${trackId}`)
    return first(unwrap(res))
  },

  async getArtist(artistId) {
    const res = await client.get(`/users/${artistId}`)
    return normalizeArtist(unwrap(res))
  },

  async getArtistTracks(artistId, limit = 20) {
    const res = await client.get(`/users/${artistId}/tracks`, {
      params: { limit, sort: 'plays' },
    })
    return asArray(unwrap(res)).map(normalizeTrack).filter(Boolean)
  },

  async getPlaylist(playlistId) {
    const res = await client.get(`/playlists/${playlistId}`)
    return normalizePlaylist(unwrap(res))
  },

  /**
   * Resolve a playable stream URL. The API embeds short-lived signed URLs in
   * track.stream.url. We prefer that, then fall back to the mirror hosts.
   */
  async resolveStreamUrl(trackId) {
    const raw = await this.getTrackRaw(trackId)
    if (!raw || raw.is_streamable === false) {
      throw ApiError.notFound('This track is not streamable')
    }

    const primary = raw.stream?.url
    const mirrorHosts = raw.stream?.mirrors || []
    const candidates = [primary, ...buildMirrorVariants(primary, mirrorHosts)].filter(
      Boolean
    )

    if (candidates.length === 0) {
      // Some tracks expose only a CID. Fall back to cidstream path on a host.
      const cid = raw.track_cid
      const host = mirrorHosts[0]
      if (cid && host) candidates.push(`${host}/tracks/cidstream/${cid}`)
    }

    if (candidates.length === 0) {
      throw ApiError.notFound('No stream available for this track')
    }

    return { candidates, track: normalizeTrack(raw) }
  },
}
