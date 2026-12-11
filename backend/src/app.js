import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { env } from './config/env.js'
import { apiLimiter } from './middleware/rateLimiter.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'
import authRoutes from './routes/auth.js'
import musicRoutes from './routes/music.js'
import playlistRoutes from './routes/playlists.js'
import libraryRoutes from './routes/library.js'
import userRoutes from './routes/users.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// When the SPA is built alongside the API (single-origin deploy), serve it.
// The desktop build overrides this with STATIC_DIR pointing at the bundled dist.
const clientDist = process.env.STATIC_DIR
  ? path.resolve(process.env.STATIC_DIR)
  : path.resolve(__dirname, '../../frontend/dist')

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }))
  app.use(
    cors({
      // Allow every configured origin (local dev + deployed frontend).
      origin(origin, callback) {
        // Same-origin / server-to-server requests send no Origin header.
        if (!origin) return callback(null, true)
        if (env.clientOrigins.includes(origin)) return callback(null, true)
        // A blocked origin is a client error, not a server fault — returning a
        // bare Error here would surface as a 500 and log a stack trace.
        const err = new Error(`Origin not allowed by CORS: ${origin}`)
        err.status = 403
        return callback(err)
      },
      credentials: true,
    })
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true }))
  app.use(cookieParser())
  if (!env.isProd) app.use(morgan('dev'))

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      environment: env.nodeEnv,
      // Render injects the deployed commit; lets us confirm a redeploy shipped.
      commit: String(process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || 'dev').slice(0, 7),
    })
  })

  app.use('/api', apiLimiter)
  app.use('/api/auth', authRoutes)
  app.use('/api/music', musicRoutes)
  app.use('/api/playlists', playlistRoutes)
  app.use('/api/library', libraryRoutes)
  app.use('/api/users', userRoutes)

  // Serve the built SPA in production (single-origin deploy).
  app.use(express.static(clientDist))
  app.get(/^\/(?!api).*/, (_req, res, next) => {
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
      if (err) next()
    })
  })

  app.use('/api', notFound)
  app.use(errorHandler)

  return app
}
