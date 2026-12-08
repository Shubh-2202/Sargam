import { Track } from '../models/Track.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * Upsert a normalized Audius track (see services/audius.js normalizeTrack)
 * into the local Track collection and return the persisted document.
 */
export async function upsertTrack(track) {
  if (!track || !track.id) throw ApiError.badRequest('A valid track is required')
  return Track.findOneAndUpdate(
    { provider: track.provider || 'audius', providerId: track.id },
    {
      $set: {
        provider: track.provider || 'audius',
        providerId: track.id,
        title: track.title || 'Untitled',
        artist: track.artist || 'Unknown artist',
        artistId: track.artistId || '',
        album: track.album || '',
        genre: track.genre || '',
        artwork: track.artwork || '',
        mirrors: track.mirrors || [],
        duration: track.duration || 0,
        permalink: track.permalink || '',
        playCount: track.playCount || 0,
        favoriteCount: track.favoriteCount || 0,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
}

/** Resolve a local Track document from either a provider id or a Mongo id. */
export async function resolveTrack(id) {
  if (!id) return null
  if (id.match(/^[a-f0-9]{24}$/i)) {
    const byMongoId = await Track.findById(id)
    if (byMongoId) return byMongoId
  }
  return Track.findOne({ providerId: id })
}
