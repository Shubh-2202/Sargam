import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  })
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret)
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    // A Vercel frontend calling a Render API is a cross-site request, and
    // browsers reject SameSite=Lax cookies there. SameSite=None requires
    // Secure, which is enabled in production. Single-origin deploys keep Lax.
    sameSite: env.crossSiteCookie ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  }
}
