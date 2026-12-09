import { cleanArtist, cleanTitle } from './itunesArtwork.js'

const VARIANT =
  /\b(cover|rendition|instrumental|karaoke|tribute|mashup|remix|slowed|reverb|lofi|lo-fi|8d|8k|4k|hd|bass boosted|nightcore|lyrics?|lyrical)\b/i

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

/** Higher is closer to the original/official upload. */
function officialScore(track) {
  const title = String(track.title || '')
  let score = 0

  if (/official\s+(?:music\s+)?video/i.test(title)) score += 100
  else if (/official\s+audio/i.test(title)) score += 90
  else if (/\bofficial\b/i.test(title)) score += 40

  const artist = normalize(cleanArtist(track.artist))
  if (artist && normalize(title).startsWith(artist)) score += 80

  if (/\blyric/i.test(title)) score -= 30
  if (VARIANT.test(title)) score -= 50
  if (Number(track.duration) > 900) score -= 20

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
  // Multi-word song searches (e.g. "arz kiya hai") should cap every re-upload
  // of that phrase. One-word titles like "addiction" are too generic for this:
  // different songs share the word, so they are clustered by artist/duration.
  const queryFamily = qTokens.length >= 2 && !artistSearch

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
