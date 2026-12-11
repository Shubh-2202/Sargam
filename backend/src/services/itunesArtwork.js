import axios from 'axios'
import mongoose from 'mongoose'
import { ArtworkCache } from '../models/ArtworkCache.js'

/**
 * Real album-artwork resolver via the Apple iTunes Search API.
 *
 * Why this source: YouTube thumbnails are 16:9 video posters with baked-in
 * typography and view-count badges, which wreck card-sized UI. iTunes Search
 * is keyless, has strong catalog coverage, and exposes true square covers that
 * can be requested at high resolution.
 *
 * Artwork only — playback still comes from YouTube. Nothing here affects the
 * stream, the queue, or the player.
 *
 * Reliability model:
 *   - L1 in-memory cache (6h hits / 30m misses)
 *   - L2 Mongo cache keyed by title|artist (30d hits / 2h misses)
 *   - a global token bucket (2-request burst, 1 token per 12s) because Apple
 *     starts returning 403 after a very small burst
 *   - a background queue for misses so a page load never waits on the limit
 *   - a time budget so artwork work cannot delay a response indefinitely
 *   - any miss leaves the original thumbnail untouched
 */

const ENDPOINT = 'https://itunes.apple.com/search'
const STOREFRONT = 'US'

const L1_HIT_TTL_MS = 6 * 60 * 60 * 1000
const L1_MISS_TTL_MS = 30 * 60 * 1000
const DB_HIT_TTL_MS = 30 * 24 * 60 * 60 * 1000
const DB_MISS_TTL_MS = 2 * 60 * 60 * 1000

const REQUEST_TIMEOUT_MS = 8000
const BURST = 2
const REFILL_MS = 20 * 1000
const BLOCK_COOLDOWN_MS = 60 * 1000
const BLOCK_COOLDOWN_MAX_MS = 5 * 60 * 1000
const BACKGROUND_MAX_WAIT_MS = 5 * 60 * 1000
const QUEUE_MAX = 500

const JIOSAAVN_ENDPOINT = 'https://www.jiosaavn.com/api.php'
const DEEZER_ENDPOINT = 'https://api.deezer.com/search'
const JIOSAAVN_ENABLED = process.env.JIOSAAVN_ARTWORK !== 'false'
const DEEZER_ENABLED = process.env.DEEZER_ARTWORK !== 'false'
const FALLBACK_TIMEOUT_MS = 4000
const JIOSAAVN_INTERVAL_MS = 120
const DEEZER_INTERVAL_MS = 150

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
  Accept: 'application/json',
}

const cache = new Map()

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return undefined
  if (Date.now() - hit.at > hit.ttl) {
    cache.delete(key)
    return undefined
  }
  return hit.url
}

function cacheSet(key, url) {
  cache.set(key, {
    at: Date.now(),
    url,
    ttl: url ? L1_HIT_TTL_MS : L1_MISS_TTL_MS,
  })
  if (cache.size > 1500) cache.delete(cache.keys().next().value)
}

function dbReady() {
  return mongoose.connection.readyState === 1
}

async function dbGet(key) {
  if (!dbReady()) return undefined
  try {
    const doc = await ArtworkCache.findOne({ key }).maxTimeMS(800).lean()
    if (!doc) return undefined
    if (doc.expiresAt && doc.expiresAt.getTime() <= Date.now()) return undefined
    return doc.url || ''
  } catch {
    return undefined
  }
}

async function dbSet(key, url, source) {
  if (!dbReady()) return
  try {
    await ArtworkCache.updateOne(
      { key },
      {
        $set: {
          url: url || '',
          source: source || 'itunes',
          status: url ? 'hit' : 'miss',
          expiresAt: new Date(Date.now() + (url ? DB_HIT_TTL_MS : DB_MISS_TTL_MS)),
        },
      },
      { upsert: true, maxTimeMS: 800 }
    )
  } catch {
    /* cache write failure is never fatal */
  }
}

