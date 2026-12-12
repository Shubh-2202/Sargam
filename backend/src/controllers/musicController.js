import { spawn } from 'node:child_process'
import { audius } from '../services/audius.js'
import { youtube } from '../services/youtube.js'
import { ytmusic } from '../services/ytmusic.js'
import { attachAlbumArt } from '../services/itunesArtwork.js'
import { refineSearchTracks } from '../services/searchResults.js'
import { findLyrics } from '../services/lyrics.js'
import { getCurated, getOnRepeat, isCuratedCollection } from '../services/curated.js'
import { youtubeDlPath, isYoutubeId } from '../services/youtubeAudio.js'
import { Library } from '../models/Library.js'
import { upsertTrack } from '../services/trackCache.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

/** Resolve with `fallback` if `promise` takes longer than `ms` (never throws). */
function withTimeout(promise, ms, fallback) {
  return new Promise((resolve) => {
    let settled = false
    const done = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => done(fallback), ms)
    Promise.resolve(promise).then(done).catch(() => done(fallback))
  })
}

function providerOf(req) {
  const p = String(req.query.provider || req.body?.provider || 'youtube').toLowerCase()
  return p === 'audius' ? 'audius' : 'youtube'
}

/**
 * Album art is upgraded on card-sized surfaces only (trending, home rows,
 * search) because that is where YouTube's 16:9 poster thumbnails actually
 * hurt. Callers can opt out with `covers=0` (e.g. for dense list views).
 */
function wantsCovers(req) {
  return req.query.covers !== '0'
}

/**
 * Search. YouTube is the default provider (India-first catalog); Audius stays
 * available for artist/playlist browsing of independent music.
 */
export const search = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim()
  const type = String(req.query.type || 'all').toLowerCase()
  const limit = Math.min(Number(req.query.limit) || 20, 50)
  const provider = providerOf(req)
  // High-quality results are the default; `quality=all` restores raw hits.
  const quality =
    String(req.query.quality || 'high').toLowerCase() === 'all' ? 'all' : 'high'

  if (!q) {
    return res.json({ query: q, provider, quality, tracks: [], artists: [], playlists: [] })
  }

  if (provider === 'youtube') {
    // High-quality filtering drops a lot of junk, so pull a wider net of raw
    // hits before refining and de-duplicating.
    const fetchLimit =
      quality === 'high'
        ? Math.min(Math.max(limit * 3, 40), 50)
        : Math.min(Math.max(limit * 2, limit + 10), 50)

    // Prefer YouTube Music's music-only index: clean single tracks and 1200px
    // square covers. Purely additive — the hits carry a normal YouTube videoId,
    // so the existing IFrame engine plays them untouched, and any failure leaves
    // the legacy YouTube search to fill in.
    const musicTracks = await ytmusic.searchMusic(q, fetchLimit).catch(() => [])
    let tracks = musicTracks

    // Only reach for the slower legacy sources when YT Music came back thin, and
    // never let that fallback hold the response for more than a moment — a fast
    // partial answer beats a slow complete one.
    if (tracks.length < Math.ceil(limit * 0.6)) {
      const legacyRaw = await withTimeout(
        youtube.searchMusic(q, fetchLimit).catch(() => []),
        2500,
        []
      )
      const legacy = refineSearchTracks(legacyRaw, { limit, query: q, quality })
      const seen = new Set(tracks.map((track) => track.id))
      for (const track of legacy) {
        if (tracks.length >= limit) break
        if (track?.id && !seen.has(track.id)) {
          seen.add(track.id)
          tracks.push(track)
        }
      }
    }

    tracks = tracks.slice(0, limit)

    // Ensure every result carries a real square album cover. YT Music hits
    // already have clean 1200px covers (skipped); any legacy YouTube fallbacks
    // keep a 16:9 poster, so those get a true square cover from iTunes/Deezer/
    // Saavn with the original thumbnail kept as a mirror fallback.
    if (quality === 'high' && wantsCovers(req) && tracks.length) {
      tracks = await attachAlbumArt(tracks, {
        max: Math.min(limit, 24),
        skipSquare: true,
        budgetMs: 800,
      })
    }

    return res.json({
      query: q,
      provider,
      quality,
      source: musicTracks.length ? 'ytmusic' : 'youtube',
      tracks,
      artists: [],
      playlists: [],
    })
  }

  const [tracks, artists, playlists] = await Promise.all([
    type === 'artists' || type === 'playlists'
      ? []
      : audius.searchTracks(q, limit).catch(() => []),
    type === 'tracks' || type === 'playlists'
      ? []
      : audius.searchArtists(q, Math.min(limit, 12)).catch(() => []),
    type === 'tracks' || type === 'artists'
      ? []
      : audius.searchPlaylists(q, Math.min(limit, 12)).catch(() => []),
  ])

  res.json({ query: q, provider, tracks, artists, playlists })
})

/**
 * Fast search suggestions (typeahead). Tiny payload, short cache, so the search
 * bar can show feedback the instant the user types while the full song search
 * resolves in the background.
 */
