import { createApiError, sendSuccess } from '../../shared/http/apiResponses.js'

const PUBLIC_ERROR_CODES = new Set([
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'CONFLICT',
  'PERSISTENCE_ERROR',
])

function toApiError(error) {
  if (error?.code === 'SUPABASE_UNAVAILABLE') {
    return createApiError(
      'SUPABASE_UNAVAILABLE',
      'The persistence service is not configured.',
    )
  }

  if (PUBLIC_ERROR_CODES.has(error?.code)) {
    return createApiError(error.code, error.message)
  }

  return createApiError('INTERNAL_ERROR', 'Internal server error.')
}

function readQueryText(query, key) {
  const value = query[key]
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw createApiError(
      'VALIDATION_ERROR',
      `${key} must be provided once as a non-empty string.`,
    )
  }
  return value.trim()
}

function parseAuditQuery(query) {
  const allowedKeys = new Set(['purchaseId', 'supplierId', 'order'])
  for (const key of Object.keys(query)) {
    if (!allowedKeys.has(key)) {
      throw createApiError(
        'VALIDATION_ERROR',
        `Unsupported audit filter: ${key}.`,
      )
    }
  }

  return {
    purchaseId: readQueryText(query, 'purchaseId'),
    supplierId: readQueryText(query, 'supplierId'),
    order: readQueryText(query, 'order'),
  }
}

/**
 * Cria o controller HTTP da feature `audit`.
 *
 * @param {{ auditService: { listAuditEvents: (filters: object) => Promise<object[]> } }} dependencies
 */
export function createAuditController({ auditService }) {
  if (typeof auditService?.listAuditEvents !== 'function') {
    throw new TypeError('auditService.listAuditEvents is required')
  }

  async function listAuditEvents(request, response, next) {
    try {
      const filters = parseAuditQuery(request.query)
      const events = await auditService.listAuditEvents(filters)
      return sendSuccess(response, events)
    } catch (error) {
      return next(toApiError(error))
    }
  }

  return { listAuditEvents }
}

export { toApiError }
