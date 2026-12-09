import axios from 'axios'

/**
 * Real album-artwork resolver via the Apple iTunes Search API.
 *
 * Why this source: YouTube thumbnails are 16:9 video posters with baked-in
 * typography and view-count badges, which wreck card-sized UI. Every other
 * free artwork API I tested is unusable from India (Deezer geo-blocks its
 * API, TheAudioDB retired the free key, MusicBrainz returned 503). iTunes
 * Search is keyless, not geo-blocked, has strong Bollywood coverage, runs in
 * ~400ms, and exposes true square covers that can be requested at 1000x1000.
 *
 * Artwork only — playback still comes from YouTube. Nothing here affects the
 * stream, the queue, or the player.
 *
 * Cost control:
 *   - per-track cache (24h, in-memory)
 *   - a hard cap on lookups per list, so a page load can never fan out
 *   - a time budget so artwork work cannot delay a response indefinitely
 *   - any miss leaves the original thumbnail untouched
 */

const ENDPOINT = 'https://itunes.apple.com/search'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX = 1500
const REQUEST_TIMEOUT_MS = 3500

const cache = new Map()

function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return undefined
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key)
    return undefined
  }
  return hit.url
}

function cacheSet(key, url) {
  cache.set(key, { at: Date.now(), url })
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
}

