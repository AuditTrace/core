import process from 'node:process'

function normalizeOrigin(origin) {
  return typeof origin === 'string' ? origin.trim().replace(/\/+$/, '') : ''
}

function parseAllowedOrigins(origins = process.env.CORS_ALLOWED_ORIGINS) {
  if (Array.isArray(origins)) {
    return new Set(origins.map(normalizeOrigin).filter(Boolean))
  }

  if (typeof origins !== 'string') {
    return new Set()
  }

  return new Set(origins.split(',').map(normalizeOrigin).filter(Boolean))
}

function createCorsMiddleware(allowedOrigins) {
  const origins = parseAllowedOrigins(allowedOrigins)

  return function corsMiddleware(request, response, next) {
    if (origins.size === 0) {
      next()
      return
    }

    response.vary('Origin')

    const requestOrigin = normalizeOrigin(request.get('origin'))
    if (!requestOrigin) {
      next()
      return
    }

    if (origins.has(requestOrigin)) {
      response.setHeader('Access-Control-Allow-Origin', requestOrigin)
      response.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      )
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
      response.setHeader(
        'Access-Control-Expose-Headers',
        'X-AuditTrace-Persistence',
      )
    }

    if (request.method === 'OPTIONS') {
      response.sendStatus(204)
      return
    }

    next()
  }
}

export { createCorsMiddleware, parseAllowedOrigins }
