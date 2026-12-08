import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import {
  updateProfile,
  updateSettings,
  updateProfileSchema,
  updateSettingsSchema,
} from '../controllers/userController.js'

const router = Router()

router.use(requireAuth)

router.patch('/me', validateBody(updateProfileSchema), updateProfile)
router.patch(
  '/me/settings',
  validateBody(updateSettingsSchema),
  updateSettings
)

export default router
