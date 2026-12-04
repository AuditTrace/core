import { apiClient } from '@/shared/api/apiClient'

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
  })
}

/**
 * Consulta o próximo alerta pendente na cabeça da fila FIFO sem removê-lo.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export function fetchNextAlert({ signal } = {}) {
  return apiClient.get('/alerts/next', { signal })
}

/**
 * Consulta os detalhes de um alerta específico pelo ID.
 *
 * @param {string} alertId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export function fetchAlertById(alertId, { signal } = {}) {
  return apiClient.get(`/alerts/${encodeURIComponent(alertId)}`, { signal })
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
  return apiClient.post(
    `/alerts/${encodeURIComponent(alertId)}/reviews`,
    { actorId, decision, justification },
    { signal },
  )
}
