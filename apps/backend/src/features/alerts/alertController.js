import { createApiError, sendSuccess } from '../../shared/http/apiResponses.js'
import { filterAlerts, queryAlerts } from './alertFilters.js'

const SAFE_DOMAIN_ERROR_CODES = new Set([
  'VALIDATION_ERROR',
  'INVALID_JSON',
  'NOT_FOUND',
  'CONFLICT',
  'SELF_APPROVAL_FORBIDDEN',
])

const SERVER_ERROR_CODES = new Set([
  'PERSISTENCE_ERROR',
  'INTERNAL_ERROR',
  'SUPABASE_UNAVAILABLE',
])

/**
 * Converte erros de domínio para erros HTTP padronizados de `apiResponses.js`.
 * Sanitiza qualquer erro 5xx (ou códigos `PERSISTENCE_ERROR`, `INTERNAL_ERROR`,
 * `SUPABASE_UNAVAILABLE`) antes de checar `expose`, garantindo mensagem genérica
 * e ausência de `details` sensíveis; preserva mensagens apenas para erros 4xx esperados.
 *
 * @param {unknown} error
 * @returns {Error}
 */
function mapDomainError(error) {
  const code = typeof error?.code === 'string' ? error.code : null
  const statusCode = error?.statusCode ?? error?.status

  if (
    (Number.isInteger(statusCode) && statusCode >= 500) ||
    (code && SERVER_ERROR_CODES.has(code))
  ) {
    if (code === 'SUPABASE_UNAVAILABLE') {
      return createApiError(
        'SUPABASE_UNAVAILABLE',
        'Service temporarily unavailable.',
      )
    }

    if (code === 'PERSISTENCE_ERROR') {
      return createApiError(
        'PERSISTENCE_ERROR',
        'Unable to process persistence operation.',
      )
    }

    return createApiError('INTERNAL_ERROR', 'Internal server error.')
  }

  if (error?.expose === true && Number.isInteger(error.statusCode)) {
    return error
  }

  if (code && SAFE_DOMAIN_ERROR_CODES.has(code)) {
    return createApiError(code, error.message)
  }

  return createApiError('INTERNAL_ERROR', 'Internal server error.')
}

/**
 * Interpreta o parâmetro booleano opcional `evidenceAvailable` da query string.
 *
 * @param {unknown} rawValue
 * @returns {boolean | undefined}
 */
function parseBooleanQuery(rawValue) {
  if (rawValue === undefined) {
    return undefined
  }
  if (rawValue === 'true') {
    return true
  }
  if (rawValue === 'false') {
    return false
  }

  throw createApiError(
    'VALIDATION_ERROR',
    'evidenceAvailable query parameter must be "true" or "false".',
  )
}

/**
 * Interpreta o parâmetro `sort` no formato `campo:direcao,campo2:direcao`.
 *
 * @param {unknown} rawSort
 * @returns {Array<{ field: string, direction: string }> | undefined}
 */
function parseSortQuery(rawSort) {
  if (rawSort === undefined || rawSort === '') {
    return undefined
  }

  if (typeof rawSort !== 'string') {
    throw createApiError(
      'VALIDATION_ERROR',
      'sort query parameter must be a comma-separated string.',
    )
  }

  return rawSort
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const parts = entry.split(':').map((part) => part.trim())
      if (parts.length > 2 || !parts[0]) {
        throw createApiError(
          'VALIDATION_ERROR',
          `Invalid sort criterion: ${entry}`,
        )
      }
      const [field, direction = 'asc'] = parts
      return { field, direction }
    })
}

/**
 * Extrai filtros e ordenação visual da query HTTP sem alterar a fila FIFO.
 *
 * Sintaxe aceita na query string:
 * - Filtros múltiplos (repetição de parâmetro): `?policyCode=R01&policyCode=R02`,
 *   `?severity=critical&severity=high`, `?status=Open&status=Under%20review`
 * - Ordenação multicritério: `?sort=campo:asc|desc,campo2:asc|desc`
 *   (ex.: `?sort=severity:desc,createdAt:asc`)
 *
 * @param {Record<string, unknown>} query
 * @returns {{ filters?: object, sort?: Array<{ field: string, direction: string }> }}
 */