export const suggest = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim()
  if (q.length < 2) return res.json({ query: q, suggestions: [] })
  const suggestions = await ytmusic.suggestions(q, 8).catch(() => [])
  res.json({ query: q, suggestions })
})

/**
 * YouTube-recommended tracks for a video. Autoplay uses this so it follows the
 * current track's vibe instead of replaying arbitrary search results.
 */
export const related = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '').trim()
  if (!id) throw ApiError.badRequest('A video id is required')
  const limit = Math.min(Number(req.query.limit) || 10, 20)

  // YouTube Music's "up next" radio returns official tracks with album metadata,
  // so autoplay no longer appends raw user uploads ("... OFFICIAL M...", tags).
  const musicTracks = await ytmusic.related(id, limit).catch(() => [])
  const tracks = musicTracks.length > 0
    ? musicTracks
    : await youtube.related(id, limit)

  res.json({ tracks, source: musicTracks.length ? 'ytmusic' : 'youtube' })
})

const forYouCache = new Map()
const FOR_YOU_TTL_MS = 10 * 60 * 1000

/**
 * Taste-based recommendations: related videos from recently played/liked
 * tracks plus the user's most frequent artists. Falls back to the curated
 * recommended pool for new accounts with no history.
 */
export const forYou = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 24)
  const userId = String(req.user._id)
  const cached = forYouCache.get(userId)
  if (cached && Date.now() - cached.at < FOR_YOU_TTL_MS) {
    return res.json({ tracks: cached.tracks.slice(0, limit), personalized: cached.personalized })
  }

  const lib = await Library.findOne({ user: req.user._id })
    .populate('likedTracks')
    .populate('recentlyPlayed.track')
    .catch(() => null)

  const liked = (lib?.likedTracks || []).filter(Boolean)
  const recent = (lib?.recentlyPlayed || [])
    .map((entry) => entry.track)
    .filter(Boolean)
  const seeds = [...recent, ...liked]
  const excluded = new Set(
    seeds.map((t) => t.providerId || t.id).filter(Boolean)
  )

  const artistCounts = new Map()
  for (const track of seeds) {
    const artist = String(track.artist || '').trim()
    if (!artist) continue
    artistCounts.set(artist, (artistCounts.get(artist) || 0) + 1)
  }
  const topArtists = [...artistCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([artist]) => artist)

  const youtubeSeeds = seeds
    .filter((t) => t.provider === 'youtube' && (t.providerId || t.id))
    .slice(0, 3)
    .map((t) => t.providerId || t.id)

  const groups = await Promise.all([
    ...youtubeSeeds.map((id) => youtube.related(id, 8).catch(() => [])),
    ...topArtists.map((artist) =>
      youtube.searchMusic(`${artist} songs`, 8).catch(() => [])
    ),
  ])

  const scored = new Map()
  groups.forEach((list, groupIndex) => {
    list.forEach((track, rank) => {
      if (!track?.id || excluded.has(track.id)) return
      const add = 1 / (rank + 1) + (groupIndex < youtubeSeeds.length ? 0.5 : 0)
      const prev = scored.get(track.id)
      if (prev) prev.score += add
      else scored.set(track.id, { track, score: add })
    })
  })

  let tracks = [...scored.values()]
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.track)
    .slice(0, limit)

  if (tracks.length < limit) {
    const fallback = await getCurated('recommended', Math.max(limit, 9)).catch(() => [])
    for (const track of fallback) {
      if (tracks.length >= limit) break
      if (!track?.id || excluded.has(track.id)) continue
      if (!tracks.some((t) => t.id === track.id)) tracks.push(track)
    }
  }

  const personalized = seeds.length > 0
  if (wantsCovers(req) && tracks.length) {
    tracks = await attachAlbumArt(tracks, {
      max: Math.min(limit, 16),
      skipSquare: true,
      budgetMs: 1800,
    })
  }
  forYouCache.set(userId, { at: Date.now(), tracks, personalized })
  if (forYouCache.size > 200) {
    forYouCache.delete(forYouCache.keys().next().value)
  }
  res.json({ tracks, personalized })
})

export const trending = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 24, 50)
  const provider = providerOf(req)
  const force = req.query.force === '1' || req.query.force === 'true'

  if (provider === 'youtube') {
    let tracks = await youtube.trending(limit, { force }).catch(() => [])
    // Resolve real square covers on the card surfaces. The resolver's token
    // bucket keeps Apple within limits; misses are enriched in the background.
    if (wantsCovers(req) && tracks.length) {
      tracks = await attachAlbumArt(tracks, { max: Math.min(limit, 24) })
    }
    return res.json({ provider, region: 'IN', tracks, underground: [] })
  }

  const genre = req.query.genre ? String(req.query.genre) : undefined
  const time = ['week', 'month', 'year', 'allTime'].includes(req.query.time)
    ? req.query.time
    : 'week'

  const [tracks, underground] = await Promise.all([
    audius.getTrending({ genre, time, limit }),
    genre ? Promise.resolve([]) : audius.getUndergroundTrending(8).catch(() => []),
  ])

  res.json({ provider, genre: genre || null, time, tracks, underground })
})

