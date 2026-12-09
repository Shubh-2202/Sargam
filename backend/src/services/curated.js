import { youtube } from './youtube.js'

/**
 * Curated Home collections.
 *
 * The seeds are real songs, not fabricated metadata: each is resolved live
 * through the provider and only a matching result is kept. Collections are
 * cached for two hours and the artwork resolver gives each track a square cover.
 */
const COLLECTIONS = {
  'on-repeat': {
    seeds: [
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
    ],
  },
  raatnama: {
    seeds: [
      { title: 'Save Your Tears', artist: 'The Weeknd' },
      { title: 'Mishri', artist: 'Anuv Jain' },
      { title: 'K.', artist: 'Cigarettes After Sex' },
      { title: 'Sage', artist: 'Ritviz' },
      { title: 'SLOW DANCING IN THE DARK', artist: 'Joji' },
      { title: 'Khoya', artist: 'Osho Jain' },
      { title: "when the party's over", artist: 'Billie Eilish' },
      { title: 'Dil Mere', artist: 'The Local Train' },
    ],
  },
  sukoon: {
    seeds: [
      { title: 'Baarishein', artist: 'Anuv Jain' },
      { title: 'Kasoor', artist: 'Prateek Kuhad' },
      { title: 'ocean eyes', artist: 'Billie Eilish' },
      { title: 'seasons', artist: 'Wave to Earth' },
      { title: 'Bandeya', artist: 'The Local Train' },
      { title: 'Joy', artist: 'When Chai Met Toast' },
      { title: 'Nothing', artist: 'Bruno Major' },
      { title: 'Dandelions', artist: 'Ruth B.' },
    ],
  },
  aks: {
    seeds: [
      { title: 'Do I Wanna Know?', artist: 'Arctic Monkeys' },
      { title: 'Somebody Else', artist: 'The 1975' },
      { title: 'Blue Hair', artist: 'TV Girl' },
      { title: 'Liggi', artist: 'Ritviz' },
      { title: 'Alag Aasmaan', artist: 'Anuv Jain' },
      { title: 'we fell in love in october', artist: 'girl in red' },
      { title: 'Coffee', artist: 'beabadoobee' },
      { title: 'Sofia', artist: 'Clairo' },
    ],
  },
  safarnama: {
    seeds: [
      { title: 'The Less I Know The Better', artist: 'Tame Impala' },
      { title: 'Jeet', artist: 'Ritviz' },
      { title: 'Aaoge Tum Kabhi', artist: 'The Local Train' },
      { title: 'Ride', artist: 'Lana Del Rey' },
      { title: 'Sweater Weather', artist: 'The Neighbourhood' },
      { title: 'Midnight City', artist: 'M83' },
      { title: 'Nightcall', artist: 'Kavinsky' },
      { title: 'Kahaani', artist: 'When Chai Met Toast' },
    ],
  },
  'ishq-theory': {
    seeds: [
      { title: 'i love you', artist: 'Billie Eilish' },
      { title: 'Husn', artist: 'Anuv Jain' },
      { title: 'Die For You', artist: 'The Weeknd' },
      { title: "Nothing's Gonna Hurt You Baby", artist: 'Cigarettes After Sex' },
      { title: 'Video Games', artist: 'Lana Del Rey' },
      { title: 'double take', artist: 'Dhruv' },
      { title: 'Tum Hi Ho', artist: 'Arijit Singh' },
      { title: 'Tera Hone Laga Hoon', artist: 'Atif Aslam' },
    ],
  },
  mehfil: {
    seeds: [
      { title: '505', artist: 'Arctic Monkeys' },
      { title: 'Sparks', artist: 'Coldplay' },
      { title: 'Creep', artist: 'Radiohead' },
      { title: 'Fix You', artist: 'Coldplay' },
      { title: 'Young And Beautiful', artist: 'Lana Del Rey' },
      { title: 'Pal Pal Dil Ke Paas', artist: 'Kishore Kumar' },
      { title: 'Lag Jaa Gale', artist: 'Lata Mangeshkar' },
      { title: 'Fly Me To The Moon', artist: 'Frank Sinatra' },
    ],
  },
}

const TTL_MS = 2 * 60 * 60 * 1000
const CONCURRENCY = 3

const caches = new Map()
const inflight = new Map()

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleMatchesSeed(seedTitle, trackTitle) {
  const wanted = normalize(seedTitle)
  const candidate = normalize(trackTitle)
  if (!wanted || !candidate) return false
  // Very short titles ("K.", "505") must match as their own word.
  if (wanted.length <= 3) return candidate.split(' ').includes(wanted)
  return candidate.includes(wanted)
}

function pickSeedResult(seed, tracks) {
  const artist = normalize(seed.artist)

  const both = tracks.find(
    (track) =>
      titleMatchesSeed(seed.title, track.title) &&
      normalize(track.artist).includes(artist)
  )
  if (both) return both

  return tracks.find((track) => titleMatchesSeed(seed.title, track.title)) || null
}

async function buildCollection(seeds, limit) {
  const results = new Array(seeds.length).fill(null)
  let cursor = 0

  async function worker() {
    for (;;) {
      const index = cursor
      cursor += 1
      if (index >= seeds.length) return

      const seed = seeds[index]
      try {
        const tracks = await youtube.searchMusic(
          `${seed.title} ${seed.artist}`,
          6
        )
        const picked = pickSeedResult(seed, tracks)
        if (picked) {
          results[index] = {
            ...picked,
            artist: seed.artist || picked.artist,
            artistId: '',
          }
        }
      } catch {
        /* keep the rest of the collection usable */
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, seeds.length) }, () => worker())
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

export function isCuratedCollection(id) {
  return Boolean(COLLECTIONS[id])
}

export async function getCurated(id, limit = 12) {
  const collection = COLLECTIONS[id]
  if (!collection) return []

  const seeds = collection.seeds
  const max = Math.max(1, Math.min(Number(limit) || seeds.length, seeds.length))

  const cached = caches.get(id)
  if (cached && cached.tracks.length >= max && Date.now() - cached.at < TTL_MS) {
    return cached.tracks.slice(0, max)
  }

  let request = inflight.get(id)
  if (!request) {
    request = buildCollection(seeds, seeds.length)
      .then((tracks) => {
        if (tracks.length > 0) caches.set(id, { at: Date.now(), tracks })
        return tracks
      })
      .finally(() => {
        inflight.delete(id)
      })
    inflight.set(id, request)
  }

  const tracks = await request
  return tracks.slice(0, max)
}

export function getOnRepeat(limit = 12) {
  return getCurated('on-repeat', limit)
}
