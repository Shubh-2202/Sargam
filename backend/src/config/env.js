import dotenv from 'dotenv'

/**
 * Environment loading strategy:
 *
 * - On a hosting platform (Render/Heroku/etc.) the platform injects real env
 *   vars. A committed `.env` must NEVER override them, so we skip .env entirely.
 * - Locally, the `.env` file is the source of truth and wins over ambient
 *   machine-wide vars (e.g. a stray global NODE_ENV=production), which would
 *   otherwise silently enable production cookie behaviour on localhost.
 */
const onPlatform = Boolean(
  process.env.RENDER ||
    process.env.RENDER_SERVICE_ID ||
    process.env.DYNO ||
    // Desktop build injects its own env; never let a stray .env override it.
    process.env.SARGAM_DESKTOP
)
if (!onPlatform) {
  dotenv.config({ override: true })
}

/**
 * CLIENT_ORIGIN may hold one origin or a comma-separated list, so the same
 * backend can serve local dev and a deployed Vercel frontend:
 *   CLIENT_ORIGIN=http://localhost:5173,https://sargam.vercel.app
 */
function parseOrigins(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

const nodeEnv = process.env.NODE_ENV || 'development'
const isProd = nodeEnv === 'production'
const clientOrigins = parseOrigins(
  process.env.CLIENT_ORIGIN || 'http://localhost:5173'
)

export const env = {
  port: Number(process.env.PORT) || 5000,
  // Render requires binding to all interfaces.
  host: process.env.HOST || '0.0.0.0',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sargam',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  clientOrigin: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  nodeEnv,
  isProd,
  allowMemoryFallback:
    (process.env.ALLOW_MEMORY_FALLBACK || 'true') === 'true',
  cookieName: 'sargam_token',
  jwtExpiresIn: '7d',
  /**
   * Cross-site cookies (Vercel → Render) require SameSite=None; Secure.
   * Single-origin deploys keep Lax, which is safer.
   */
  crossSiteCookie:
    (process.env.CROSS_SITE_COOKIE || (isProd ? 'true' : 'false')) === 'true',
}

if (env.isProd && env.jwtSecret.startsWith('dev-secret')) {
  throw new Error('JWT_SECRET must be set to a secure value in production')
}