/** Strip uploader noise from a single title segment. */
function cleanSegment(segment) {
  return String(segment || '')
    .replace(/\((?:official\s*)?(?:music\s*)?(?:video|audio)\)/gi, '')
    .replace(/\[(?:official\s*)?(?:music\s*)?(?:video|audio)\]/gi, '')
    .replace(/\((?:slowed|reverb|lofi|lo-?fi)[^)]*\)/gi, '')
    .replace(/\b(?:full\s*(?:audio|video|song)|audio\s*only|video\s*song|lyrical|lyrics?|8k|4k|hd|official\s*video)\b/gi, '')
    .replace(/\b(?:slowed|reverb|slowed\s*\+\s*reverb|lofi|lo-?fi)\b/gi, '')
    .replace(/\s*[-–—:]\s*(?:video|lyric(?:s)?|audio|full\s*song|song)\b.*$/gi, '')
    .replace(/^[A-Z0-9]{2,8}:\s+(?=\S)/, '')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\[\s*\]/g, ' ')
    .replace(/\s*[-–—:]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

const BARE_LABEL = /^(?:songs?|lyrical|lyrics?|audio|video|music|official(?:\s+video)?|hd|4k|8k|full\s+song)$/i

/** YouTube titles carry uploader noise that iTunes titles never do. */
export function cleanTitle(title) {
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

function cacheKey(title, artist) {
  const t = normalize(cleanTitle(title))
  if (!t) return ''
  return `${t}|${normalize(cleanArtist(artist))}`
}

/**
 * Titles must genuinely agree before we swap artwork in. Loose matching is
 * what produces "right song, totally different album" mismatches.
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

  const bInA = words(b).filter((w) => new Set(aWords).has(w)).length
  const bRatio = words(b).length ? bInA / words(b).length : 0

  const aInB = aWords.filter((w) => bWords.has(w)).length
  const aRatio = aInB / aWords.length

  return bRatio >= 0.99 || aRatio >= 0.7
}

function upscale(artworkUrl100) {
  if (!artworkUrl100) return ''
  // Apple serves any size by swapping the trailing NxN segment.
  return artworkUrl100.replace(/\/\d+x\d+bb\.(?:jpg|jpeg|png)$/i, '/1000x1000bb.jpg')
}

/* --------------------------------------------------- fallback matching */

function decodeEntities(text) {
  return String(text || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
}

/** JioSaavn serves 50/150px variants; the CDN accepts a 500px request. */
function upscaleJioSaavn(url) {
  if (!url) return ''
  return String(url).replace(/[-/](?:50|150)x(?:50|150)\.(jpg|jpeg|png)$/i, '-500x500.$1')
}

/** Uploader channels are not useful as search terms. */
function isLabelArtist(artist) {
  return /(?:sony|t-series|tseries|universal|zee music|tips|yrf|saregama|speed records|desi music|music world|romance rewind|7clouds|wave music|shemaroo)/i.test(
    String(artist || '')
  )
}

const COMPILATION_PATTERNS = [
  /\b(?:greatest\s+)?hits?\b/i,
  /\bbest\s+of\b/i,
  /\bcollection\b/i,
  /\bplaylist\b/i,
  /\bparty\s+(?:mix|songs?|hits?)\b/i,
  /\btop\s+\d+\b/i,
  /\b(?:love|romantic|sad)\s+songs?\b/i,
  /\bwedding\b/i,
  /\bgarba\b/i,
  /\bholi\b/i,
  /\bdiwali\b/i,
  /\blo-?fi\b/i,
  /\bslowed\b/i,
  /\breverb\b/i,
  /\bremix\b/i,
  /\bcover\b/i,
  /\bkaraoke\b/i,
  /\bjukebox\b/i,
  /\bnon[- ]?stop\b/i,
  /\bessentials\b/i,
  /\bchartbusters?\b/i,
  /\bcompilation\b/i,
  /\bmashup\b/i,
  /\b(?:dance\s+dhamaka|dance\s+vibes|bollywood\s+dance)\b/i,
  /\b(?:world\s+music\s+day|heartbeats|hot\s+hits|dil\s+se\s+dance)\b/i,
  /\b(?:couple|bollywood|hindi)\s+dance\b/i,
  /\bdance\b[^|]*\b(?:bollywood|hindi)\b/i,
  /\b(?:dance|party|love|sad|chill|lofi|retro|evergreen|trending|viral)\s+(?:hits|songs|mix|playlist|vibes|dhamaka|collection)\b/i,
]

const VARIANT_RE = /\b(?:lofi|lo-fi|slowed|reverb|remix|cover|karaoke|dance\s+mix|flip|instrumental|unplugged|sad\s+version|female\s+version|male\s+version)\b/i

/**
 * Rank one provider's candidates.
 *
 * Hard requirements: the title must genuinely match and artwork must exist.
 * Ranking then prefers the original release over compilations and variants,
 * checks artist overlap, and uses release year as a tiebreaker.
 */
function chooseBestCandidate(candidates, wantedTitle, wantedArtist, context = '') {
  const wanted = normalize(wantedTitle)
  const contextNorm = normalize(decodeEntities(context))
  const artistTokens = new Set(
    normalize(wantedArtist)
      .split(' ')
      .filter((word) => word.length > 2)
  )
  const queryIsVariant = VARIANT_RE.test(String(wantedTitle || ''))
  const scored = []

  for (const candidate of candidates) {
    if (!candidate?.url) continue
    if (!titleMatches(wantedTitle, candidate.title)) continue

    const candidateNorm = normalize(candidate.title)
    let score = candidateNorm === wanted ? 100 : 60

    const haystack = `${candidate.album || ''} ${candidate.title || ''}`
    const compilation = COMPILATION_PATTERNS.some((re) => re.test(haystack))
    score += compilation ? -20 : 40

    // The original YouTube title often names the film/album ("Bhediya",
    // "Brahmastra", "Aashiqui 2"). That is the strongest signal for choosing
    // the original release over a compilation with the same song.
    const albumNorm = normalize(candidate.album)
    if (albumNorm.length >= 3 && contextNorm.includes(albumNorm)) score += 30

    const variant = !queryIsVariant && VARIANT_RE.test(candidate.title)
    if (variant) score -= 35

    if (artistTokens.size > 0) {
      const artistNorm = normalize(candidate.artistsText)
      let overlap = 0
      for (const token of artistTokens) {
        if (artistNorm.includes(token)) overlap += 1
      }
      score += Math.min(20, overlap * 5)
    }

    scored.push({ ...candidate, score, compilation, variant })
  }

  if (scored.length === 0) return null

  scored.sort((a, b) => {
    if (a.compilation !== b.compilation) return a.compilation ? 1 : -1
    if (a.variant !== b.variant) return a.variant ? 1 : -1
    if (b.score !== a.score) return b.score - a.score
    const ay = a.year || 9999
    const by = b.year || 9999
    if (ay !== by) return ay - by
    return a.order - b.order
  })

  return scored[0]
}

function chooseBestSource(options) {
  if (!options.length) return null
  options.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return (b.resolution || 0) - (a.resolution || 0)
  })
  return options[0]
}

/* ------------------------------------------------------- request pacing */

let tokens = BURST
let lastRefill = Date.now()
let blockedUntil = 0
let consecutiveBlocks = 0

function refillTokens() {
  const now = Date.now()
  if (now <= lastRefill) return
  const added = Math.floor((now - lastRefill) / REFILL_MS)
  if (added > 0) {
    tokens = Math.min(BURST, tokens + added)
    lastRefill += added * REFILL_MS
  }
}

/**
 * Take one token, or give up when the caller's patience runs out.
 *
 * No global mutex: JS is single-threaded, so the check-and-decrement is atomic
 * between awaits. Crucially, background work waiting for a token can never
 * hold a foreground request hostage.
 */
async function takeToken(maxWaitMs) {
  const startedAt = Date.now()
  const remaining = () => maxWaitMs - (Date.now() - startedAt)

  while (Date.now() < blockedUntil) {
    const wait = blockedUntil - Date.now()
    if (wait > remaining()) return false
    await sleep(Math.max(1, Math.min(wait, remaining())))
    if (remaining() < 0) return false
  }

  for (;;) {
    refillTokens()
    if (tokens >= 1) {
      tokens -= 1
      return true
    }
    const wait = lastRefill + REFILL_MS - Date.now()
    if (wait > remaining()) return false
    await sleep(Math.max(1, Math.min(wait, remaining())))
    if (remaining() < 0) return false
  }
}

/** One iTunes request, gated only by the shared token bucket. */
async function itunesSearch(term, maxWaitMs) {
  const allowed = await takeToken(maxWaitMs)
  if (!allowed) {
    return { skipped: true, blocked: Date.now() < blockedUntil }
  }

  try {
    const { data } = await axios.get(ENDPOINT, {
      params: {
        term,
        entity: 'song',
        media: 'music',
        limit: 6,
        country: STOREFRONT,
      },
      timeout: REQUEST_TIMEOUT_MS,
      headers: BROWSER_HEADERS,
    })
    consecutiveBlocks = 0
    return { rows: Array.isArray(data?.results) ? data.results : [] }
  } catch (err) {
    const status = err?.response?.status
    if (status === 403 || status === 429) {
      consecutiveBlocks += 1
      const cooldown = Math.min(
        BLOCK_COOLDOWN_MAX_MS,
        BLOCK_COOLDOWN_MS * 2 ** (consecutiveBlocks - 1)
      )
      blockedUntil = Date.now() + cooldown
      return { skipped: true, blocked: true, status }
    }
    return { error: true, status: status || 0 }
  }
}

/* ---------------------------------------------------- fallback providers */

let jioGate = Promise.resolve()
let jioLastAt = 0

function jiosaavnSearch(params, timeoutMs) {
  const run = jioGate.then(async () => {
    const wait = Math.max(0, JIOSAAVN_INTERVAL_MS - (Date.now() - jioLastAt))
    if (wait > 0) await sleep(wait)
    jioLastAt = Date.now()
    const res = await axios.get(JIOSAAVN_ENDPOINT, {
      params,
      timeout: Math.max(800, timeoutMs),
      headers: {
        ...BROWSER_HEADERS,
        Accept: 'application/json,text/plain,*/*',
      },
    })
    let data = res.data
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data)
      } catch {
        return null
      }
    }
    return data
  })
  jioGate = run.catch(() => undefined)
  return run
}

