import { z } from 'zod'
import { User } from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const updateProfileSchema = z.object({
  displayName: z.string().trim().max(50).optional(),
  username: z.string().trim().min(3).max(30).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  country: z.string().trim().max(60).optional(),
  profileImage: z.string().max(2_000_000).optional(),
})

export const updateSettingsSchema = z.object({
  streamingQuality: z
    .enum(['automatic', 'high', 'very-high', 'lossless'])
    .optional(),
  crossfade: z.number().min(0).max(12).optional(),
  autoplay: z.boolean().optional(),
  normalizeVolume: z.boolean().optional(),
  monoAudio: z.boolean().optional(),
  privateSession: z.boolean().optional(),
  shareActivity: z.boolean().optional(),
  releaseAlerts: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  equalizer: z
    .object({
      enabled: z.boolean(),
      preset: z.string().max(30),
      gains: z.array(z.number().min(-12).max(12)).length(6),
    })
    .optional(),
})

function publicUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    displayName: user.displayName || '',
    name: user.displayName || user.username,
    profileImage: user.profileImage || '',
    country: user.country || '',
    initial: (user.displayName || user.username || user.email || 'S')
      .trim()
      .charAt(0)
      .toUpperCase(),
    settings: user.settings,
    membership: {
      tier: user.membership?.tier || 'free',
      source: user.membership?.source || 'none',
      collegeId: user.membership?.collegeId || '',
      premiumSince: user.membership?.premiumSince || null,
      premiumExpires: user.membership?.premiumExpires || null,
    },
    isPremium: user.isPremium,
    createdAt: user.createdAt,
  }
}

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = req.body

  if (updates.email || updates.username) {
    const conflict = await User.findOne({
      _id: { $ne: req.user._id },
      $or: [
        ...(updates.email ? [{ email: updates.email }] : []),
        ...(updates.username ? [{ username: updates.username }] : []),
      ],
    })
    if (conflict) throw ApiError.conflict('That email or username is taken')
  }

  Object.assign(req.user, updates)
  await req.user.save()
  res.json({ user: publicUser(req.user) })
})

export const updateSettings = asyncHandler(async (req, res) => {
  req.user.settings = { ...req.user.settings.toObject(), ...req.body }
  await req.user.save()
  res.json({ user: publicUser(req.user) })
})
