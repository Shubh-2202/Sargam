import axios from 'axios'
import { ApiError } from '../utils/ApiError.js'

/**
 * YouTube provider.
 *
 * Every public YouTube front-end is unreliable from datacenter IPs (Render),
 * and a single Invidious instance dying took search down completely. So three
 * independent sources are tried in order, each one a full fallback:
 *
 *   1. Invidious — community instances, richest metadata. Frequently offline
 *                  or returning 403 for cloud IPs.
 *   2. Piped     — alternative front-end API, a different instance pool.
 *   3. InnerTube — YouTube's own web API (no key, no auth). Most stable, used
 *                  as the last resort so search never degrades to empty.
 *
 * Playback still happens client-side through the official YouTube IFrame API;
 * this service only resolves search + metadata.
 */

const INSTANCES = [
  'https://invidious.f5.si',
  'https://yewtu.be',
  'https://invidious.privacyredirect.com',
  'https://iv.melmac.space',
  'https://invidious.nerdvpn.de',
  'https://inv.nadeko.net',
]

const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
  'https://pipedapi.drgns.space',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.reallyaweso.me',
  'https://pipedapi.adminforge.de',
]

const INNERTUBE_URL = 'https://www.youtube.com/youtubei/v1/search'
const INNERTUBE_NEXT_URL = 'https://www.youtube.com/youtubei/v1/next'
const INNERTUBE_CONTEXT = {
  client: {
    clientName: 'WEB',
    clientVersion: '2.20240101.00.00',
    hl: 'en',
    gl: 'IN',
  },
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
  Accept: 'application/json',
}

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
let preferredPiped = null

/**
 * Circuit breaker. Walking every dead Invidious instance costs ~12s each, so a
 * search could take 40s+ while the browser gave up. Once a source fails
 * outright it is skipped for a cooldown, letting requests jump straight to the
 * source that is actually alive.
 */
const SOURCE_COOLDOWN_MS = 5 * 60 * 1000
const sourceDownUntil = new Map()

function sourceAvailable(name) {
  const until = sourceDownUntil.get(name)
  return !until || Date.now() > until
}

function markSourceDown(name) {
  sourceDownUntil.set(name, Date.now() + SOURCE_COOLDOWN_MS)
}

function markSourceUp(name) {
  sourceDownUntil.delete(name)
}

/**
 * Search cache. Typing in the search box fires a request per keystroke-ish
 * query, and several friends searching the same popular songs would otherwise
 * multiply load on the upstream sources.
 */
const SEARCH_TTL_MS = 10 * 60 * 1000
const SEARCH_CACHE_MAX = 300
const searchCache = new Map()

function cacheGet(key) {
  const hit = searchCache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > SEARCH_TTL_MS) {
    searchCache.delete(key)
    return null
  }
  return hit.tracks
}

function cacheSet(key, tracks) {
  searchCache.set(key, { at: Date.now(), tracks })
  if (searchCache.size > SEARCH_CACHE_MAX) {
    // Map preserves insertion order, so the first key is the oldest.
    searchCache.delete(searchCache.keys().next().value)
  }
}