function parseListQuery(query = {}) {
  const filters = {}

  if (query.policyCode !== undefined) {
    filters.policyCode = query.policyCode
  }
  if (query.severity !== undefined) {
    filters.severity = query.severity
  }
  if (query.status !== undefined) {
    filters.status = query.status
  }
  if (query.subjectId !== undefined) {
    filters.subjectId = query.subjectId
  }
  if (query.search !== undefined) {
    filters.search = query.search
  }

  const evidenceAvailable = parseBooleanQuery(query.evidenceAvailable)
  if (evidenceAvailable !== undefined) {
    filters.evidenceAvailable = evidenceAvailable
  }

  const sort = parseSortQuery(query.sort)
  return {
    filters: Object.keys(filters).length > 0 ? filters : undefined,
    sort,
  }
}

/**
 * Cria o controller HTTP da feature `alerts`.
 * Não contém regras de negócio; traduz HTTP <-> serviço de alertas e aplica
 * filtragem/ordenação visual via `alertFilters.js` sem alterar a fila FIFO.
 *
 * @param {{
 *   alertsService: {
 *     listAlerts: (params?: { filters?: object, sort?: Array<object> }) => Promise<object[]>,
 *     peekNextAlert: () => Promise<object | null>,
 *     getReviewQueueSnapshot: () => Promise<{ count: number, head: object | null }>,
 *     getAlert: (params: { alertId: string }) => Promise<object>,
 *     reviewAlert: (params: {
 *       alertId: string,
 *       actorId: string,
 *       decision?: string,
 *       justification?: string
 *     }) => Promise<object>
 *   }
 * }} dependencies
 */
export function createAlertController({ alertsService }) {
  if (!alertsService) {
    throw new Error('alertsService dependency is required')
  }

  async function listAlerts(request, response, next) {
    try {
      const { filters, sort } = parseListQuery(request.query)
      const alerts = await alertsService.listAlerts()
      const result = sort
        ? queryAlerts(alerts, { filters, sort })
        : filterAlerts(alerts, filters)
      return sendSuccess(response, result)
    } catch (error) {
      return next(mapDomainError(error))
    }
  }

  async function getNextAlert(_request, response, next) {
    try {
      const nextAlert = await alertsService.peekNextAlert()
      if (!nextAlert) {
        return next(
          createApiError('NOT_FOUND', 'No pending alerts in the FIFO queue.', {
            details: { reason: 'ALERT_QUEUE_EMPTY' },
          }),
        )
      }
      return sendSuccess(response, nextAlert)
    } catch (error) {
      return next(mapDomainError(error))
    }
  }

  async function getReviewQueueSnapshot(_request, response, next) {
    try {
      response.set('Cache-Control', 'no-store')
      return sendSuccess(response, await alertsService.getReviewQueueSnapshot())
    } catch (error) {
      return next(mapDomainError(error))
    }
  }

  async function getAlertById(request, response, next) {
    try {
      const alert = await alertsService.getAlert({
        alertId: request.params.alertId,
      })
      return sendSuccess(response, alert)
    } catch (error) {
      return next(mapDomainError(error))
    }
  }

  async function reviewAlert(request, response, next) {
    try {
      if (
        !request.body ||
        typeof request.body !== 'object' ||
        Array.isArray(request.body)
      ) {
        throw createApiError(
          'VALIDATION_ERROR',
          'Request body must be a JSON object.',
        )
      }

      const { actorId, decision, justification } = request.body
      const result = await alertsService.reviewAlert({
        alertId: request.params.alertId,
        actorId,
        decision,
        justification,
      })

      return sendSuccess(response, result)
    } catch (error) {
      return next(mapDomainError(error))
    }
  }

  return {
    listAlerts,
    getNextAlert,
    getReviewQueueSnapshot,
    getAlertById,
    reviewAlert,
  }
}
