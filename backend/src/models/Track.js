import mongoose from 'mongoose'

/**
 * Cached copy of a provider track (currently Audius) so the library and
 * playlists keep working even if we lose the upstream metadata call.
 */
const trackSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'audius', index: true },
    providerId: { type: String, required: true },
    title: { type: String, required: true },
    artist: { type: String, required: true },
    artistId: { type: String, default: '' },
    album: { type: String, default: '' },
    genre: { type: String, default: '' },
    artwork: { type: String, default: '' },
    mirrors: { type: [String], default: [] },
    duration: { type: Number, default: 0 }, // seconds
    permalink: { type: String, default: '' },
    playCount: { type: Number, default: 0 },
    favoriteCount: { type: Number, default: 0 },
  },
  { timestamps: true }
)

trackSchema.index({ provider: 1, providerId: 1 }, { unique: true })

trackSchema.methods.toPublic = function toPublic() {
  return {
    id: this.providerId,
    provider: this.provider,
    title: this.title,
    artist: this.artist,
    artistId: this.artistId,
    album: this.album,
    genre: this.genre,
    artwork: this.artwork,
    mirrors: this.mirrors,
    duration: this.duration,
    permalink: this.permalink,
    playCount: this.playCount,
    favoriteCount: this.favoriteCount,
  }
}

export const Track = mongoose.model('Track', trackSchema)
