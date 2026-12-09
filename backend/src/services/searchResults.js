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
 * Group search hits by song, rank the original first, then interleave groups so
 * one song can contribute at most `maxPerSong` rows and the rest stays varied.
 */
export function diversifySearchTracks(tracks, limit = 20, maxPerSong = 2, query = '') {
  const groups = new Map()
  const q = normalize(query)
  const tokens = q.split(' ').filter(Boolean)
  // A song search should cap every upload that mentions the title. An artist
  // search should not: those tracks are different songs by the same person.
  const artistSearch = q && tracks.some((t) => normalize(t.artist).includes(q))
  const useQueryKey = q && tokens.length > 0 && tokens.length <= 3 && !artistSearch

  tracks.forEach((track, index) => {
    const titleNorm = normalize(track.title)
    const key =
      useQueryKey && tokens.every((token) => titleNorm.includes(token))
        ? `q:${q}`
        : songKey(track) || titleNorm
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push({ track, index, score: officialScore(track) })
  })

  const ordered = [...groups.values()]
    .map((list) =>
      list
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, maxPerSong)
    )
    .sort((a, b) => b[0].score - a[0].score || a[0].index - b[0].index)

  const out = []
  for (let rank = 0; rank < maxPerSong && out.length < limit; rank += 1) {
    for (const group of ordered) {
      if (out.length >= limit) break
      if (group[rank]) out.push(group[rank].track)
    }
  }
  return out
}
