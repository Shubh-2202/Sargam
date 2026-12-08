import axios from 'axios'
import { ApiError } from '../utils/ApiError.js'

/**
 * YouTube provider via Invidious (no API key required).
 *
 * Invidious instances are community-run and flaky, so we try a list in order
 * and cache the first working one. Playback happens client-side through the
 * official YouTube IFrame API — this service only does search/metadata.
 */

const INSTANCES = [
  'https://invidious.f5.si',
  'https://yewtu.be',
  'https://invidious.privacyredirect.com',
  'https://iv.melmac.space',
  'https://invidious.nerdvpn.de',
  'https://inv.nadeko.net',
]

const HINDI_SEED_QUERIES = [
  'bollywood new song 2024',
  'hindi song arijit singh',
  'punjabi song 2024',
  'hindi romantic song',
  'bollywood song shreya ghoshal',
  'new hindi song 2024',
  'hindi song 2025',
  'latest bollywood song',
  'punjabi new song',
  'hindi party song',
  'arijit singh new song',
  'bollywood trending song',
]

// Trending is bucketed so every client in a window sees the same feed (stable
// UI, no reshuffle on reload) while the feed still turns over over time.
const TRENDING_TTL_MS = 45 * 60 * 1000
const trendingCache = new Map()

// Individual songs run a few minutes; jukeboxes/compilations run 20-60+ min.
const MIN_SONG_SECONDS = 60
const MAX_SONG_SECONDS = 900

let preferredInstance = null

function clientFor(instance) {
  return axios.create({
    baseURL: instance,
    timeout: 12000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
      Accept: 'application/json',
    },
  })
}

async function tryInstances(path, params) {
  const order = preferredInstance
    ? [preferredInstance, ...INSTANCES.filter((i) => i !== preferredInstance)]
    : INSTANCES

  let lastError
  for (const instance of order) {
    try {
      const res = await clientFor(instance).get(path, { params })
      if (Array.isArray(res.data) || (res.data && typeof res.data === 'object')) {
        preferredInstance = instance
        return res.data
      }
    } catch (err) {
      lastError = err
    }
  }
  throw lastError || new Error('All Invidious instances failed')
}

function pickThumbnail(videoId) {
  // Use Google's official thumbnail CDN. maxres (1280x720) is the sharpest;
  // clients fall back to sd/hq automatically when a video lacks it.
  if (!videoId) return ''
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`
}

export function normalizeVideo(v) {
  if (!v || !v.videoId) return null
  return {
    id: v.videoId,
    provider: 'youtube',
    title: v.title || 'Untitled',
    artist: v.author || 'YouTube',
    artistId: v.authorId || '',
    album: '',
    genre: '',
    artwork: pickThumbnail(v.videoId),
    mirrors: [],
    duration: Number(v.lengthSeconds) || 0,
    permalink: `https://www.youtube.com/watch?v=${v.videoId}`,
    playCount: Number(v.viewCount) || 0,
    favoriteCount: 0,
    isStreamable: true,
  }
}

function isSongLength(seconds) {
  const s = Number(seconds) || 0
  return s >= MIN_SONG_SECONDS && s <= MAX_SONG_SECONDS
}

function rotateQueries(bucket, count) {
  // Deterministic per-bucket rotation over the seed pool.
  const start = bucket % HINDI_SEED_QUERIES.length
  const out = []
  for (let i = 0; i < Math.min(count, HINDI_SEED_QUERIES.length); i += 1) {
    out.push(HINDI_SEED_QUERIES[(start + i) % HINDI_SEED_QUERIES.length])
  }
  return out
}

function uniqueById(list) {
  const seen = new Set()
  const out = []
  for (const v of list) {
    if (v && v.id && !seen.has(v.id)) {
      seen.add(v.id)
      out.push(v)
    }
  }
  return out
}

function orderBySongs(list) {
  // Put song-length videos first, long compilations after — keeps plenty of
  // results while surfacing real tracks at the top.
  const songs = list.filter((v) => isSongLength(v.duration))
  const rest = list.filter((v) => !isSongLength(v.duration))
  return [...songs, ...rest]
}

