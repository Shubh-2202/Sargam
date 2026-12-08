import { Library } from '../models/Library.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { upsertTrack, resolveTrack } from '../services/trackCache.js'
import { audius } from '../services/audius.js'

const RECENT_LIMIT = 50

async function getOrCreateLibrary(userId) {
  let lib = await Library.findOne({ user: userId })
  if (!lib) lib = await Library.create({ user: userId })
  return lib
}

function publicLibrary(lib) {
  return {
    likedTracks: lib.likedTracks,
    savedAlbums: lib.savedAlbums,
    followedArtists: lib.followedArtists,
    recentlyPlayed: lib.recentlyPlayed,
  }
}

export const getLibrary = asyncHandler(async (req, res) => {
  const lib = await getOrCreateLibrary(req.user._id)
  const populated = await lib.populate([
    { path: 'likedTracks' },
    { path: 'recentlyPlayed.track' },
  ])

  res.json({
    likedSongs: populated.likedTracks.map((t) => t.toPublic()),
    savedAlbums: populated.savedAlbums,
    followedArtists: populated.followedArtists,
    recentlyPlayed: populated.recentlyPlayed
      .filter((r) => r.track)
      .map((r) => ({ track: r.track.toPublic(), playedAt: r.playedAt })),
  })
})

export const likeTrack = asyncHandler(async (req, res) => {
  const { trackId } = req.params
  const lib = await getOrCreateLibrary(req.user._id)

  let track = await resolveTrack(trackId)
  if (!track) {
    // YouTube tracks cannot be resolved through Audius, so accept the client's
    // already-loaded track metadata and cache it locally. Falling back to
    // Audius keeps Audius/provider-agnostic ids working as before.
    if (req.body?.track?.id) {
      track = await upsertTrack({ ...req.body.track, id: req.body.track.id || trackId })
    } else {
      const remote = await audius.getTrack(trackId)
      if (!remote) throw ApiError.notFound('Track not found to like')
      track = await upsertTrack(remote)
    }
  }

  if (!lib.likedTracks.some((id) => id.equals(track._id))) {
    lib.likedTracks.push(track._id)
    await lib.save()
  }

  res.json({ liked: true, trackId: track.providerId })
})

export const unlikeTrack = asyncHandler(async (req, res) => {
  const { trackId } = req.params
  const lib = await getOrCreateLibrary(req.user._id)
  const track = await resolveTrack(trackId)

  if (track) {
    lib.likedTracks = lib.likedTracks.filter((id) => !id.equals(track._id))
    await lib.save()
  }

  res.json({ liked: false, trackId })
})

export const saveAlbum = asyncHandler(async (req, res) => {
  const { id } = req.params
  const lib = await getOrCreateLibrary(req.user._id)

  const existing = lib.savedAlbums.find((a) => a.providerId === id)
  if (!existing) {
    const album = req.body?.album
    lib.savedAlbums.push(
      album || { providerId: id, title: 'Album', artist: '', artwork: '' }
    )
    await lib.save()
  }

  res.json({ saved: true, albumId: id })
})

export const unsaveAlbum = asyncHandler(async (req, res) => {
  const { id } = req.params
  const lib = await getOrCreateLibrary(req.user._id)
  lib.savedAlbums = lib.savedAlbums.filter((a) => a.providerId !== id)
  await lib.save()
  res.json({ saved: false, albumId: id })
})

export const followArtist = asyncHandler(async (req, res) => {
  const { artistId } = req.params
  const lib = await getOrCreateLibrary(req.user._id)

  if (!lib.followedArtists.some((a) => a.providerId === artistId)) {
    const artist = req.body?.artist
    lib.followedArtists.push(
      artist || { providerId: artistId, name: 'Artist', artwork: '' }
    )
    await lib.save()
  }

  res.json({ following: true, artistId })
})

export const unfollowArtist = asyncHandler(async (req, res) => {
  const { artistId } = req.params
  const lib = await getOrCreateLibrary(req.user._id)
  lib.followedArtists = lib.followedArtists.filter(
    (a) => a.providerId !== artistId
  )
  await lib.save()
  res.json({ following: false, artistId })
})

export const addRecent = asyncHandler(async (req, res) => {
  const { trackId } = req.params
  const lib = await getOrCreateLibrary(req.user._id)

  let track = await resolveTrack(trackId)
  if (!track) {
    // Same as likes: YouTube tracks must come from the client, since Audius
    // cannot resolve them.
    if (req.body?.track?.id) {
      track = await upsertTrack({ ...req.body.track, id: req.body.track.id || trackId })
    } else {
      const remote = await audius.getTrack(trackId)
      if (!remote) throw ApiError.notFound('Track not found')
      track = await upsertTrack(remote)
    }
  }

  lib.recentlyPlayed = lib.recentlyPlayed.filter(
    (r) => !r.track.equals(track._id)
  )
  lib.recentlyPlayed.unshift({ track: track._id, playedAt: new Date() })
  lib.recentlyPlayed = lib.recentlyPlayed.slice(0, RECENT_LIMIT)
  await lib.save()

  res.json({ ok: true, trackId: track.providerId })
})

export { publicLibrary, getOrCreateLibrary }