function clientFor(instance) {
  return axios.create({
    baseURL: instance,
    timeout: 12000,
    headers: BROWSER_HEADERS,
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

async function pipedRequest(path, params) {
  const order = preferredPiped
    ? [preferredPiped, ...PIPED_INSTANCES.filter((i) => i !== preferredPiped)]
    : PIPED_INSTANCES

  let lastError
  for (const base of order) {
    try {
      const res = await axios.get(`${base}${path}`, {
        params,
        timeout: 12000,
        headers: BROWSER_HEADERS,
      })
      if (res.data && typeof res.data === 'object') {
        preferredPiped = base
        return res.data
      }
    } catch (err) {
      lastError = err
    }
  }
  throw lastError || new Error('All Piped instances failed')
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

/** "3:45" / "1:02:33" -> seconds. */
function parseDurationText(text) {
  if (!text) return 0
  const parts = String(text)
    .split(':')
    .map((part) => Number(String(part).replace(/[^\d]/g, '')))
  if (!parts.length || parts.some((n) => Number.isNaN(n))) return 0
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return parts[0]
}

/** "1,234,567 views" -> 1234567 */
function parseCountText(text) {
  if (!text) return 0
  const digits = String(text).replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
}

/** Piped `/search` item -> normalized track. */
function pipedToTrack(item) {
  if (!item || item.type !== 'stream' || !item.url) return null
  const videoId = String(item.url).split('v=')[1]?.split('&')[0]
  if (!videoId) return null
  const artistId = String(item.uploaderUrl || '').split('/channel/')[1] || ''
  return normalizeVideo({
    videoId,
    title: item.title,
    author: item.uploaderName,
    authorId: artistId,
    lengthSeconds: item.duration,
    viewCount: item.views,
  })
}

/** Collect every `videoRenderer` in an InnerTube response tree. */
function innertubeToTracks(data) {
  const out = []
  const seen = new Set()

  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }
    const video = node.videoRenderer
    if (video && video.videoId && !seen.has(video.videoId)) {
      seen.add(video.videoId)
      const track = normalizeVideo({
        videoId: video.videoId,
        title: video.title?.runs?.[0]?.text || video.title?.simpleText,
        author: video.ownerText?.runs?.[0]?.text,
        authorId:
          video.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId,
        lengthSeconds: parseDurationText(
          video.lengthText?.simpleText || video.lengthText?.runs?.[0]?.text
        ),
        viewCount: parseCountText(
          video.viewCountText?.simpleText ||
            video.shortViewCountText?.simpleText
        ),
      })
      if (track) out.push(track)
    }
    for (const key of Object.keys(node)) walk(node[key])
  }

  walk(data)
  return out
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

/** Source 1: Invidious. */
async function invidiousSearch(query) {
  const data = await tryInstances('/api/v1/search', {
    q: query,
    type: 'video',
    sort_by: 'relevance',
  })
  return (data || [])
    .filter((v) => v.type === 'video' && v.videoId)
    .map(normalizeVideo)
    .filter(Boolean)
}

/** Source 2: Piped. */
async function pipedSearch(query) {
  const data = await pipedRequest('/search', { q: query, filter: 'videos' })
  return (data?.items || []).map(pipedToTrack).filter(Boolean)
}

/** Source 3: InnerTube (YouTube's own web API, no key). */
async function innertubeSearch(query) {
  const res = await axios.post(
    INNERTUBE_URL,
    { context: INNERTUBE_CONTEXT, query },
    { timeout: 12000, headers: BROWSER_HEADERS }
  )
  return innertubeToTracks(res.data)
}

/** Related/compact renderer -> normalized track. */
function innertubeRelatedToTracks(data) {
  const out = []
  const seen = new Set()

  const push = (track) => {
    if (track && !seen.has(track.id)) {
      seen.add(track.id)
      out.push(track)
    }
  }

  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }

    const compact = node.compactVideoRenderer
    if (compact?.videoId) {
      push(
        normalizeVideo({
          videoId: compact.videoId,
          title:
            compact.title?.simpleText || compact.title?.runs?.[0]?.text,
          author:
            compact.longBylineText?.runs?.[0]?.text ||
            compact.shortBylineText?.runs?.[0]?.text,
          authorId:
            compact.longBylineText?.runs?.[0]?.navigationEndpoint
              ?.browseEndpoint?.browseId,
          lengthSeconds: parseDurationText(compact.lengthText?.simpleText),
          viewCount: parseCountText(
            compact.shortViewCountText?.simpleText ||
              compact.viewCountText?.simpleText
          ),
        })
      )
    }

    // Current related shelf items.
    const lock = node.lockupViewModel
    if (lock) {
      const thumb = lock.contentImage?.thumbnailViewModel?.image?.sources || []
      const thumbUrl = thumb[thumb.length - 1]?.url || thumb[0]?.url || ''
      const idMatch = thumbUrl.match(/\/vi\/([^/]+)\//)
      const meta = lock.metadata?.lockupMetadataViewModel
      const rows =
        meta?.metadata?.contentMetadataViewModel?.metadataRows || []
      const parts = rows
        .flatMap((row) => row.metadataParts || [])
        .map((part) => part.text?.content)
        .filter(Boolean)

      let durationText = ''
      const overlays = lock.contentImage?.thumbnailViewModel?.overlays || []
      for (const overlay of overlays) {
        for (const badge of overlay.thumbnailBottomOverlayViewModel?.badges || []) {
          if (badge.thumbnailBadgeViewModel?.text) {
            durationText = badge.thumbnailBadgeViewModel.text
          }
        }
      }

      const authorIdMatch = JSON.stringify(lock).match(/"browseId":"(UC[^"]+)"/)

      push(
        normalizeVideo({
          videoId: idMatch?.[1] || '',
          title: meta?.title?.content || meta?.title?.simpleText,
          author: parts[0] || '',
          authorId: authorIdMatch?.[1] || '',
          lengthSeconds: parseDurationText(durationText),
          viewCount: parseCountText(parts.find((t) => /views?$/i.test(t)) || ''),
        })
      )
    }

    for (const key of Object.keys(node)) walk(node[key])
  }

  walk(data)
  return out
}

async function invidiousRelated(videoId) {
  const data = await tryInstances(`/api/v1/videos/${videoId}`)
  const list = data?.recommendedVideos || data?.recommended_videos || []
  return (Array.isArray(list) ? list : [])
    .map((v) =>
      normalizeVideo({
        videoId: v.videoId,
        title: v.title,
        author: v.author,
        authorId: v.authorId,
        lengthSeconds: v.lengthSeconds,
        viewCount: v.viewCount,
      })
    )
    .filter(Boolean)
}

async function pipedRelated(videoId) {
  const data = await pipedRequest(`/streams/${videoId}`)
  return (data?.relatedStreams || [])
    .map((item) => {
      if (!item) return null
      const fromPiped = pipedToTrack(item)
      if (fromPiped) return fromPiped
      const id = String(item.url || '').split('v=')[1]?.split('&')[0]
      if (!id) return null
      return normalizeVideo({
        videoId: id,
        title: item.title,
        author: item.uploaderName,
        authorId: String(item.uploaderUrl || '').split('/channel/')[1] || '',
        lengthSeconds: item.duration,
        viewCount: item.views,
      })
    })
    .filter(Boolean)
}

async function innertubeRelated(videoId) {
  const res = await axios.post(
    INNERTUBE_NEXT_URL,
    { context: INNERTUBE_CONTEXT, videoId },
    { timeout: 12000, headers: BROWSER_HEADERS }
  )
  return [
    ...innertubeToTracks(res.data),
    ...innertubeRelatedToTracks(res.data),
  ]
}

/** Race related sources and use the first non-empty result. */
async function relatedAny(videoId) {
  const sources = [
    { name: 'invidious', run: invidiousRelated },
    { name: 'piped', run: pipedRelated },
    { name: 'innertube', run: innertubeRelated },
  ]
  const usable = sources.filter((s) => sourceAvailable(s.name))
  const candidates = usable.length > 0 ? usable : sources

  return new Promise((resolve) => {
    let settled = false
    let pending = candidates.length
    let timer = null
    const finish = (tracks) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(tracks)
    }
    timer = setTimeout(() => finish([]), 5000)

    for (const source of candidates) {
      source
        .run(videoId)
        .then((tracks) => {
          markSourceUp(source.name)
          if (tracks.length > 0) finish(tracks)
        })
        .catch(() => markSourceDown(source.name))
        .finally(() => {
          pending -= 1
          if (pending === 0) finish([])
        })
    }
  })
}

