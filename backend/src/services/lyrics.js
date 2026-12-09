import axios from 'axios'
import { cleanTitle, cleanArtist } from './itunesArtwork.js'

/**
 * Lyrics provider — LRCLIB (https://lrclib.net).
 *
 * Chosen because it is keyless, publicly documented, not geo-blocked, and has
 * genuinely good Hindi/Bollywood coverage, returning both plain and
 * LRC-synced lyrics. Titles coming from the YouTube provider are full of
 * uploader noise ("| T-Series", "(Official Video)"), so they are cleaned with
 * the same helpers the artwork resolver uses before searching.
 *
 * Nothing here affects playback: a miss simply renders "no lyrics".
 */

const BASE = 'https://lrclib.net/api'
const REQUEST_TIMEOUT_MS = 6000
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX = 500

const cache = new Map()

function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return undefined
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key)
    return undefined
  }
  return hit.value
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value })
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
}

/** Strip a trailing soundtrack clause: `Song (From "Movie")` -> `Song`. */
function stripFromClause(text) {
  return String(text || '').replace(/\s*\(\s*from\s+[^)]*\)\s*$/i, '').trim()
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Titles must genuinely agree before we accept a lyric sheet. YouTube appends
 * the artist to titles and LRCLIB appends `(From "Movie")`, so both sides are
 * stripped of that clause and compared in both directions.
 */
function titleMatches(wanted, candidate) {
  const a = normalize(stripFromClause(wanted))
  const b = normalize(stripFromClause(candidate))
  if (!a || !b) return false
  if (a === b) return true

  const aWords = a.split(' ').filter((w) => w.length > 2)
  const bWords = b.split(' ').filter((w) => w.length > 2)
  if (!aWords.length || !bWords.length) return false

  const setA = new Set(aWords)
  const setB = new Set(bWords)
  const aInB = aWords.filter((w) => setB.has(w)).length / aWords.length
  const bInA = bWords.filter((w) => setA.has(w)).length / bWords.length

  return aInB >= 0.7 || bInA >= 0.99
}

/** True when the two titles are the same after normalisation. */
function isExactTitle(wanted, candidate) {
  return normalize(stripFromClause(wanted)) === normalize(stripFromClause(candidate))
}

/** Parse LRC text into ordered `{ time, text }` lines (time in seconds). */
export function parseSynced(synced) {
  if (!synced) return []
  const out = []
  for (const raw of String(synced).split('\n')) {
    const match = raw.match(/^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]\s?(.*)$/)
    if (!match) continue
    const [, mm, ss, frac, text] = match
    const fraction = frac ? Number(`0.${frac}`) : 0
    out.push({
      time: Number(mm) * 60 + Number(ss) + fraction,
      text: text.trim(),
    })
  }
  return out
    .filter((line) => Number.isFinite(line.time) && line.time >= 0)
    .sort((a, b) => a.time - b.time)
}

function shape(record) {
  const synced = parseSynced(record.syncedLyrics)
  const plain = record.plainLyrics || ''
  return {
    source: 'lrclib',
    instrumental: Boolean(record.instrumental),
    plainLyrics: plain,
    syncedLyrics: synced,
    // A sheet with neither synced nor plain text is useless to the UI.
    hasLyrics: Boolean(plain.trim() || synced.length),
  }
}

async function search(query) {
  const { data } = await axios.get(`${BASE}/search`, {
    params: { q: query },
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      'Lrclib-Client': 'SARGAM/1.0 (https://sargam-cyan.vercel.app)',
      Accept: 'application/json',
    },
  })
  return Array.isArray(data) ? data : []
}

/**
 * Resolve lyrics for a track.
 *
 * `duration` (seconds) is only a tie-breaker, never a filter. YouTube videos
 * routinely run well past the studio length (intros, outros, compilations), so
 * a length mismatch alone must not discard an otherwise exact title match.
 */
export async function findLyrics(rawTitle, rawArtist, duration = 0) {
  const title = cleanTitle(rawTitle)
  const artist = cleanArtist(rawArtist)
  if (!title) return null

  const key = `${normalize(title)}|${normalize(artist)}`
  const cached = cacheGet(key)
  if (cached !== undefined) return cached

  // The generic artist ("T-Series", "Sony Music India") is uploader metadata,
  // not the performing artist, and sends LRCLIB free-text search to zero
  // results. Only append it when it looks like a real name.
  const GENERIC = /^(t-series|sony music|zee music|yrf|tips|speed records|saregama|universal|columbia|atlantic|record label)\b/i
  const usableArtist = artist && !GENERIC.test(artist)
  const queries = usableArtist ? [`${title} ${artist}`, title] : [title]
  const seen = new Set()
  // Track whether every lookup actually reached the provider. A negative
  // answer caused by a timeout or a 429 must NOT be cached, or one hiccup
  // would permanently hide lyrics for that track until the process restarts.
  let definitive = true

  for (const query of queries) {
    let rows = []
    try {
      // eslint-disable-next-line no-await-in-loop
      rows = await search(query)
    } catch {
      definitive = false
      continue
    }

    const matches = rows
      .filter((r) => r && titleMatches(title, r.trackName) && (r.plainLyrics || r.syncedLyrics))
      .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))

    if (matches.length === 0) continue

    const preferArtist = usableArtist ? normalize(artist) : ''
    const scored = matches
      .map((r) => {
        const exact = isExactTitle(title, r.trackName) ? 1 : 0
        const artistAgree = preferArtist && normalize(r.artistName).includes(preferArtist) ? 1 : 0
        const synced = r.syncedLyrics ? 1 : 0
        const delta = duration && r.duration ? Math.abs(Number(r.duration) - Number(duration)) : 9999
        return { r, exact, artistAgree, synced, delta }
      })
      .sort(
        (a, b) =>
          b.exact - a.exact ||
          b.artistAgree - a.artistAgree ||
          a.delta - b.delta ||
          b.synced - a.synced
      )

    for (const best of scored) {
      const shaped = shape(best.r)
      if (!shaped.hasLyrics) continue
      cacheSet(key, shaped)
      return shaped
    }
  }

  // Only remember a miss when the provider genuinely answered "no".
  if (definitive) cacheSet(key, null)
  return null
}
