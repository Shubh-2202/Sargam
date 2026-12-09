import mongoose from 'mongoose'

/**
 * Persistent album-artwork cache.
 *
 * Positive results live for 30 days; misses for 2 hours. A TTL index lets
 * MongoDB clean expired entries automatically, and the normalized key keeps
 * song lookups stable across Render restarts and instances.
 */
const artworkCacheSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    url: { type: String, default: '' },
    source: { type: String, default: 'itunes' },
    status: { type: String, enum: ['hit', 'miss'], default: 'hit' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
)

artworkCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const ArtworkCache = mongoose.model('ArtworkCache', artworkCacheSchema)