/** Strip uploader noise from a single title segment. */
function cleanSegment(segment) {
  return String(segment || '')
    .replace(/\((?:official\s*)?(?:music\s*)?(?:video|audio)\)/gi, '')
    .replace(/\[(?:official\s*)?(?:music\s*)?(?:video|audio)\]/gi, '')
    .replace(/\((?:slowed|reverb|lofi|lo-?fi)[^)]*\)/gi, '')
    .replace(/\b(?:full\s*song|lyrical|lyrics?|video\s*song|8k|4k|hd|official\s*video)\b/gi, '')
    .replace(/\b(?:slowed|reverb|slowed\s*\+\s*reverb|lofi|lo-?fi)\b/gi, '')
    // A trailing "- Video" / "- Lyric Video" is uploader labelling, not art.
    .replace(/\s*[-–—:]\s*(?:video|lyric(?:s)?|audio|full\s*song|song)\b.*$/gi, '')
    // "SONG: Title" is a YouTube movie/soundtrack prefix, not part of the name.
    // Titles beginning with a single-word all-caps token ("MUSIC:", "SONG:",
    // "KING:") keep their real name after the colon.
    .replace(/^[A-Z0-9]{2,8}:\s+(?=\S)/, '')
    // Drop empty parentheses/brackets and stray separators left behind.
    .replace(/\(\s*\)/g, ' ')
    .replace(/\[\s*\]/g, ' ')
    .replace(/\s*[-–—:]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** A segment that is nothing but a label ("Song", "Lyrical") is not a title. */
const BARE_LABEL = /^(?:songs?|lyrical|lyrics?|audio|video|music|official(?:\s+video)?|hd|4k|8k|full\s+song)$/i

/** YouTube titles carry uploader noise that iTunes titles never do. */
export function cleanTitle(title) {
  // Cast lists and uploader names live after a pipe. Some uploads also lead
  // with a bare label ("Lyrical | Song Name"), so take the first segment that
  // still has a real title left after cleaning instead of blindly taking [0].
  const segments = String(title || '').split('|')
  for (const segment of segments) {
    const cleaned = cleanSegment(segment)
    if (cleaned && !BARE_LABEL.test(cleaned)) return cleaned
  }
  return ''
}

/** "T-Series and 3 more" -> "T-Series" */
export function cleanArtist(artist) {
  return String(artist || '')
    .replace(/\s+and\s+\d+\s+more$/i, '')
    .replace(/\s*(?:·|\||—)\s*.*$/, '')
    .replace(/\b(?:official|records|studio|entertainment)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Titles must genuinely agree before we swap artwork in. Loose matching is
 * what produces "right song, totally different album" mismatches.
 *
 * YouTube titles very often append the artist ("Ashke Karan Aujla"), so the
 * comparison is made in both directions: the candidate may be a shorter core
 * title contained in ours, or vice versa.
 */
function titleMatches(wanted, candidate) {
  const a = normalize(wanted)
  const b = normalize(candidate)
  if (!a || !b) return false
  if (a === b) return true

  const words = (s) => s.split(' ').filter((w) => w.length > 2)
  const aWords = words(a)
  const bWords = new Set(words(b))
  if (aWords.length === 0) return false

  // How much of the candidate is covered by our title (core-title direction).
  const bInA = words(b).filter((w) => new Set(aWords).has(w)).length
  const bRatio = words(b).length ? bInA / words(b).length : 0

  // How much of our title is covered by the candidate (full-title direction).
  const aInB = aWords.filter((w) => bWords.has(w)).length
  const aRatio = aInB / aWords.length

  // Accept if the candidate is essentially a core title inside ours
  // ("Ashke" vs "Ashke Karan Aujla"), or if they largely agree both ways.
  return bRatio >= 0.99 || aRatio >= 0.7
}

function upscale(artworkUrl100) {
  if (!artworkUrl100) return ''
  // Apple serves any size by swapping the trailing NxN segment.
  return artworkUrl100.replace(/\/\d+x\d+bb\.jpg$/, '/600x600bb.jpg')
}

async function throttledSearch(term) {
  const { data } = await axios.get(ENDPOINT, {
    params: { term, entity: 'song', limit: 6, country: 'IN' },
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
      Accept: 'application/json',
    },
  })
  return Array.isArray(data?.results) ? data.results : []
}

/** Resolve one real square album cover, or '' when nothing is trustworthy. */
export async function resolveAlbumArt(title, artist) {
  const cleanT = cleanTitle(title)
  const cleanA = cleanArtist(artist)
  if (!cleanT) return ''

  const key = `${normalize(cleanT)}|${normalize(cleanA)}`
  const cached = cacheGet(key)
  if (cached !== undefined) return cached

  const terms = cleanA ? [`${cleanT} ${cleanA}`, cleanT] : [cleanT]

  for (const term of terms) {
    try {
      const rows = await throttledSearch(term)
      for (const row of rows) {
        if (!row?.artworkUrl100) continue
        if (!titleMatches(cleanT, row.trackName)) continue
        const url = upscale(row.artworkUrl100)
        if (url) {
          cacheSet(key, url)
          return url
        }
      }
    } catch {
      // Network error / rate limit: try the next term, then give up quietly.
    }
  }

  cacheSet(key, '')
  return ''
}

/**
 * Replace `artwork` on a bounded slice of tracks with real album covers.
 *
 * The original YouTube thumbnail is preserved in `mirrors`, so if an Apple
 * image ever fails to load the Artwork component falls back to it instead of
 * showing a blank tile.
 */
export async function attachAlbumArt(tracks, { max = 10, concurrency = 4, budgetMs = 3500 } = {}) {
  if (!Array.isArray(tracks) || tracks.length === 0) return tracks

  const targets = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => track && track.id && track.provider === 'youtube' && track.title)
    .slice(0, max)

  if (targets.length === 0) return tracks

  const out = tracks.slice()
  const deadline = Date.now() + budgetMs
  let cursor = 0

  async function worker() {
    for (;;) {
      const n = cursor
      cursor += 1
      if (n >= targets.length) return
      if (Date.now() > deadline) return

      const { track, index } = targets[n]
      try {
        const cover = await resolveAlbumArt(track.title, track.artist)
        if (cover) {
          out[index] = {
            ...track,
            artwork: cover,
            // Keep the thumbnail as a fallback candidate.
            mirrors: [track.artwork, ...(track.mirrors || [])].filter(Boolean),
          }
        }
      } catch {
        /* keep the original thumbnail */
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, () => worker())
  )
  return out
}
