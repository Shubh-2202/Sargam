import { ApiError } from '../utils/ApiError.js'

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`))
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || err.statusCode || 500
  let message = err.message || 'Something went wrong'
  let details = err.details

  if (err.name === 'ZodError') {
    status = 400
    message = 'Validation failed'
    details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }))
  } else if (err.name === 'MongoServerError' && err.code === 11000) {
    status = 409
    const field = Object.keys(err.keyPattern || {})[0] || 'value'
    message = `That ${field} is already in use`
  } else if (err.name === 'CastError') {
    status = 400
    message = 'Invalid identifier'
  } else if (err.name === 'ValidationError') {
    status = 400
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ')
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Malformed JSON request body'
  }

  if (status >= 500) {
    console.error('✖', err)
  }

  res.status(status).json({
    error: {
      message,
      ...(details ? { details } : {}),
    },
  })
}