/**
 * Query every usable source in parallel and take the first non-empty answer.
 *
 * Sequential fallback meant a cold search waited out six dead Invidious
 * instances (~19s) before Piped was even tried. Racing bounds the wait to the
 * fastest healthy source, while the circuit breaker keeps known-dead sources
 * out of the race entirely.
 */
async function searchAny(query) {
  const sources = [
    { name: 'invidious', run: invidiousSearch },
    { name: 'piped', run: pipedSearch },
    { name: 'innertube', run: innertubeSearch },
  ]

  // Skip sources known to be down, but never skip all of them: if everything
  // is marked down we still probe so the app can recover.
  const usable = sources.filter((s) => sourceAvailable(s.name))
  const candidates = usable.length > 0 ? usable : sources

  return new Promise((resolve) => {
    let settled = false
    let pending = candidates.length

    const finish = (tracks) => {
      if (settled) return
      settled = true
      resolve(tracks)
    }

    for (const source of candidates) {
      source
        .run(query)
        .then((tracks) => {
          // Reached the source but got nothing — not an outage, just no results.
          markSourceUp(source.name)
          if (tracks.length > 0) finish(tracks)
        })
        .catch(() => {
          markSourceDown(source.name)
        })
        .finally(() => {
          pending -= 1
          if (pending === 0) finish([])
        })
    }
  })
}