/**
 * JioSaavn: India-first catalog with 500x500 artwork. Unofficial endpoint, so
 * it is only a fallback and can be disabled with JIOSAAVN_ARTWORK=false.
 */
async function resolveJioSaavn(
  title,
  artist,
  { timeoutMs = FALLBACK_TIMEOUT_MS, context = '' } = {}
) {
  const base = { source: 'jiosaavn', resolution: 500, score: -1 }
  if (!JIOSAAVN_ENABLED) return { ...base, url: '', checked: false }

  const deadline = Date.now() + timeoutMs
  const queries = [title]
  if (artist && !isLabelArtist(artist)) queries.push(`${title} ${artist}`)

  let checked = false
  const allCandidates = []

  for (const query of queries) {
    const left = deadline - Date.now()
    if (left < 400) break

    try {
      const data = await jiosaavnSearch(
        {
          __call: 'search.getResults',
          q: query,
          _format: 'json',
          _marker: 0,
          api_version: 4,
          ctx: 'web6dot0',
          n: 12,
          p: 1,
        },
        left
      )
      if (!data || data.error) continue
      checked = true

      const rows = Array.isArray(data.results) ? data.results : []
      rows.forEach((row, order) => {
        if (!row || (row.type && row.type !== 'song')) return
        const url = upscaleJioSaavn(row.image)
        if (!url) return
        const info = row.more_info || {}
        allCandidates.push({
          title: decodeEntities(row.title),
          album: decodeEntities(info.album || ''),
          artistsText: decodeEntities(
            `${row.subtitle || ''} ${info.singer || ''} ${info.music || ''}`
          ),
          year: Number(info.year) || 0,
          url,
          resolution: 500,
          order,
        })
      })
    } catch {
      /* try the next query */
    }
  }

  const best = chooseBestCandidate(allCandidates, title, artist, context)
  if (best) {
    return {
      url: best.url,
      checked: true,
      source: 'jiosaavn',
      resolution: 500,
      score: best.score,
    }
  }

  return { ...base, url: '', checked }
}

