import { connectDB, disconnectDB } from '../config/db.js'
import { User } from '../models/User.js'
import { Library } from '../models/Library.js'
import { Playlist } from '../models/Playlist.js'
import { youtube } from '../services/youtube.js'
import { upsertTrack } from '../services/trackCache.js'

const DEMO = {
  username: 'elenavance',
  email: 'elena@sargam.audio',
  password: 'sargam123',
  displayName: 'Elena Vance',
}

// Free lifetime premium account for a college member (granted by college ID).
const PREMIUM_MEMBER = {
  username: 'shubh',
  email: 'shubh@sargam.audio',
  password: 'sargam123',
  displayName: 'Shubh',
  membership: {
    tier: 'premium',
    source: 'college',
    collegeId: '25BCE10618',
    premiumSince: new Date(),
    premiumExpires: null,
  },
}

const PLAYLIST_SEEDS = [
  { name: 'Bollywood Hits', query: 'bollywood new song 2024', description: 'The biggest Bollywood tracks right now.' },
  { name: 'Punjabi Party', query: 'punjabi song 2024', description: 'Bhangra beats and Punjabi bangers.' },
  { name: 'Hindi Romantic', query: 'hindi romantic song', description: 'Love songs for every mood.' },
  { name: 'Hindi Lo-Fi', query: 'hindi lofi song', description: 'Chill slowed + reverb Hindi cuts.' },
  { name: 'Late Night Drive', query: 'arijit singh song', description: 'Arijit and friends for the long way home.' },
]

async function fetchHindi() {
  const queries = [
    'bollywood new song 2024',
    'arijit singh song',
    'punjabi song 2024',
    'hindi romantic song',
    'hindi lofi song',
    'shreya ghoshal song',
  ]
  const seen = new Set()
  const all = []
  for (const q of queries) {
    const list = await youtube.searchMusic(q, 12).catch(() => [])
    for (const t of list) {
      if (!seen.has(t.id)) {
        seen.add(t.id)
        all.push(t)
      }
    }
  }
  return all
}

async function main() {
  console.log('🌱 Seeding SARGAM…')
  await connectDB()

  await Promise.all([
    User.deleteMany({ email: { $in: [DEMO.email, PREMIUM_MEMBER.email] } }),
    Library.deleteMany({}),
    Playlist.deleteMany({}),
  ])

  const user = await User.create(DEMO)
  const library = await Library.create({ user: user._id })

  const member = await User.create(PREMIUM_MEMBER)
  await Library.create({ user: member._id })

  let trending = []
  try {
    trending = await fetchHindi()
    console.log(`   fetched ${trending.length} Hindi tracks from YouTube`)
  } catch (err) {
    console.warn('   ⚠ could not reach YouTube, playlists will be empty:', err.message)
  }

  const savedTracks = []
  for (const t of trending) {
    try {
      savedTracks.push(await upsertTrack(t))
    } catch {
      // skip tracks that fail to cache
    }
  }

  library.likedTracks = savedTracks.slice(0, 10).map((t) => t._id)
  library.recentlyPlayed = savedTracks.slice(0, 8).map((t) => ({
    track: t._id,
    playedAt: new Date(),
  }))
  await library.save()

  let cursor = 0
  for (const seed of PLAYLIST_SEEDS) {
    const slice = savedTracks.slice(cursor, cursor + 8)
    cursor += 8
    const artwork = slice[0]?.artwork || ''
    await Playlist.create({
      name: seed.name,
      description: seed.description,
      owner: user._id,
      artwork,
      tracks: slice.map((t) => t._id),
      privacy: 'public',
      pinned: seed.name === 'Bollywood Hits',
    })
  }

  // Give the premium member a small personal library so the account is usable.
  const memberLibrary = await Library.findOne({ user: member._id })
  memberLibrary.likedTracks = savedTracks.slice(10, 18).map((t) => t._id)
  memberLibrary.recentlyPlayed = savedTracks.slice(10, 15).map((t) => ({
    track: t._id,
    playedAt: new Date(),
  }))
  await memberLibrary.save()
  await Playlist.create({
    name: "Shubh's Mix",
    description: 'Personal playlist for the premium member.',
    owner: member._id,
    artwork: savedTracks[10]?.artwork || '',
    tracks: savedTracks.slice(10, 18).map((t) => t._id),
    privacy: 'private',
    pinned: true,
  })

  console.log('\n✔ Seed complete')
  console.log('   ── free member ──')
  console.log('   login:    elena@sargam.audio')
  console.log('   password: sargam123')
  console.log('   ── premium member (college, 25BCE10618) ──')
  console.log('   login:    shubh@sargam.audio')
  console.log('   password: sargam123')
  console.log(`   playlists: ${PLAYLIST_SEEDS.length + 1}`)
  console.log(`   liked songs: ${library.likedTracks.length}`)

  await disconnectDB()
  process.exit(0)
}

main().catch(async (err) => {
  console.error('✖ Seed failed:', err)
  await disconnectDB().catch(() => {})
  process.exit(1)
})
