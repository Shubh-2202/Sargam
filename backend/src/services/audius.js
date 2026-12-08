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
  if (!t) return null
  const art = pickArtwork(t.artwork)
  const user = t.user || {}
  return {
    id: t.id,
    provider: 'audius',
    title: t.title || 'Untitled',
    artist: user.name || user.handle || 'Unknown artist',
    artistId: user.id || '',
    artistHandle: user.handle || '',
    artistVerified: Boolean(user.is_verified),
    album: t.album_backlink?.playlist_name || '',
    genre: t.genre || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    duration: t.duration || 0,
    permalink: t.permalink ? `https://audius.co${t.permalink}` : '',
    playCount: t.play_count || 0,
    favoriteCount: t.favorite_count || 0,
    isStreamable: t.is_streamable !== false && t.access?.stream !== false,
    mood: t.mood || '',
    tags: t.tags || '',
  }
}

export function normalizeArtist(u) {
  if (!u) return null
  const art = pickArtwork(u.profile_picture)
  const cover = pickArtwork(u.cover_photo)
  return {
    id: u.id,
    name: u.name || u.handle,
    handle: u.handle || '',
    bio: u.bio || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    coverPhoto: cover.url,
    followers: u.follower_count || 0,
    trackCount: u.track_count || 0,
    verified: Boolean(u.is_verified),
  }
}

export function normalizePlaylist(p) {
  if (!p) return null
  const art = pickArtwork(p.artwork)
  const user = p.user || {}
  return {
    id: p.id,
    name: p.playlist_name || p.playlistName || 'Playlist',
    description: p.description || '',
    owner: user.name || user.handle || 'Audius',
    ownerId: user.id || '',
    artwork: art.url,
    mirrors: [...art.mirrors, ...buildMirrorVariants(art.url, art.mirrors)],
    trackCount: p.track_count || p.total_play_count || 0,
    isAlbum: Boolean(p.is_album),
    tracks: Array.isArray(p.tracks) ? p.tracks.map(normalizeTrack).filter(Boolean) : [],
  }
}

export const audius = {
  async searchTracks(query, limit = 24) {
    const res = await client.get('/tracks/search', {
      params: { query, limit, sort_method: 'relevant' },
    })
    return (unwrap(res) || []).map(normalizeTrack).filter((t) => t && t.isStreamable)
  },

  async searchArtists(query, limit = 12) {
    const res = await client.get('/users/search', { params: { query, limit } })
    return (unwrap(res) || []).map(normalizeArtist).filter(Boolean)
  },

  async searchPlaylists(query, limit = 12) {
    const res = await client.get('/playlists/search', { params: { query, limit } })
    return (unwrap(res) || []).map(normalizePlaylist).filter(Boolean)
  },

  async getTrending({ genre, time = 'week', limit = 24 } = {}) {
    const params = { time, limit }
    if (genre) params.genre = genre
    const res = await client.get('/tracks/trending', { params })
    return (unwrap(res) || []).map(normalizeTrack).filter((t) => t && t.isStreamable)
  },

  async getUndergroundTrending(limit = 12) {
    try {
      const res = await client.get('/tracks/trending/underground', {
        params: { limit },
      })
      return (unwrap(res) || []).map(normalizeTrack).filter(Boolean)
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
    return unwrap(res)
  },

  async getArtist(artistId) {
    const res = await client.get(`/users/${artistId}`)
    return normalizeArtist(unwrap(res))
  },

  async getArtistTracks(artistId, limit = 20) {
    const res = await client.get(`/users/${artistId}/tracks`, {
      params: { limit, sort: 'plays' },
    })
    return (unwrap(res) || []).map(normalizeTrack).filter(Boolean)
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
