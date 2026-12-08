import mongoose from 'mongoose'

const recentSchema = new mongoose.Schema(
  {
    track: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    playedAt: { type: Date, default: Date.now },
  },
  { _id: false }
)

const librarySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    likedTracks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Track' }],
    savedAlbums: [
      {
        providerId: String,
        title: String,
        artist: String,
        artwork: String,
        mirrors: [String],
      },
    ],
    followedArtists: [
      {
        providerId: String,
        name: String,
        artwork: String,
        mirrors: [String],
        followers: Number,
      },
    ],
    recentlyPlayed: { type: [recentSchema], default: [] },
  },
  { timestamps: true }
)

export const Library = mongoose.model('Library', librarySchema)