export const onRepeat = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 24)
  let tracks = await getOnRepeat(limit)
  if (wantsCovers(req) && tracks.length) {
    tracks = await attachAlbumArt(tracks, { max: limit })
  }
  res.json({ tracks })
})

export const curatedCollection = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '')
  if (!isCuratedCollection(id)) {
    throw ApiError.notFound('Collection not found')
  }

  const limit = Math.min(Number(req.query.limit) || 20, 24)
  let tracks = await getCurated(id, limit)
  if (wantsCovers(req) && tracks.length) {
    tracks = await attachAlbumArt(tracks, { max: limit })
  }
  res.json({ id, tracks })
})

export const getTrack = asyncHandler(async (req, res) => {
  const provider = providerOf(req)
  const track =
    provider === 'youtube'
      ? await youtube.getVideo(req.params.id)
      : await audius.getTrack(req.params.id)
  if (!track) throw ApiError.notFound('Track not found')
  res.json({ track })
})

export const getArtist = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '')
  const name = String(req.query.name || '').trim()
  const provider = String(req.query.provider || '').toLowerCase()

  if (provider === 'youtube' || name || /^UC[\w-]+$/.test(id)) {
    const label = name || id
    const tracks = await youtube.searchMusic(`${label} songs`, 20).catch(() => [])
    const norm = (value) =>
      String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const wanted = norm(label)
    const matching = tracks.filter(
      (track) =>
        norm(track.artist).includes(wanted) ||
        norm(track.title).includes(wanted)
    )
    const list = matching.length >= 4 ? matching : tracks
    if (!list.length) throw ApiError.notFound('Artist not found')
    const coverList =
      wantsCovers(req) && list.length
        ? await attachAlbumArt(list, { max: Math.min(list.length, 20), skipSquare: true, budgetMs: 1800 })
        : list
    return res.json({
      artist: {
        id,
        provider: 'youtube',
        name: label,
        artwork: coverList[0]?.artwork || '',
        followers: 0,
      },
      tracks: coverList,
    })
  }

  const [artist, tracks] = await Promise.all([
    audius.getArtist(id),
    audius.getArtistTracks(id, 20).catch(() => []),
  ])
  if (!artist) throw ApiError.notFound('Artist not found')
  res.json({ artist, tracks })
})

export const getPlaylist = asyncHandler(async (req, res) => {
  const playlist = await audius.getPlaylist(req.params.id)
  if (!playlist) throw ApiError.notFound('Playlist not found')
  res.json({ playlist })
})

/**
 * Lyrics for a track. Looked up by title/artist/duration rather than provider
 * id, because no streaming provider exposes lyrics and LRCLIB indexes songs.
 * A miss is a normal outcome, not an error.
 */
export const lyrics = asyncHandler(async (req, res) => {
  const title = String(req.query.title || '').trim()
  const artist = String(req.query.artist || '').trim()
  const duration = Number(req.query.duration) || 0

  if (!title) throw ApiError.badRequest('A track title is required')

  const result = await findLyrics(title, artist, duration).catch(() => null)
  if (!result) {
    return res.json({ lyrics: null, found: false })
  }
  res.json({ lyrics: result, found: true })
})

/**
 * Audio fallback for YouTube videos the IFrame player can't embed (error 150).
 * Resolves a direct audio stream URL via yt-dlp and redirects the client to it.
 * Works best when the API runs on the same machine as the client (desktop app),
 * because googlevideo URLs are matched to the resolving client.
 */
export const youtubeAudioStream = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '').trim()
  if (!isYoutubeId(id)) throw ApiError.badRequest('Invalid video id')

  res.set('Content-Type', 'audio/mp4')
  res.set('Cache-Control', 'no-store')

  const child = spawn(youtubeDlPath, [
    '-f',
    'bestaudio[ext=m4a]/bestaudio',
    '-o',
    '-',
    '--no-warnings',
    '--no-playlist',
    '--no-progress',
    `https://www.youtube.com/watch?v=${id}`,
  ])

  child.stdout.pipe(res)
  child.on('error', () => {
    try {
      res.end()
    } catch {
      /* ignore */
    }
  })
  child.on('close', () => {
    try {
      res.end()
    } catch {
      /* ignore */
    }
  })
  // Stop yt-dlp if the client disconnects (seek/close).
  req.on('close', () => {
    try {
      child.kill()
    } catch {
      /* ignore */
    }
  })
})

/**
 * Resolve a playable stream URL for an Audius track (302 redirect).
 * YouTube tracks are played client-side via the IFrame API and never hit this.
 */
export const stream = asyncHandler(async (req, res) => {
  const { candidates } = await audius.resolveStreamUrl(req.params.id)
  if (!candidates.length) throw ApiError.notFound('No stream available')
  res.redirect(302, candidates[0])
})

export const cacheTrack = asyncHandler(async (req, res) => {
  const track =
    providerOf(req) === 'youtube'
      ? await youtube.getVideo(req.params.id)
      : await audius.getTrack(req.params.id)
  if (!track) throw ApiError.notFound('Track not found')
  const saved = await upsertTrack(track)
  res.json({ track: saved.toPublic(), mongoId: saved._id })
})