let deezerGate = Promise.resolve()
let deezerLastAt = 0

function deezerSearch(params, timeoutMs) {
  const run = deezerGate.then(async () => {
    const wait = Math.max(0, DEEZER_INTERVAL_MS - (Date.now() - deezerLastAt))
    if (wait > 0) await sleep(wait)
    deezerLastAt = Date.now()
    const res = await axios.get(DEEZER_ENDPOINT, {
      params,
      timeout: Math.max(800, timeoutMs),
      headers: BROWSER_HEADERS,
    })
    return res.data
  })
  deezerGate = run.catch(() => undefined)
  return run
}

/**
 * Deezer: keyless, 1000x1000 covers, strong catalog outside India. Its search
 * is geo-empty from India, so this is the production (US) counterpart to
 * JioSaavn. Disable with DEEZER_ARTWORK=false.
 */
async function resolveDeezer(
  title,
  artist,
  { timeoutMs = FALLBACK_TIMEOUT_MS, context = '' } = {}
) {
  const base = { source: 'deezer', resolution: 1000, score: -1 }
  if (!DEEZER_ENABLED) return { ...base, url: '', checked: false }

  const deadline = Date.now() + timeoutMs
  const queries = [title]
  if (artist && !isLabelArtist(artist)) queries.push(`${title} ${artist}`)

  let checked = false
  const allCandidates = []

  for (const query of queries) {
    const left = deadline - Date.now()
    if (left < 400) break

    try {
      const data = await deezerSearch({ q: query, limit: 12 }, left)
      if (!data || data.error) continue
      checked = true

      const rows = Array.isArray(data.data) ? data.data : []
      rows.forEach((row, order) => {
        const url = row?.album?.cover_xl || row?.album?.cover_big || ''
        if (!row || !url) return
        allCandidates.push({
          title: decodeEntities(row.title),
          album: decodeEntities(row.album?.title || ''),
          artistsText: decodeEntities(
            `${row.artist?.name || ''} ${row.album?.artist?.name || ''}`
          ),
          year: Number(String(row.release_date || '').slice(0, 4)) || 0,
          url,
          resolution: row.album?.cover_xl ? 1000 : 500,
          order,
        })
      })
    } catch {
      /* next query */
    }
  }

  const best = chooseBestCandidate(allCandidates, title, artist, context)
  if (best) {
    return {
      url: best.url,
      checked: true,
      source: 'deezer',
      resolution: best.resolution,
      score: best.score,
    }
  }

  return { ...base, url: '', checked }
}

