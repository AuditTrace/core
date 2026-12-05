import {
  API_READ_TIMEOUT_MS,
  ApiError,
  apiClient,
} from '@/shared/api/apiClient'
import { isValidAlertListPayload } from '../utils/alertPresentation.js'

/**
 * Valida que `alertId` é uma string não vazia antes de montar a URL da API.
 *
 * @param {unknown} alertId
 * @returns {string}
 */
function normalizeAlertId(alertId) {
  if (typeof alertId !== 'string' || alertId.trim().length === 0) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'alertId is required.',
    })
  }
  return alertId.trim()
}

/**
 * Converte critérios de ordenação da interface para o formato esperado
 * pela query string `sort` da API (`campo:direcao,...`).
 *
 * @param {Array<{ field: string, direction?: 'asc' | 'desc' }>} [sort]
 * @returns {string | undefined}
 */
function serializeSort(sort) {
  if (!Array.isArray(sort) || sort.length === 0) {
    return undefined
  }

  return sort
    .map((item) => `${item.field}:${item.direction ?? 'asc'}`)
    .join(',')
}

/**
 * Lista alertas via API Express aplicando filtros e ordenação visual
 * (não altera a ordem operacional da fila FIFO no backend).
 *
 * Filtros múltiplos (`policyCode`, `severity`, `status`) aceitam string única
 * ou array de strings (serializado como parâmetros repetidos na query string).
 * Ordenação (`sort`) aceita array de `{ field, direction }`, serializado como
 * `campo:asc|desc,campo2:asc|desc` (ex.: `severity:desc,createdAt:asc`).
 *
 * @param {{
 *   filters?: {
 *     policyCode?: string | string[],
 *     severity?: string | string[],
 *     status?: string | string[],
 *     subjectId?: string,
 *     evidenceAvailable?: boolean,
 *     search?: string
 *   },
 *   sort?: Array<{ field: string, direction?: 'asc' | 'desc' }>,
 *   signal?: AbortSignal
 * }} [options]
 * @returns {Promise<object[]>}
 */
export function fetchAlerts({ filters = {}, sort, signal } = {}) {
  return apiClient.get('/alerts', {
    query: {
      ...filters,
      sort: serializeSort(sort),
    },
    signal,
    timeoutMs: API_READ_TIMEOUT_MS,
  })
}

export async function fetchOpenAlerts({ signal } = {}) {
  const alerts = await fetchAlerts({ filters: { status: 'Open' }, signal })
  if (!isValidAlertListPayload(alerts)) {
    throw new ApiError({
      code: 'UNEXPECTED_RESPONSE',
      message: 'Invalid alerts list.',
    })
  }
  return alerts
}

/**
 * Consulta o próximo alerta pendente na cabeça da fila FIFO sem removê-lo.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export function fetchNextAlert({ signal } = {}) {
  return apiClient.get('/alerts/next', {
    signal,
    timeoutMs: API_READ_TIMEOUT_MS,
  })
}

/**
 * Consulta os detalhes de um alerta específico pelo ID.
 *
 * @param {string} alertId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export function fetchAlertById(alertId, { signal } = {}) {
  const normalizedId = normalizeAlertId(alertId)
  return apiClient.get(`/alerts/${encodeURIComponent(normalizedId)}`, {
    signal,
  })
}

/**
 * Registra a revisão de um alerta enviando ator simulado, decisão e justificativa.
 *
 * @param {string} alertId
 * @param {{
 *   actorId: string,
 *   decision?: string,
 *   justification: string
 * }} payload
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ alert: object, auditEvent: object | null }>}
 */
export function submitAlertReview(
  alertId,
  { actorId, decision, justification },
  { signal } = {},
) {
  const normalizedId = normalizeAlertId(alertId)
  return apiClient.post(
    `/alerts/${encodeURIComponent(normalizedId)}/reviews`,
    { actorId, decision, justification },
    { signal },
  )
}
