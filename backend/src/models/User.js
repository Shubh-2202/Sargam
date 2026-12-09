import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

const settingsSchema = new mongoose.Schema(
  {
    streamingQuality: {
      type: String,
      enum: ['automatic', 'high', 'very-high', 'lossless'],
      default: 'very-high',
    },
    crossfade: { type: Number, default: 6, min: 0, max: 12 },
    autoplay: { type: Boolean, default: true },
    normalizeVolume: { type: Boolean, default: true },
    monoAudio: { type: Boolean, default: false },
    privateSession: { type: Boolean, default: false },
    shareActivity: { type: Boolean, default: true },
    releaseAlerts: { type: Boolean, default: true },
    emailNotifications: { type: Boolean, default: false },
    equalizer: {
      enabled: { type: Boolean, default: false },
      preset: { type: String, default: 'flat' },
      gains: { type: [Number], default: () => [0, 0, 0, 0, 0, 0] },
    },
  },
  { _id: false }
)

const membershipSchema = new mongoose.Schema(
  {
    tier: {
      type: String,
      enum: ['free', 'premium'],
      default: 'free',
    },
    source: {
      type: String,
      enum: ['none', 'college', 'paid'],
      default: 'none',
    },
    collegeId: { type: String, default: '' },
    premiumSince: { type: Date },
    // When null/absent, premium never expires (e.g. college grants).
    premiumExpires: { type: Date },
  },
  { _id: false }
)

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username must be at most 30 characters'],
      unique: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    displayName: { type: String, trim: true, maxlength: 50 },
    profileImage: { type: String, default: '' },
    country: { type: String, default: 'India' },
    settings: { type: settingsSchema, default: () => ({}) },
    membership: { type: membershipSchema, default: () => ({}) },
    resetToken: { type: String, select: false },
    resetExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.password
        delete ret.resetToken
        delete ret.resetExpires
        delete ret.__v
        return ret
      },
    },
  }
)

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next()
  this.password = await bcrypt.hash(this.password, 12)
  next()
})

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password)
}

userSchema.virtual('initial').get(function initial() {
  const source = this.displayName || this.username || this.email || 'S'
  return source.trim().charAt(0).toUpperCase()
})

userSchema.virtual('isPremium').get(function isPremium() {
  const m = this.membership
  if (!m || m.tier !== 'premium') return false
  if (m.premiumExpires && m.premiumExpires.getTime() < Date.now()) return false
  return true
})

export const User = mongoose.model('User', userSchema)
