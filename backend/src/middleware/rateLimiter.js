import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProd ? 60 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Please try again later.' } },
})

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isProd ? 120 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many requests. Slow down a little.' } },
})
