import { env } from '../config/env.js'
import { User } from '../models/User.js'
import { verifyToken } from '../utils/token.js'
import { ApiError } from '../utils/ApiError.js'

async function resolveUser(req) {
  let token = req.cookies?.[env.cookieName]
  const header = req.headers.authorization
  if (!token && header && header.startsWith('Bearer ')) {
    token = header.slice(7)
  }
  if (!token) return null
  try {
    const payload = verifyToken(token)
    return await User.findById(payload.sub)
  } catch {
    return null
  }
}

export async function requireAuth(req, _res, next) {
  try {
    const user = await resolveUser(req)
    if (!user) throw ApiError.unauthorized('Please sign in to continue')
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUser(req)
  } catch {
    req.user = null
  }
  next()
}
