import { ApiError } from '../utils/ApiError.js'

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.') || '(root)',
      message: issue.message,
    }))
    return next(ApiError.badRequest('Please check the highlighted fields.', details))
  }
  req.body = result.data
  next()
}