export const youtube = {
  async search(query, limit = 20) {
    const data = await tryInstances('/api/v1/search', {
      q: query,
      type: 'video',
      sort_by: 'relevance',
    })
    const normalized = (data || [])
      .filter((v) => v.type === 'video' && v.videoId && v.lengthSeconds)
      .map(normalizeVideo)
      .filter(Boolean)
    return orderBySongs(normalized).slice(0, limit)
  },

  async searchMusic(query, limit = 20) {
    // Add a light "song" bias so broad queries (e.g. "bollywood") surface
    // individual tracks instead of page after page of jukebox compilations.
    const biased = /\b(song|songs|video|lyrical)\b/i.test(query)
      ? query
      : `${query} song`

    let data = []
    try {
      data = await tryInstances('/api/v1/search', {
        q: biased,
        type: 'video',
        sort_by: 'relevance',
      })
    } catch {
      data = []
    }

    let normalized = (data || [])
      .filter((v) => v.type === 'video' && v.videoId)
      .map(normalizeVideo)
      .filter(Boolean)

    // If the biased query only yielded compilations, retry the raw query so we
    // never return an empty list.
    if (!normalized.some((v) => isSongLength(v.duration))) {
      try {
        const raw = await tryInstances('/api/v1/search', {
          q: query,
          type: 'video',
          sort_by: 'relevance',
        })
        normalized = (raw || [])
          .filter((v) => v.type === 'video' && v.videoId)
          .map(normalizeVideo)
          .filter(Boolean)
          .concat(normalized)
      } catch {
        /* keep what we have */
      }
    }

    const seen = new Set()
    const unique = []
    for (const v of normalized) {
      if (!seen.has(v.id)) {
        seen.add(v.id)
        unique.push(v)
      }
    }
    return orderBySongs(unique).slice(0, limit)
  },

  async regionTrending(region = 'IN', limit = 30) {
    // Real Invidious region trends. `type=Music` is supported by most
    // instances; if it is ignored we filter to song-length videos below.
    try {
      const data = await tryInstances('/api/v1/trending', { region, type: 'Music' })
      const normalized = (Array.isArray(data) ? data : [])
        .filter((v) => v.videoId)
        .map(normalizeVideo)
        .filter(Boolean)
      return orderBySongs(uniqueById(normalized)).slice(0, limit)
    } catch {
      return []
    }
  },

  async trending(limit = 24, { force = false } = {}) {
    // Invidious "trending" is region-based, not music-focused, so we combine
    // real India trends (when the instance supports it) with curated Hindi
    // searches. The query set rotates per time bucket so the feed actually
    // changes over time, while every request inside the same bucket returns
    // the identical list (no reshuffling on reload or re-render).
    const bucket = Math.floor(Date.now() / TRENDING_TTL_MS)
    const cacheKey = `${bucket}:${limit}`
    const cached = trendingCache.get(cacheKey)
    if (!force && cached && Date.now() - cached.at < TRENDING_TTL_MS) return cached.tracks

    const pool = rotateQueries(bucket, 5)
    const perQuery = Math.max(6, Math.ceil(limit / pool.length) + 3)
    const [regionTracks, ...resultLists] = await Promise.all([
      this.regionTrending('IN', limit).catch(() => []),
      ...pool.map((q) => this.search(q, perQuery).catch(() => [])),
    ])

    const seen = new Set()
    const merged = []
    for (const list of [regionTracks, ...resultLists]) {
      for (const track of list) {
        if (track && track.id && !seen.has(track.id)) {
          seen.add(track.id)
          merged.push(track)
        }
      }
    }

    const tracks = orderBySongs(merged).slice(0, limit)
    if (tracks.length === 0 && cached) return cached.tracks

    trendingCache.set(cacheKey, { at: Date.now(), tracks })
    // Drop older buckets so the map cannot grow unbounded.
    for (const key of trendingCache.keys()) {
      if (!key.startsWith(`${bucket}:`)) trendingCache.delete(key)
    }
    return tracks
  },

  async getVideo(id) {
    try {
      const data = await tryInstances(`/api/v1/videos/${id}`, {})
      if (!data || !data.title) return null
      return normalizeVideo({
        videoId: data.videoId || id,
        title: data.title,
        author: data.author,
        authorId: data.authorId,
        lengthSeconds: data.lengthSeconds,
        viewCount: data.viewCount,
        videoThumbnails: data.videoThumbnails,
      })
    } catch {
      throw ApiError.notFound('Video not found')
    }
  },
}
