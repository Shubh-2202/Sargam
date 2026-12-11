import YTMusic from 'ytmusic-api'

/**
 * YouTube Music search (better, music-only results plus high-res square covers).
 *
 * Additive only: this never touches playback. Hits are mapped onto the existing
 * track shape with `provider: 'youtube'`, so the current IFrame engine plays them
 * by `videoId` exactly like it does today. Any failure (init, timeout, parse)
 * resolves to an empty list and callers fall back to the legacy YouTube search.
 */

const ENABLED = process.env.YTMUSIC_ENABLED !== 'false'
const TIMEOUT_MS = Number(process.env.YTMUSIC_TIMEOUT_MS) || 8000
const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX = 300

// A real song runs seconds-to-a-few-minutes. Longer "tracks" are compilations,
// mixes or full collections, so they are rejected outright. Devotional
// bhajans/kirtans are a legitimate exception and can run very long, so the cap
// is generous here and the title-based compilation filter does the real work.
const MIN_SONG_SECONDS = 30
const MAX_SONG_SECONDS = 2 * 60 * 60
const COMPILATION_TITLE =
  /\b(?:jukebox|non[\s-]?stop|mega\s*mix|compilation|full\s+album|best\s+songs?|all\s+songs?|songs?\s+collection|medley|1\s*hour|one\s*hour|dj\s+(?:mix|set))\b/i

let client = null
let initPromise = null

const cache = new Map()

function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return hit.tracks
}

function cacheSet(key, tracks) {
  cache.set(key, { at: Date.now(), tracks })
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
}

function withTimeout(promise, label) {
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), TIMEOUT_MS)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

async function getClient() {
  if (client) return client
  if (!initPromise) {
    initPromise = (async () => {
      const instance = new YTMusic()
      await instance.initialize()
      client = instance
      return instance
    })().catch((err) => {
      // Allow the next search to retry from scratch.
      initPromise = null
      throw err
    })
  }
  return initPromise
}

/**
 * Largest available cover. We keep the provider's own highest resolution
 * instead of forcing 1200px — googleusercontent upscales a smaller source and
 * that only looks blurry. If the largest is tiny, bump it to a sane square.
 */
function pickCover(thumbnails) {
  if (!Array.isArray(thumbnails) || thumbnails.length === 0) return ''
  const best = [...thumbnails].sort(
    (a, b) => (Number(b.width) || 0) - (Number(a.width) || 0)
  )[0]
  const url = String(best?.url || '')
  if (!url) return ''
  const width = Number(best?.width) || 0
  if (width > 0 && width < 300) {
    return url.replace(/=w\d+-h\d+/, '=w544-h544')
  }
  return url
}

function normalizeSong(song) {
  if (!song || !song.videoId) return null
  const duration = Number(song.duration) || 0
  // Only enforce bounds when the duration is actually known — never drop a song
  // just because the provider omitted it.
  if (duration > 0 && (duration < MIN_SONG_SECONDS || duration > MAX_SONG_SECONDS)) return null
  if (COMPILATION_TITLE.test(String(song.name || ''))) return null

  const artists = Array.isArray(song.artists) && song.artists.length
    ? song.artists
    : song.artist
      ? [song.artist]
      : []
  const primary = artists[0] || {}
  const artistName =
    (song.artist && song.artist.name) ||
    artists.map((a) => a && a.name).filter(Boolean).join(', ') ||
    'YouTube Music'

  return {
    id: song.videoId,
    provider: 'youtube',
    title: song.name || 'Untitled',
    artist: artistName,
    artistId: primary.artistId || '',
    album: song.album?.name || '',
    genre: '',
    artwork: pickCover(song.thumbnails),
    mirrors: [],
    duration,
    permalink: `https://music.youtube.com/watch?v=${song.videoId}`,
    playCount: 0,
    favoriteCount: 0,
    isStreamable: true,
  }
}

export const ytmusic = {
  enabled: ENABLED,

  /** Warm the session so the first real search doesn't pay init cost. */
  async preload() {
    if (!ENABLED) return
    try {
      await withTimeout(getClient(), 'ytmusic init')
    } catch {
      /* first search will retry */
    }
  },

  /** Ultra-fast YouTube Music search suggestions for typeahead. */
  async suggestions(query, limit = 8) {
    if (!ENABLED) return []
    const q = String(query || '').trim()
    if (q.length < 2) return []
    const key = `sug:${limit}:${q.toLowerCase()}`
    const cached = cacheGet(key)
    if (cached) return cached
    try {
      const instance = await withTimeout(getClient(), 'ytmusic init')
      const raw = await withTimeout(instance.getSearchSuggestions(q), 'ytmusic suggest')
      const list = (Array.isArray(raw) ? raw : [])
        .map((s) => (typeof s === 'string' ? s : s?.query || s?.text || ''))
        .map((s) => String(s).trim())
        .filter(Boolean)
      const out = [...new Set(list)].slice(0, limit)
      if (out.length) cacheSet(key, out)
      return out
    } catch {
      return []
    }
  },

  async searchMusic(query, limit = 20) {
    if (!ENABLED) return []
    const q = String(query || '').trim()
    if (!q) return []

    const key = `${limit}:${q.toLowerCase()}`
    const cached = cacheGet(key)
    if (cached) return cached

    const instance = await withTimeout(getClient(), 'ytmusic init')
    const songs = await withTimeout(instance.searchSongs(q), 'ytmusic search')
    const tracks = (Array.isArray(songs) ? songs : [])
      .filter((song) => song && song.type !== 'ALBUM')
      .map(normalizeSong)
      .filter(Boolean)
      .slice(0, limit)

    if (tracks.length > 0) cacheSet(key, tracks)
    return tracks
  },

  /**
   * Clean "up next" radio for a track. Unlike raw YouTube related videos, these
   * are official releases with real album metadata, so the queue stops filling
   * with user-uploaded "official music video" junk. Album is required — a track
   * with no album is almost always a low-quality upload.
   */
  async related(videoId, limit = 10) {
    if (!ENABLED) return []
    const id = String(videoId || '').trim()
    if (!id) return []

    const key = `rel:${limit}:${id}`
    const cached = cacheGet(key)
    if (cached) return cached

    const instance = await withTimeout(getClient(), 'ytmusic init')
    const upNext = await withTimeout(instance.getUpNexts(id), 'ytmusic up-next')
    const tracks = (Array.isArray(upNext) ? upNext : [])
      .filter((song) => song && song.type === 'SONG' && song.videoId && song.videoId !== id)
      .map(normalizeSong)
      // Keep autoplay snappy — no multi-minute kirtans/mixes in the up-next radio.
      .filter((track) => track && track.album && track.artist && track.duration > 30 && track.duration <= 900)
      .slice(0, limit)

    if (tracks.length > 0) cacheSet(key, tracks)
    return tracks
  },
}
