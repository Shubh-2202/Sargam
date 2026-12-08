import mongoose from 'mongoose'

const playlistSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Playlist name is required'],
      trim: true,
      maxlength: [80, 'Playlist name is too long'],
    },
    description: { type: String, default: '', maxlength: 300 },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    artwork: { type: String, default: '' },
    tracks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Track' }],
    privacy: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true }
)

playlistSchema.index({ owner: 1, updatedAt: -1 })

playlistSchema.virtual('trackCount').get(function trackCount() {
  return this.tracks?.length || 0
})

playlistSchema.set('toJSON', { virtuals: true })

export const Playlist = mongoose.model('Playlist', playlistSchema)
