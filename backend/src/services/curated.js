import { youtube } from './youtube.js'

/**
 * Curated Home collections.
 *
 * Each collection has a pool of real aesthetic/gen-Z songs. The pool is
 * deterministically shuffled per hourly bucket, so every hour the row rotates
 * to a different set without reshuffling on reload. Seeds are resolved live
 * through the provider and only matching results are kept.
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
      { title: 'beside you', artist: 'Keshi' },
      { title: 'love.', artist: 'Wave to Earth' },
      { title: 'the perfect pair', artist: 'beabadoobee' },
      { title: 'double take', artist: 'Dhruv' },
      { title: 'Alag Aasmaan', artist: 'Anuv Jain' },
      { title: 'Kasoor', artist: 'Prateek Kuhad' },
      { title: 'About You', artist: 'The 1975' },
      { title: 'Pink + White', artist: 'Frank Ocean' },
      { title: 'Starboy', artist: 'The Weeknd' },
      { title: 'Space Song', artist: 'Beach House' },
      { title: 'Daddy Issues', artist: 'The Neighbourhood' },
      { title: 'Heartbreak Anniversary', artist: 'Giveon' },
      { title: 'Snooze', artist: 'SZA' },
      { title: 'Tek It', artist: 'Cafuné' },
      { title: 'Dark Red', artist: 'Steve Lacy' },
      { title: 'The Night We Met', artist: 'Lord Huron' },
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
      { title: 'Not Allowed', artist: 'TV Girl' },
      { title: 'Chamber of Reflection', artist: 'Mac DeMarco' },
      { title: 'Let It Happen', artist: 'Tame Impala' },
      { title: 'Die For You', artist: 'The Weeknd' },
      { title: 'Young And Beautiful', artist: 'Lana Del Rey' },
      { title: 'Sunsetz', artist: 'Cigarettes After Sex' },
      { title: 'everything i wanted', artist: 'Billie Eilish' },
      { title: 'Yeah Right', artist: 'Joji' },
      { title: 'Space Song', artist: 'Beach House' },
      { title: 'Daddy Issues', artist: 'The Neighbourhood' },
      { title: 'The Night We Met', artist: 'Lord Huron' },
      { title: 'Sweater Weather', artist: 'The Neighbourhood' },
      { title: 'Dark Red', artist: 'Steve Lacy' },
      { title: 'telepatía', artist: 'Kali Uchis' },
      { title: 'Rosyln', artist: 'Bon Iver & St. Vincent' },
      { title: 'Vampire', artist: 'Olivia Rodrigo' },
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
      { title: 'Teenage Dream', artist: 'Stephen Dawes' },
      { title: 'ceilings', artist: 'Lizzy McAlpine' },
      { title: 'Easily', artist: 'Bruno Major' },
      { title: 'Bloom', artist: 'The Paper Kites' },
      { title: 'Anchor', artist: 'Novo Amor' },
      { title: 'Coastline', artist: 'Hollow Coves' },
      { title: 'Turning Page', artist: 'Sleeping At Last' },
      { title: 'Alag Aasmaan', artist: 'Anuv Jain' },
      { title: 'Yellow', artist: 'Coldplay' },
      { title: 'Sparks', artist: 'Coldplay' },
      { title: 'To Build a Home', artist: 'The Cinematic Orchestra' },
      { title: 'Je te laisserai des mots', artist: 'Patrick Watson' },
      { title: 'The Night We Met', artist: 'Lord Huron' },
      { title: 'Sweet Creature', artist: 'Harry Styles' },
      { title: 'Rosyln', artist: 'Bon Iver & St. Vincent' },
      { title: 'Heart to Heart', artist: 'Mac DeMarco' },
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
      { title: 'About You', artist: 'The 1975' },
      { title: 'I Wanna Be Yours', artist: 'Arctic Monkeys' },
      { title: 'Cigarette Daydreams', artist: 'Cage The Elephant' },
      { title: 'Show Me How', artist: 'Men I Trust' },
      { title: 'Alrighty Aphrodite', artist: 'Peach Pit' },
      { title: 'Can I Call You Tonight?', artist: 'Dayglow' },
      { title: 'Are You Bored Yet?', artist: 'Wallows' },
      { title: 'Buttercup', artist: 'Hippo Campus' },
      { title: 'Space Song', artist: 'Beach House' },
      { title: 'Chamber of Reflection', artist: 'Mac DeMarco' },
      { title: 'Everlong', artist: 'Foo Fighters' },
      { title: 'Duvet', artist: 'bôa' },
      { title: 'This Charming Man', artist: 'The Smiths' },
      { title: 'Sweater Weather', artist: 'The Neighbourhood' },
      { title: 'Bags', artist: 'Clairo' },
      { title: 'The Less I Know the Better', artist: 'Tame Impala' },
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
      { title: 'Let It Happen', artist: 'Tame Impala' },
      { title: 'Mr. Brightside', artist: 'The Killers' },
      { title: 'Someday', artist: 'The Strokes' },
      { title: 'Outro', artist: 'M83' },
      { title: 'A Moment Apart', artist: 'ODESZA' },
      { title: 'Innerbloom', artist: 'RÜFÜS DU SOL' },
      { title: 'Intro', artist: 'The xx' },
      { title: "Why'd You Only Call Me When You're High?", artist: 'Arctic Monkeys' },
      { title: 'Kids', artist: 'MGMT' },
      { title: 'Electric Feel', artist: 'MGMT' },
      { title: 'Time to Pretend', artist: 'MGMT' },
      { title: 'Undercover Martyn', artist: 'Two Door Cinema Club' },
      { title: 'Take a Walk', artist: 'Passion Pit' },
      { title: 'Lisztomania', artist: 'Phoenix' },
      { title: '1901', artist: 'Phoenix' },
      { title: 'Space Song', artist: 'Beach House' },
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
      { title: 'lovely', artist: 'Billie Eilish' },
      { title: 'Mishri', artist: 'Anuv Jain' },
      { title: 'Glimpse of Us', artist: 'Joji' },
      { title: 'Kasoor', artist: 'Prateek Kuhad' },
      { title: 'Young And Beautiful', artist: 'Lana Del Rey' },
      { title: 'Apocalypse', artist: 'Cigarettes After Sex' },
      { title: 'Jeene Laga Hoon', artist: 'Atif Aslam' },
      { title: 'Raataan Lambiyan', artist: 'Jubin Nautiyal' },
      { title: 'The Night We Met', artist: 'Lord Huron' },
      { title: 'Dark Red', artist: 'Steve Lacy' },
      { title: 'telepatía', artist: 'Kali Uchis' },
      { title: 'Snooze', artist: 'SZA' },
      { title: 'Heartbreak Anniversary', artist: 'Giveon' },
      { title: 'Until I Found You', artist: 'Stephen Sanchez' },
      { title: 'Love Is a Bitch', artist: 'Two Feet' },
      { title: 'Die With A Smile', artist: 'Lady Gaga & Bruno Mars' },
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
      { title: 'The Scientist', artist: 'Coldplay' },
      { title: 'No Surprises', artist: 'Radiohead' },
      { title: 'Something', artist: 'The Beatles' },
      { title: 'My Way', artist: 'Frank Sinatra' },
      { title: 'Mere Sapnon Ki Rani', artist: 'Kishore Kumar' },
      { title: 'Tere Bina Jiya Jaye Na', artist: 'Lata Mangeshkar' },
      { title: 'Summertime Sadness', artist: 'Lana Del Rey' },
      { title: 'I Wanna Be Yours', artist: 'Arctic Monkeys' },
      { title: 'Yellow', artist: 'Coldplay' },
      { title: 'Hallelujah', artist: 'Leonard Cohen' },
      { title: 'Moon River', artist: 'Frank Sinatra' },
      { title: "Can't Help Falling in Love", artist: 'Elvis Presley' },
      { title: 'La Vie en Rose', artist: 'Édith Piaf' },
      { title: 'Killing Me Softly with His Song', artist: 'Roberta Flack' },
      { title: "Ain't No Sunshine", artist: 'Bill Withers' },
      { title: 'Wish You Were Here', artist: 'Pink Floyd' },
    ],
  },
  recommended: {
    seeds: [
      { title: 'drivers license', artist: 'Olivia Rodrigo' },
      { title: 'Husn', artist: 'Anuv Jain' },
      { title: 'bad guy', artist: 'Billie Eilish' },
      { title: 'cold/mess', artist: 'Prateek Kuhad' },
      { title: 'Save Your Tears', artist: 'The Weeknd' },
      { title: 'Udd Gaye', artist: 'Ritviz' },
      { title: 'I Wanna Be Yours', artist: 'Arctic Monkeys' },
      { title: 'Choo Lo', artist: 'The Local Train' },
      { title: 'Close To You', artist: 'Gracie Abrams' },
      { title: 'Kahaani', artist: 'When Chai Met Toast' },
      { title: 'Apocalypse', artist: 'Cigarettes After Sex' },
      { title: 'Mishri', artist: 'Anuv Jain' },
      { title: 'Heather', artist: 'Conan Gray' },
      { title: 'Kasoor', artist: 'Prateek Kuhad' },
      { title: 'About You', artist: 'The 1975' },
      { title: 'seasons', artist: 'Wave to Earth' },
      { title: 'Space Song', artist: 'Beach House' },
      { title: 'Dark Red', artist: 'Steve Lacy' },
      { title: 'The Night We Met', artist: 'Lord Huron' },
      { title: 'Daddy Issues', artist: 'The Neighbourhood' },
      { title: 'Snooze', artist: 'SZA' },
      { title: 'Until I Found You', artist: 'Stephen Sanchez' },
      { title: 'Tek It', artist: 'Cafuné' },
      { title: 'Romantic Homicide', artist: 'd4vd' },
    ],
  },
}

const ROTATION_MS = 60 * 60 * 1000
const CONCURRENCY = 3
const CACHE_MAX = 60

// Songs are short; anything longer is a compilation/mix and must not appear.
const MAX_SONG_SECONDS = 720
const COMPILATION_TITLE =
  /\b(?:jukebox|non[\s-]?stop|mega\s*mix|compilation|full\s+album|best\s+songs?|all\s+songs?|songs?\s+collection|medley|1\s*hour|one\s*hour|dj\s+(?:mix|set))\b/i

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

function hashString(value) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed) {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle(items, seedText) {
  const list = [...items]
  const random = mulberry32(hashString(seedText))
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** Deterministic per hourly bucket: a reload inside the hour is stable. */
function selectSeeds(id, seeds, bucket, count) {
  return seededShuffle(seeds, `${id}:${bucket}`).slice(
    0,
    Math.min(count, seeds.length)
  )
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
        const isSong =
          picked &&
          !(Number(picked.duration) > MAX_SONG_SECONDS) &&
          !COMPILATION_TITLE.test(String(picked.title || ''))
        if (isSong) {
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

/** Exposed for rotation tests/diagnostics. */
export function selectCuratedSeeds(id, bucket, count) {
  const collection = COLLECTIONS[id]
  if (!collection) return []
  return selectSeeds(id, collection.seeds, bucket, count)
}

export async function getCurated(id, limit = 12) {
  const collection = COLLECTIONS[id]
  if (!collection) return []

  const max = Math.max(
    1,
    Math.min(Number(limit) || collection.seeds.length, collection.seeds.length)
  )
  const bucket = Math.floor(Date.now() / ROTATION_MS)
  const cacheKey = `${id}:${bucket}:${max}`

  const cached = caches.get(cacheKey)
  if (cached) return cached.tracks.slice(0, max)

  const selection = selectSeeds(
    id,
    collection.seeds,
    bucket,
    Math.min(max + 3, collection.seeds.length)
  )

  let request = inflight.get(cacheKey)
  if (!request) {
    request = buildCollection(selection, max)
      .then((tracks) => {
        caches.set(cacheKey, { at: Date.now(), tracks })
        if (caches.size > CACHE_MAX) {
          caches.delete(caches.keys().next().value)
        }
        return tracks
      })
      .finally(() => {
        inflight.delete(cacheKey)
      })
    inflight.set(cacheKey, request)
  }

  const tracks = await request
  return tracks.slice(0, max)
}

export function getOnRepeat(limit = 20) {
  return getCurated('on-repeat', limit)
}
