const ERROR_STATUS_CODES = {
  VALIDATION_ERROR: 400,
  INVALID_JSON: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SELF_APPROVAL_FORBIDDEN: 409,
  PAYLOAD_TOO_LARGE: 413,
  PERSISTENCE_ERROR: 500,
  INTERNAL_ERROR: 500,
  SUPABASE_UNAVAILABLE: 503,
}

function sendSuccess(response, data, status = 200) {
  return response.status(status).json({ data })
}

function createApiError(code, message, options = {}) {
  const { status, details } = options
  const isKnownCode = Object.hasOwn(ERROR_STATUS_CODES, code)
  const resolvedCode = isKnownCode ? code : 'INTERNAL_ERROR'
  const hasExplicitStatus =
    Number.isInteger(status) && status >= 400 && status <= 599
  const error = new Error(message)

  error.code = resolvedCode
  error.statusCode = hasExplicitStatus
    ? status
    : (ERROR_STATUS_CODES[resolvedCode] ?? 500)
  error.publicMessage =
    isKnownCode && code !== 'INTERNAL_ERROR'
      ? message
      : 'Internal server error.'
  error.expose = true

  if (isKnownCode && code !== 'INTERNAL_ERROR' && details !== undefined) {
    error.details = details
  }

  return error
}

function sendError(response, status, code, message, details) {
  const error = { code, message }

  if (details !== undefined) {
    error.details = details
  }

  return response.status(status).json({ error })
}

function apiNotFoundHandler(_request, response) {
  return sendError(response, 404, 'NOT_FOUND', 'Route not found.')
}

function apiErrorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error)
  }

  if (error?.type === 'entity.parse.failed') {
    return sendError(
      response,
      400,
      'INVALID_JSON',
      'Request body contains invalid JSON.',
    )
  }

  if (error?.type === 'entity.too.large') {
    return sendError(
      response,
      413,
      'PAYLOAD_TOO_LARGE',
      'Request body is too large.',
    )
  }

  if (
    error?.expose === true &&
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    return sendError(
      response,
      error.statusCode,
      error.code ?? 'REQUEST_ERROR',
      error.publicMessage ?? 'The request could not be completed.',
      error.details,
    )
  }

  return sendError(response, 500, 'INTERNAL_ERROR', 'Internal server error.')
}

export { apiErrorHandler, apiNotFoundHandler, createApiError, sendSuccess }
