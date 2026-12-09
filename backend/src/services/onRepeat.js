import { youtube } from './youtube.js'

/**
 * "On Repeat" — a curated, aesthetic/gen-Z feed.
 *
 * The seeds are real songs, not fabricated track data: each one is resolved
 * live through the provider's search, and only a result whose title matches
 * the seed is kept. The mix intentionally interleaves Indian and international
 * artists so the collection reads as a mood rather than a language.
 */
const SEEDS = [
  { title: 'Blinding Lights', artist: 'The Weeknd' },
  { title: 'Husn', artist: 'Anuv Jain' },
  { title: 'lovely', artist: 'Billie Eilish' },
  { title: 'cold/mess', artist: 'Prateek Kuhad' },
  { title: 'Apocalypse', artist: 'Cigarettes After Sex' },
  { title: 'Udd Gaye', artist: 'Ritviz' },
  { title: '505', artist: 'Arctic Monkeys' },
  { title: 'Kahaani', artist: 'When Chai Met Toast' },
  { title: 'Lovers Rock', artist: 'TV Girl' },
  { title: 'Choo Lo', artist: 'The Local Train' },
  { title: 'Summertime Sadness', artist: 'Lana Del Rey' },
  { title: 'Glimpse of Us', artist: 'Joji' },
]

const TTL_MS = 2 * 60 * 60 * 1000
const CONCURRENCY = 6

let cache = { at: 0, tracks: [] }
let inflight = null

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Pick the result that actually corresponds to the seed song. */
function pickSeedResult(seed, tracks) {
  const title = normalize(seed.title)
  const artist = normalize(seed.artist)

  const both = tracks.find(
    (track) =>
      normalize(track.title).includes(title) &&
      normalize(track.artist).includes(artist)
  )
  if (both) return both

  return tracks.find((track) => normalize(track.title).includes(title)) || null
}

async function buildFeed(limit) {
  const results = new Array(SEEDS.length).fill(null)
  let cursor = 0

  async function worker() {
    for (;;) {
      const index = cursor
      cursor += 1
      if (index >= SEEDS.length) return

      const seed = SEEDS[index]
      try {
        const tracks = await youtube.searchMusic(
          `${seed.title} ${seed.artist}`,
          6
        )
        const picked = pickSeedResult(seed, tracks)
        if (picked) {
          // The official audio is sometimes uploaded by a lyric/curation
          // channel; the seed artist is the correct display artist.
          results[index] = {
            ...picked,
            artist: seed.artist || picked.artist,
            artistId: '',
          }
        }
      } catch {
        /* keep the rest of the feed usable */
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, SEEDS.length) }, () => worker())
  )

  const seen = new Set()
  const tracks = []
  for (const track of results) {
    if (!track || !track.id || seen.has(track.id)) continue
    seen.add(track.id)
    tracks.push(track)
    if (tracks.length >= limit) break
  }

  return tracks
}

/** Stable for 2 hours so the Home row doesn't reshuffle on every reload. */
export async function getOnRepeat(limit = 12) {
  const max = Math.max(1, Math.min(Number(limit) || 12, SEEDS.length))

  if (cache.tracks.length >= max && Date.now() - cache.at < TTL_MS) {
    return cache.tracks.slice(0, max)
  }

  if (!inflight) {
    inflight = buildFeed(SEEDS.length)
      .then((tracks) => {
        if (tracks.length > 0) cache = { at: Date.now(), tracks }
        return tracks
      })
      .finally(() => {
        inflight = null
      })
  }

  const tracks = await inflight
  return tracks.slice(0, max)
}