export const youtube = {
  async search(query, limit = 20) {
    const key = `s:${limit}:${String(query).trim().toLowerCase()}`
    const cached = cacheGet(key)
    if (cached) return cached

    const tracks = orderBySongs(uniqueById(await searchAny(query))).slice(0, limit)
    if (tracks.length > 0) cacheSet(key, tracks)
    return tracks
  },

  async searchMusic(query, limit = 20) {
    const key = `m:${limit}:${String(query).trim().toLowerCase()}`
    const cached = cacheGet(key)
    if (cached) return cached

    // Add a light "song" bias so broad queries (e.g. "bollywood") surface
    // individual tracks instead of page after page of jukebox compilations.
    const biased = /\b(song|songs|video|lyrical)\b/i.test(query)
      ? query
      : `${query} song`

    let tracks = await searchAny(biased)

    // Sparse queries benefit from a second, unbiased search. Merge both so a
    // popular song isn't missed just because the "song" bias changed the set.
    if (tracks.length < Math.min(limit, 12) || !tracks.some((v) => isSongLength(v.duration))) {
      const extra = await searchAny(query).catch(() => [])
      tracks = [...tracks, ...extra]
    }

    const ordered = orderBySongs(uniqueById(tracks))
      .filter((v) => !(Number(v.duration) > MAX_SONG_SECONDS))
      .slice(0, limit)
    if (ordered.length > 0) cacheSet(key, ordered)
    return ordered
  },

  /** YouTube-recommended videos for a track — used to keep autoplay on-vibe. */
  async related(videoId, limit = 10) {
    const key = `rel:${limit}:${videoId}`
    const cached = cacheGet(key)
    if (cached) return cached

    const tracks = await relatedAny(videoId).catch(() => [])
    const ordered = orderBySongs(uniqueById(tracks))
      .filter(
        (t) =>
          t.id !== videoId &&
          t.duration >= 20 &&
          t.duration <= 600
      )
      .slice(0, limit)

    if (ordered.length > 0) cacheSet(key, ordered)
    return ordered
  },

  async regionTrending(region = 'IN', limit = 30) {
    // Real region trends from Invidious, then Piped. `type=Music` is supported
    // by most instances; if it is ignored we filter to song-length videos.
    try {
      const data = await tryInstances('/api/v1/trending', {
        region,
        type: 'Music',
      })
      const normalized = (Array.isArray(data) ? data : [])
        .filter((v) => v.videoId)
        .map(normalizeVideo)
        .filter(Boolean)
      if (normalized.length > 0) {
        return orderBySongs(uniqueById(normalized)).slice(0, limit)
      }
    } catch {
      /* fall through to Piped */
    }

    try {
      const data = await pipedRequest('/trending', { region })
      const normalized = (data?.items || [])
        .map(pipedToTrack)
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

    const tracks = orderBySongs(merged)
      .filter((v) => !(Number(v.duration) > MAX_SONG_SECONDS))
      .slice(0, limit)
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
      if (data && data.title) {
        return normalizeVideo({
          videoId: data.videoId || id,
          title: data.title,
          author: data.author,
          authorId: data.authorId,
          lengthSeconds: data.lengthSeconds,
          viewCount: data.viewCount,
          videoThumbnails: data.videoThumbnails,
        })
      }
    } catch {
      /* fall through to Piped */
    }

    try {
      const data = await pipedRequest(`/streams/${id}`, {})
      if (data && data.title) {
        return normalizeVideo({
          videoId: data.videoId || id,
          title: data.title,
          author: data.uploader,
          authorId: String(data.uploaderUrl || '').split('/channel/')[1] || '',
          lengthSeconds: data.duration,
          viewCount: data.views,
        })
      }
    } catch {
      /* fall through to InnerTube */
    }

    try {
      const res = await axios.get('https://www.youtube.com/oembed', {
        params: { url: `https://www.youtube.com/watch?v=${id}`, format: 'json' },
        timeout: 10000,
        headers: BROWSER_HEADERS,
      })
      if (res.data && res.data.title) {
        return normalizeVideo({
          videoId: id,
          title: res.data.title,
          author: res.data.author_name,
          authorId: String(res.data.author_url || '').split('/@')[1] || '',
          lengthSeconds: 0,
          viewCount: 0,
        })
      }
    } catch {
      /* nothing left to try */
    }

    throw ApiError.notFound('Video not found')
  },
}
