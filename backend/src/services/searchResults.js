import { cleanArtist, cleanTitle } from './itunesArtwork.js'

const VARIANT =
  /\b(cover|rendition|instrumental|karaoke|tribute|mashup|remix|slowed|reverb|lofi|lo-fi|8d|8k|4k|hd|bass boosted|nightcore|lyrics?|lyrical)\b/i

/** Structural junk / non-studio content that is never a clean single song. */
const HARD_JUNK =
  /\b(?:full\s+album|jukebox|non[\s-]?stop|mega\s*mix|dj\s+(?:mix|set)|compilation|medley|1\s*hour|one\s*hour|ringtone|reaction|tutorial|backing\s+track|indian\s+idol|american\s+idol|the\s+voice|x[\s-]?factor|sa\s*re\s*ga\s*ma|superstar\s+singer|live\s+(?:performance|show|concert)|stage\s+show|behind\s+the\s+scenes|making\s+of|interview|teaser|trailer)\b/i

/** Unambiguous low-quality edits, always dropped unless explicitly requested. */
const STRONG_VERSION =
  /\b(?:8d(?:\s+audio)?|nightcore|bass\s*boosted|sped\s*up|speed\s*up|slowed(?:\s*\+\s*reverb)?|reverb|8k|4k)\b/i

/** "(Cover)", "[Remix]", "- Live" — a tagged derivative version. */
const VERSION_TAG =
  /(?:[\(\[]\s*[^)\]]*\b(?:cover|remix|rendition|tribute|remaster(?:ed)?|instrumental|karaoke|acoustic|live|slowed|reverb|nightcore|sped\s*up|8d|dance\s*mix|flip)\b[^)\]]*[\)\]])|(?:[-–—]\s*(?:cover|remix|rendition|tribute|instrumental|karaoke|acoustic|live|slowed|reverb|nightcore|sped\s*up|8d|dance\s*mix|flip)\b)/i

/** The query itself is asking for a derivative version. */
const VERSION_REQUEST =
  /\b(?:cover|remix|rendition|tribute|lofi|lo-fi|slowed|reverb|instrumental|karaoke|live|acoustic|8d|nightcore|remaster(?:ed)?|sped\s*up|dance\s*mix|flip)\b/i

/**
 * Words that describe the *kind* of search rather than the song/artist. They
 * are ignored by the relevance gate so broad queries ("bollywood new song")
 * are never over-filtered.
 */
