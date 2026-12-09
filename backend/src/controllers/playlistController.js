import { z } from 'zod'
import { Playlist } from '../models/Playlist.js'
import { Track } from '../models/Track.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { upsertTrack, resolveTrack } from '../services/trackCache.js'
import { audius } from '../services/audius.js'

export const createPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional(),
  privacy: z.enum(['public', 'private']).optional(),
})

export const updatePlaylistSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  privacy: z.enum(['public', 'private']).optional(),
  pinned: z.boolean().optional(),
  artwork: z.string().max(2_000_000).optional(),
})

function publicPlaylist(pl) {
  return {
    id: pl._id,
    name: pl.name,
    description: pl.description,
    owner: pl.owner,
    artwork: pl.artwork,
    privacy: pl.privacy,
    pinned: pl.pinned,
    trackCount: pl.tracks?.length || 0,
    tracks: (pl.tracks || []).map((t) =>
      typeof t.toPublic === 'function' ? t.toPublic() : t
    ),
    createdAt: pl.createdAt,
    updatedAt: pl.updatedAt,
  }
}

async function findOwnedPlaylist(id, userId) {
  if (!id.match(/^[a-f0-9]{24}$/i)) throw ApiError.notFound('Playlist not found')
  const pl = await Playlist.findById(id)
  if (!pl) throw ApiError.notFound('Playlist not found')
  if (!pl.owner.equals(userId)) throw ApiError.forbidden('Not your playlist')
  return pl
}

async function ensureTrack(trackId, meta) {
  let track = await resolveTrack(trackId)
  if (!track && meta?.id) {
    track = await upsertTrack({
      ...meta,
      id: trackId,
      provider: meta.provider || 'youtube',
    })
  }
  if (!track) {
    const remote = await audius.getTrack(trackId)
    if (!remote) throw ApiError.notFound('Track not found')
    track = await upsertTrack(remote)
  }
  return track
}

export const listPlaylists = asyncHandler(async (req, res) => {
  const playlists = await Playlist.find({ owner: req.user._id })
    .sort({ pinned: -1, updatedAt: -1 })
    .populate('tracks')
  res.json({ playlists: playlists.map(publicPlaylist) })
})

export const getPlaylist = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  await pl.populate('tracks')
  res.json({ playlist: publicPlaylist(pl) })
})

export const createPlaylist = asyncHandler(async (req, res) => {
  const pl = await Playlist.create({
    ...req.body,
    owner: req.user._id,
  })
  res.status(201).json({ playlist: publicPlaylist(pl) })
})

export const updatePlaylist = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  Object.assign(pl, req.body)
  await pl.save()
  await pl.populate('tracks')
  res.json({ playlist: publicPlaylist(pl) })
})

export const deletePlaylist = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  await pl.deleteOne()
  res.json({ ok: true })
})

export const addTracks = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  const ids = Array.isArray(req.body?.trackIds)
    ? req.body.trackIds
    : [req.body?.trackId].filter(Boolean)

  if (ids.length === 0) throw ApiError.badRequest('No tracks provided')

  // The client can send the provider metadata for search results that have not
  // been played yet, so adding a fresh YouTube track doesn't require Audius.
  const metaById = new Map(
    (Array.isArray(req.body?.tracks) ? req.body.tracks : [])
      .filter((t) => t && t.id)
      .map((t) => [String(t.id), t])
  )
  const tracks = await Promise.all(
    ids.map((id) => ensureTrack(id, metaById.get(String(id))))
  )
  const existing = new Set(pl.tracks.map((id) => String(id)))
  for (const track of tracks) {
    if (!existing.has(String(track._id))) {
      pl.tracks.push(track._id)
      existing.add(String(track._id))
    }
  }
  await pl.save()
  await pl.populate('tracks')
  res.json({ playlist: publicPlaylist(pl) })
})

export const removeTrack = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  const track = await ensureTrack(req.params.trackId)
  pl.tracks = pl.tracks.filter((id) => !id.equals(track._id))
  await pl.save()
  await pl.populate('tracks')
  res.json({ playlist: publicPlaylist(pl) })
})

export const reorderTracks = asyncHandler(async (req, res) => {
  const pl = await findOwnedPlaylist(req.params.id, req.user._id)
  const order = req.body?.trackIds
  if (!Array.isArray(order)) throw ApiError.badRequest('trackIds array required')

  const byId = new Map(pl.tracks.map((id) => [String(id), id]))
  const reordered = []
  for (const id of order) {
    const match = byId.get(String(id))
    if (match) {
      reordered.push(match)
      byId.delete(String(id))
    }
  }
  // Append any tracks not mentioned so nothing is lost.
  reordered.push(...byId.values())
  pl.tracks = reordered
  await pl.save()
  await pl.populate('tracks')
  res.json({ playlist: publicPlaylist(pl) })
})

export { publicPlaylist }
