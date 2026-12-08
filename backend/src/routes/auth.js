import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import { authLimiter } from '../middleware/rateLimiter.js'
import {
  register,
  login,
  me,
  logout,
  forgotPassword,
  resetPassword,
  registerSchema,
  loginSchema,
  forgotSchema,
  resetSchema,
} from '../controllers/authController.js'

const router = Router()

router.post('/register', authLimiter, validateBody(registerSchema), register)
router.post('/login', authLimiter, validateBody(loginSchema), login)
router.get('/me', requireAuth, me)
router.post('/logout', logout)
router.post('/forgot', authLimiter, validateBody(forgotSchema), forgotPassword)
router.post('/reset', authLimiter, validateBody(resetSchema), resetPassword)

export default router