/* ----------------------------------------------------------- resolution */

async function resolveDetailed(title, artist, { maxWaitMs = 0 } = {}) {
  const cleanT = cleanTitle(title)
  const cleanA = cleanArtist(artist)
  const key = cacheKey(cleanT, cleanA)
  if (!key) return { url: '', checked: false, source: 'no-title' }

  const l1 = cacheGet(key)
  if (l1 !== undefined) return { url: l1, checked: true, source: 'l1' }

  const l2 = await dbGet(key)
  if (l2 !== undefined) {
    cacheSet(key, l2)
    return { url: l2, checked: true, source: 'db' }
  }

  const startedAt = Date.now()
  const remaining = () =>
    maxWaitMs === Infinity ? Infinity : maxWaitMs - (Date.now() - startedAt)
  let checked = false

  // 1. iTunes — only consume a token that is immediately available.
  const terms = cleanA ? [`${cleanT} ${cleanA}`, cleanT] : [cleanT]
  for (const term of terms) {
    const result = await itunesSearch(term, 0)
    if (result.skipped) break
    if (result.error) continue
    checked = true

    for (const row of result.rows) {
      if (!row?.artworkUrl100) continue
      if (!titleMatches(cleanT, row.trackName)) continue
      const url = upscale(row.artworkUrl100)
      if (!url) continue
      cacheSet(key, url)
      await dbSet(key, url, 'itunes')
      return { url, checked: true, source: 'itunes', resolution: 1000, score: 150 }
    }
  }

  // 2. JioSaavn + Deezer in parallel. One covers India, the other the US/Render
  //    region; whichever returns the better match wins.
  if (remaining() > 200) {
    const timeout = Math.min(FALLBACK_TIMEOUT_MS, Math.max(1200, remaining()))
    const results = await Promise.allSettled([
      resolveJioSaavn(cleanT, cleanA, { timeoutMs: timeout, context: title }),
      resolveDeezer(cleanT, cleanA, { timeoutMs: timeout, context: title }),
    ])

    const options = []
    for (const result of results) {
      if (result.status !== 'fulfilled') continue
      if (result.value.checked) checked = true
      if (result.value.url) options.push(result.value)
    }

    const best = chooseBestSource(options)
    if (best?.url) {
      cacheSet(key, best.url)
      await dbSet(key, best.url, best.source)
      return {
        url: best.url,
        checked: true,
        source: best.source,
        resolution: best.resolution,
        score: best.score,
      }
    }
  }

  if (checked) {
    cacheSet(key, '')
    await dbSet(key, '', 'none')
    return { url: '', checked: true, source: 'miss' }
  }

  return { url: '', checked: false, source: 'deferred' }
}

