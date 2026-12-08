import crypto from 'crypto'
import { z } from 'zod'
import { User } from '../models/User.js'
import { Library } from '../models/Library.js'
import { signToken, cookieOptions } from '../utils/token.js'
import { ApiError } from '../utils/ApiError.js'
import { env } from '../config/env.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(30),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6).max(72),
  displayName: z.string().trim().max(50).optional(),
})

export const loginSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1),
})

export const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
})

export const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6).max(72),
})

function setAuthCookie(res, user) {
  res.cookie(env.cookieName, signToken(user._id), cookieOptions())
}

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

export const register = asyncHandler(async (req, res) => {
  const { username, email, password, displayName } = req.body

  const existing = await User.findOne({ $or: [{ email }, { username }] })
  if (existing) {
    throw ApiError.conflict(
      existing.email === email
        ? 'An account with that email already exists'
        : 'That username is taken'
    )
  }

  const user = await User.create({
    username,
    email,
    password,
    displayName: displayName || username,
  })
  await Library.create({ user: user._id })

  setAuthCookie(res, user)
  res.status(201).json({ user: publicUser(user) })
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Resolve a user from an "email or username" identifier.
 *
 * Registration trims but preserves the case of a username, so a user may see
 * "Shubh" in the UI while the stored username is "shubh". We therefore match
 * the username exactly first, then case-insensitively as a second pass.
 *
 * Safety: usernames are unique case-SENSITIVELY in the database, so two
 * accounts may differ only by case ("Shubh" vs "shubh"). The case-insensitive
 * pass refuses to pick one when more than one distinct user matches, so it can
 * never authenticate the wrong account.
 */
async function findUserByIdentifier(rawIdentifier) {
  const identifier = String(rawIdentifier || '').trim()
  if (!identifier) return null

  // Email path — the model stores emails lowercased.
  if (EMAIL_RE.test(identifier)) {
    const byEmail = await User.findOne({ email: identifier.toLowerCase() }).select('+password')
    if (byEmail) return byEmail
    // Fall through: a username may legitimately contain "@".
  }

  // Exact username (matches case-preserving registration rules).
  const exact = await User.findOne({ username: identifier }).select('+password')
  if (exact) return exact

  // Case-insensitive exact username. Anchored + escaped, so this is an exact
  // match, never a substring/regex-injection match.
  const matches = await User.find({
    username: { $regex: `^${escapeRegex(identifier)}$`, $options: 'i' },
  })
    .limit(2)
    .select('+password')

  return matches.length === 1 ? matches[0] : null
}

export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body
  const user = await findUserByIdentifier(identifier)

  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email/username or password')
  }

  await Library.findOneAndUpdate(
    { user: user._id },
    { $setOnInsert: { user: user._id } },
    { upsert: true, new: true }
  )

  setAuthCookie(res, user)
  res.json({ user: publicUser(user) })
})

export const me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) })
})

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(env.cookieName, { ...cookieOptions(), maxAge: undefined })
  res.json({ ok: true })
})

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body
  const user = await User.findOne({ email })

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex')
    user.resetToken = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex')
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000)
    await user.save({ validateBeforeSave: false })

    const link = `${env.clientOrigin}/reset-password?token=${rawToken}`
    // No SMTP in dev — surface the reset link in the console.
    console.log(`\n🔑 Password reset for ${email}:\n   ${link}\n`)
  }

  res.json({
    ok: true,
    message: 'If that email exists, a reset link has been generated.',
  })
})

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body
  const hashed = crypto.createHash('sha256').update(token).digest('hex')

  const user = await User.findOne({
    resetToken: hashed,
    resetExpires: { $gt: new Date() },
  }).select('+password +resetToken +resetExpires')

  if (!user) throw ApiError.badRequest('This reset link is invalid or expired')

  user.password = password
  user.resetToken = undefined
  user.resetExpires = undefined
  await user.save()

  setAuthCookie(res, user)
  res.json({ user: publicUser(user) })
})