const QUERY_STOPWORDS = new Set([
  'song', 'songs', 'track', 'tracks', 'video', 'videos', 'audio', 'official',
  'lyrics', 'lyric', 'lyrical', 'full', 'new', 'latest', 'best', 'top', 'hit',
  'hits', 'music', 'remix', 'remastered', 'version', 'mix', 'playlist',
  'album', 'artist', 'hindi', 'bollywood', 'punjabi', 'tamil', 'telugu',
  'english', 'indian', 'india', 'pakistani', 'lofi', 'romantic', 'sad', 'love',
  'party', 'chill', 'workout', 'trending', 'viral', 'old', 'classic', 'classics',
  'live', 'acoustic', 'cover', 'dance', 'slowed', 'reverb', '2023', '2024', '2025',
])

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripBrackets(text) {
  return String(text || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Reduce uploader formatting to the song itself, e.g.
 * "Luis Fonsi - Despacito ft. Daddy Yankee (Official Video)" -> "despacito".
 */
export function songKey(track) {
  let raw = stripBrackets(cleanTitle(track.title) || track.title)
  raw = raw.replace(/\b(?:feat|ft|featuring)\.?\s+.*$/i, ' ')
  raw = raw.replace(/^.*\b(?:rendition|cover|version)\s+of\s+/i, '')
  raw = raw.replace(/\s+by\s+.*$/i, ' ')
  raw = stripBrackets(raw)

  const artist = normalize(cleanArtist(track.artist))
  const segments = raw
    .split(/\s+[-–—]\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  let pick = raw
  if (segments.length > 1) {
    const notArtist = segments.filter((s) => normalize(s) !== artist)
    pick = (notArtist.length ? notArtist[notArtist.length - 1] : segments[segments.length - 1])
  } else if (segments.length === 1) {
    pick = segments[0]
  }

  pick = pick
    .replace(/\b(?:feat|ft|featuring)\.?\s+.*$/i, ' ')
    .replace(/\b(?:official|music|video|audio|lyrics?|lyrical|hd|4k|8k)\b/gi, ' ')
    .replace(/\s*[-–—:]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()

  return normalize(pick) || normalize(raw) || normalize(track.title)
}

/** Higher is closer to a clean, official studio upload. */
function officialScore(track) {
  const title = String(track.title || '')
  const author = String(track.artist || '')
  let score = 0

  // Auto-generated "Artist - Topic" channels host label-provided audio. This
  // is the single strongest "this is the real recording" signal.
  if (/\s-\s*Topic$/i.test(author)) score += 130

  if (/official\s+audio/i.test(title)) score += 110
  else if (/official\s+(?:music\s+)?video/i.test(title)) score += 100
  else if (/\bofficial\b/i.test(title)) score += 40

  if (/\bvevo\b/i.test(author) || /\bvevo\b/i.test(title)) score += 90

  const artist = normalize(cleanArtist(author))
  if (artist && normalize(title).startsWith(artist)) score += 60

  if (/\blyric/i.test(title)) score += 15
  if (VARIANT.test(title)) score -= 50

  const duration = Number(track.duration) || 0
  if (duration > 720) score -= 80
  else if (duration >= 60 && duration <= 420) score += 15

  // Popularity breaks ties between equally official uploads (log-scaled so a
  // 10M-view upload outranks a 10k-view re-upload without dominating).
  const views = Number(track.playCount) || 0
  if (views > 0) score += Math.min(45, Math.round(Math.log10(views) * 9))

  return score
}

/**
 * Group search hits into real duplicate families without burying popular songs.
 *
 * - Multi-word titles ("Arz Kiya Hai") group every re-upload of that title.
 * - One-word/generic titles ("Addiction") only group the same artist or the same
 *   recording length, so different songs sharing a word all survive.
 * - The first appearance of each family keeps its original YouTube order; the
 *   official/original upload is moved to the front inside that family only.
 */
export function diversifySearchTracks(tracks, limit = 20, maxPerSong = 2, query = '') {
  const clusters = []
  const q = normalize(query)
  const qTokens = q.split(' ').filter(Boolean)
  const artistSearch = q && tracks.some((t) => normalize(t.artist).includes(q))
  // A single-word query that mostly appears in titles (not channels) is almost
  // certainly a song name ("kesariya"), so every version of it should collapse
  // to one clean cut. Single-word artist queries mostly hit the channel name.
  const inTitle =
    qTokens.length > 0
      ? tracks.filter((t) =>
          qTokens.every((token) => normalize(t.title).includes(token))
        ).length
      : 0
  const singleSongQuery =
    qTokens.length === 1 &&
    tracks.length > 0 &&
    inTitle >= Math.ceil(tracks.length * 0.5) &&
    !artistSearch
  // Multi-word song searches (e.g. "arz kiya hai") cap every re-upload too.
  const queryFamily =
    !artistSearch && (qTokens.length >= 2 || singleSongQuery)

  tracks.forEach((track, index) => {
    const titleNorm = normalize(track.title)
    const matchesQuery =
      queryFamily && qTokens.every((token) => titleNorm.includes(token))
    const core = matchesQuery ? `q:${q}` : songKey(track) || titleNorm
    const artist = normalize(cleanArtist(track.artist))
    const duration = Number(track.duration) || 0
    const multiWord = matchesQuery || core.split(' ').filter(Boolean).length >= 2

    const cluster = clusters.find(
      (c) =>
        c.core === core &&
        (multiWord ||
          c.artistKeys.has(artist) ||
          (duration > 0 &&
            c.durations.some((d) => d > 0 && Math.abs(d - duration) <= 3)))
    )

    const entry = { track, index, score: officialScore(track) }

    if (cluster) {
      cluster.entries.push(entry)
      cluster.artistKeys.add(artist)
      if (duration > 0) cluster.durations.push(duration)
    } else {
      clusters.push({
        core,
        firstIndex: index,
        entries: [entry],
        artistKeys: new Set([artist]),
        durations: duration > 0 ? [duration] : [],
      })
    }
  })

  const out = []
  for (const cluster of clusters.sort((a, b) => a.firstIndex - b.firstIndex)) {
    const ranked = cluster.entries
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, maxPerSong)
    for (const entry of ranked) {
      if (out.length >= limit) return out
      out.push(entry.track)
    }
  }
  return out
}

/** At least half of the meaningful query words must appear in title/channel. */
function relevanceMatches(track, query) {
  const tokens = normalize(query)
    .split(' ')
    .filter((token) => token.length >= 3 && !QUERY_STOPWORDS.has(token))
  if (tokens.length === 0) return true
  const hay = normalize(`${track.title} ${track.artist}`)
  const hits = tokens.filter((token) => hay.includes(token)).length
  return hits >= Math.ceil(tokens.length / 2)
}

/** Whether a track passes the structural "clean song" checks. */
function isHighQuality(track, query) {
  const title = String(track.title || '')
  const author = String(track.artist || '')
  const haystack = `${title} ${author}`
  const duration = Number(track.duration) || 0
  const wantsVersion = VERSION_REQUEST.test(query)

  if (HARD_JUNK.test(haystack)) return false
  if (duration > 0 && (duration < 45 || duration > 720)) return false
  if (/\b(?:unofficial|fan\s*made|re-?upload)\b/i.test(title)) return false
  // Drop derivative versions unless the query explicitly asked for one.
  if (!wantsVersion && (STRONG_VERSION.test(title) || VERSION_TAG.test(title))) {
    return false
  }

  return true
}

/** A single-word query that behaves like a song name (not an artist). */
function isSongQuery(tracks, query) {
  const qTokens = normalize(query).split(' ').filter(Boolean)
  if (qTokens.length !== 1 || tracks.length === 0) return false
  const q = normalize(query)
  // If the query names a channel present in the results, it's an artist search.
  if (tracks.some((track) => normalize(track.artist).includes(q))) return false
  const inTitle = tracks.filter((track) =>
    normalize(track.title).includes(qTokens[0])
  ).length
  return inTitle >= Math.ceil(tracks.length * 0.5)
}

/**
 * Search refinement used by the API.
 *
 * `high` (the default) removes compilations, jukeboxes, long mixes and
 * derivative versions (covers/remixes/slowed/8D…), then groups duplicate
 * uploads of the same song and keeps the most official recording — the same
 * "show the real track" behaviour a mainstream music app has.
 *
 * `all` keeps every provider hit (legacy behaviour).
 */
export function refineSearchTracks(
  tracks,
  { limit = 20, query = '', quality = 'high', maxPerSong = 2 } = {}
) {
  if (!Array.isArray(tracks) || tracks.length === 0) return []

  let pool = tracks
  let songQuery = false
  if (quality !== 'all') {
    // Structural cleanup: junk, long mixes, derivative versions.
    const clean = tracks.filter((track) => isHighQuality(track, query))
    // Song searches also drop results unrelated to the title. Artist/genre
    // queries keep everything clean — their label uploads often omit the name
    // from the title, so relevance matching would wrongly starve them.
    songQuery = isSongQuery(clean, query)
    if (songQuery) {
      const relevant = clean.filter((track) => relevanceMatches(track, query))
      pool = relevant.length > 0 ? relevant : clean
    } else {
      pool = clean
    }
    if (pool.length === 0) pool = tracks
  }

  // A specific song collapses to one clean cut; anything broader (artist,
  // genre, mood) keeps an alternate per song so the list stays useful.
  const perSong = quality === 'all' ? maxPerSong : songQuery ? 1 : 2
  return diversifySearchTracks(pool, limit, perSong, query)
}