/** Public single-track resolver (kept for compatibility). */
export async function resolveAlbumArt(title, artist) {
  const result = await resolveDetailed(title, artist, { maxWaitMs: 3000 })
  return result.url || ''
}

/* ------------------------------------------------------ background queue */

const pending = new Map()
let draining = false

function enqueue(title, artist) {
  const key = cacheKey(title, artist)
  if (!key || pending.has(key)) return
  if (pending.size >= QUEUE_MAX) pending.delete(pending.keys().next().value)
  pending.set(key, { title, artist })
  drain()
}

async function drain() {
  if (draining) return
  draining = true
  try {
    while (pending.size > 0) {
      const [key, item] = pending.entries().next().value
      pending.delete(key)
      try {
        await resolveDetailed(item.title, item.artist, {
          maxWaitMs: BACKGROUND_MAX_WAIT_MS,
        })
      } catch {
        /* keep draining */
      }
    }
  } finally {
    draining = false
  }
}

/**
 * Replace `artwork` on a bounded slice of tracks with real album covers.
 *
 * The original YouTube thumbnail is preserved in `mirrors`, so if an Apple
 * image ever fails to load the Artwork component falls back to it instead of
 * showing a blank tile. Lookups are grouped by cleaned title/artist so
 * duplicate songs share one request.
 */

// Hosts that already serve clean, square album artwork. When `skipSquare` is
// set, tracks backed by these are left untouched (no need to spend an upstream
// lookup re-resolving art that is already correct).
const SQUARE_COVER_HOST = /(?:yt3\.googleusercontent\.com|mzstatic\.com|dzcdn\.net|saavncdn\.com)/i

export function hasSquareCover(url) {
  return SQUARE_COVER_HOST.test(String(url || ''))
}

export async function attachAlbumArt(
  tracks,
  { max = 10, concurrency = 4, budgetMs = 3500, skipSquare = false } = {}
) {
  if (!Array.isArray(tracks) || tracks.length === 0) return tracks

  const targets = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => track && track.id && track.provider === 'youtube' && track.title)
    .filter(({ track }) => !(skipSquare && hasSquareCover(track.artwork)))
    .slice(0, max)

  if (targets.length === 0) return tracks

  const groups = new Map()
  for (const { track, index } of targets) {
    // Prefer album-level grouping when the provider gives us an album name:
    // one lookup then covers every track on that collection. Otherwise fall
    // back to the cleaned title/artist key.
    const key = track.album
      ? `album:${normalize(track.album)}`
      : cacheKey(track.title, track.artist)
    if (!key) continue
    const existing = groups.get(key)
    if (existing) existing.indexes.push(index)
    else groups.set(key, { title: track.title, artist: track.artist, indexes: [index] })
  }

  const list = [...groups.values()]
  if (list.length === 0) return tracks

  const out = tracks.slice()
  const startedAt = Date.now()
  const deadline = startedAt + budgetMs
  let cursor = 0
  let cached = 0
  let itunes = 0
  let jio = 0
  let deezer = 0
  let missed = 0
  let deferred = 0

  async function worker() {
    for (;;) {
      const n = cursor
      cursor += 1
      if (n >= list.length) return

      const group = list[n]
      const maxWaitMs = Math.max(0, deadline - Date.now())
      const result = await resolveDetailed(group.title, group.artist, { maxWaitMs })

      if (result.url) {
        for (const index of group.indexes) {
          const track = out[index]
          out[index] = {
            ...track,
            artwork: result.url,
            mirrors: [track.artwork, ...(track.mirrors || [])].filter(Boolean),
          }
        }
        if (result.source === 'itunes') itunes += 1
        else if (result.source === 'jiosaavn') jio += 1
        else if (result.source === 'deezer') deezer += 1
        else cached += 1
      } else if (!result.checked) {
        deferred += 1
        enqueue(group.title, group.artist)
      } else {
        missed += 1
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, list.length) }, () => worker())
  )

  console.log(
    `[artwork] tracks=${targets.length} groups=${list.length} cached=${cached} ` +
      `itunes=${itunes} jio=${jio} deezer=${deezer} miss=${missed} ` +
      `deferred=${deferred} queue=${pending.size} ${Date.now() - startedAt}ms`
  )

  return out
}
