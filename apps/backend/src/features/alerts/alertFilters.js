import { SEVERITY_LEVELS, createDomainError } from './alertSeverity.js'

/**
 * Peso provisório de severidade para ordenação visual/consulta.
 * Não altera a ordem operacional da fila FIFO.
 */
export const SEVERITY_WEIGHT = Object.freeze({
  [SEVERITY_LEVELS.CRITICAL]: 4,
  [SEVERITY_LEVELS.HIGH]: 3,
  [SEVERITY_LEVELS.MEDIUM]: 2,
  [SEVERITY_LEVELS.LOW]: 1,
})

const VALID_SORT_FIELDS = new Set([
  'severity',
  'status',
  'createdAt',
  'policyCode',
  'id',
])

const VALID_SORT_DIRECTIONS = new Set(['asc', 'desc'])

/**
 * Critérios padrão de ordenação multicritério:
 * 1) maior severidade, 2) mais antigo primeiro, 3) desempate determinístico por ID.
 */
export const DEFAULT_SORT_CRITERIA = Object.freeze([
  { field: 'severity', direction: 'desc' },
  { field: 'createdAt', direction: 'asc' },
  { field: 'id', direction: 'asc' },
])

/**
 * Normaliza filtro único ou múltiplo (string ou array de strings) para um `Set`.
 *
 * @param {unknown} value
 * @param {string} fieldName
 * @param {(text: string) => string} [transform]
 * @returns {Set<string> | null}
 */
function parseFilterSet(value, fieldName, transform = (text) => text) {
  if (value === undefined || value === null) {
    return null
  }

  const rawValues = Array.isArray(value) ? value : [value]
  if (rawValues.length === 0) {
    return null
  }

  const result = new Set()
  for (const item of rawValues) {
    if (typeof item !== 'string' || item.trim().length === 0) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `${fieldName} filter values must be non-empty strings`,
      )
    }
    result.add(transform(item.trim()))
  }

  return result
}

/**
 * Verifica se o alerta corresponde à busca textual em campos descritivos.
 *
 * @param {object} alert
 * @param {string} query
 * @returns {boolean}
 */
function matchesSearch(alert, query) {
  const candidates = [
    alert.id,
    alert.policyCode,
    alert.subjectId,
    alert.subjectName,
    alert.title,
    alert.description,
  ]

  return candidates.some(
    (field) => typeof field === 'string' && field.toLowerCase().includes(query),
  )
}

/**
 * Filtra uma lista de alertas sem mutar o array original nem a fila FIFO.
 *
 * Complexidade Big O: O(n * m) em tempo (n = alertas, m = campos verificados na busca)
 * e O(k) em espaço para o array filtrado (k <= n).
 *
 * @param {object[]} alerts
 * @param {{
 *   policyCode?: string | string[],
 *   severity?: string | string[],
 *   status?: string | string[],
 *   subjectId?: string,
 *   evidenceAvailable?: boolean,
 *   search?: string
 * }} [filters]
 * @returns {object[]}
 */
export function filterAlerts(alerts, filters = {}) {
  if (!Array.isArray(alerts)) {
    throw createDomainError('VALIDATION_ERROR', 'alerts must be an array')
  }

  if (
    filters !== undefined &&
    (!filters || typeof filters !== 'object' || Array.isArray(filters))
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'filters must be a plain object',
    )
  }

  const policySet = parseFilterSet(filters.policyCode, 'policyCode')
  const severitySet = parseFilterSet(filters.severity, 'severity', (text) =>
    text.toLowerCase(),
  )
  const statusSet = parseFilterSet(filters.status, 'status')
  const subjectIdSet = parseFilterSet(filters.subjectId, 'subjectId')

  if (
    filters.evidenceAvailable !== undefined &&
    typeof filters.evidenceAvailable !== 'boolean'
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'evidenceAvailable filter must be a boolean',
    )
  }

  let searchQuery = null
  if (filters.search !== undefined && filters.search !== null) {
    if (typeof filters.search !== 'string') {
      throw createDomainError(
        'VALIDATION_ERROR',
        'search filter must be a string',
      )
    }
    const trimmed = filters.search.trim().toLowerCase()
    if (trimmed.length > 0) {
      searchQuery = trimmed
    }
  }

  return alerts.filter((alert) => {
    if (policySet && !policySet.has(alert.policyCode)) {
      return false
    }
    if (
      severitySet &&
      !severitySet.has(String(alert.severity ?? '').toLowerCase())
    ) {
      return false
    }
    if (statusSet && !statusSet.has(alert.status)) {
      return false
    }
    if (subjectIdSet && !subjectIdSet.has(alert.subjectId)) {
      return false
    }
    if (
      filters.evidenceAvailable !== undefined &&
      Boolean(alert.evidenceAvailable) !== filters.evidenceAvailable
    ) {
      return false
    }
    if (searchQuery && !matchesSearch(alert, searchQuery)) {
      return false
    }
    return true
  })
}

/**
 * Compara dois alertas por um único critério de ordenação.
 *
 * @param {object} a
 * @param {object} b
 * @param {{ field: string, direction?: 'asc' | 'desc' }} criterion
 * @returns {number}
 */
function compareByCriterion(a, b, criterion) {
  const factor = criterion.direction === 'desc' ? -1 : 1

  if (criterion.field === 'severity') {
    const weightA = SEVERITY_WEIGHT[String(a.severity ?? '').toLowerCase()] ?? 0
    const weightB = SEVERITY_WEIGHT[String(b.severity ?? '').toLowerCase()] ?? 0
    return (weightA - weightB) * factor
  }

  if (criterion.field === 'createdAt') {
    const parsedA = Date.parse(a.createdAt ?? '')
    const parsedB = Date.parse(b.createdAt ?? '')
    const timeA = Number.isNaN(parsedA) ? 0 : parsedA
    const timeB = Number.isNaN(parsedB) ? 0 : parsedB
    return (timeA - timeB) * factor
  }

  const valueA = String(a[criterion.field] ?? '')
  const valueB = String(b[criterion.field] ?? '')
  return valueA.localeCompare(valueB) * factor
}

/**
 * Ordena alertas por múltiplos critérios sem mutar o array de entrada nem a FIFO.
 *
 * Complexidade Big O: O(n log n * c) em tempo (n = alertas, c = critérios)
 * e O(n) em espaço para a cópia ordenada.
 *
 * @param {object[]} alerts
 * @param {Array<{ field: string, direction?: 'asc' | 'desc' }>} [criteria]
 * @returns {object[]}
 */
export function sortAlerts(alerts, criteria = DEFAULT_SORT_CRITERIA) {
  if (!Array.isArray(alerts)) {
    throw createDomainError('VALIDATION_ERROR', 'alerts must be an array')
  }

  if (!Array.isArray(criteria) || criteria.length === 0) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'sort criteria must be a non-empty array',
    )
  }

  const normalizedCriteria = criteria.map((item) => {
    if (
      !item ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      !VALID_SORT_FIELDS.has(item.field)
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `Invalid sort field: ${item?.field}`,
      )
    }

    const direction = item.direction ?? 'asc'
    if (
      typeof direction !== 'string' ||
      !VALID_SORT_DIRECTIONS.has(direction)
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `Invalid sort direction: ${direction}`,
      )
    }

    return { field: item.field, direction }
  })

  return [...alerts].sort((a, b) => {
    for (const criterion of normalizedCriteria) {
      const diff = compareByCriterion(a, b, criterion)
      if (diff !== 0) {
        return diff
      }
    }
    return 0
  })
}

/**
 * Aplica filtros e ordenação multicritério em uma única chamada pura.
 * Leituras com filtro/ordenação não alteram a fila FIFO.
 *
 * Complexidade Big O: O(n * m + k log k * c) em tempo e O(k) em espaço,
 * onde k <= n é a quantidade de alertas após filtragem.
 *
 * @param {object[]} alerts
 * @param {{
 *   filters?: object,
 *   sort?: Array<{ field: string, direction?: 'asc' | 'desc' }>
 * }} [options]
 * @returns {object[]}
 */
export function queryAlerts(alerts, options = {}) {
  if (
    options !== undefined &&
    (!options || typeof options !== 'object' || Array.isArray(options))
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'query options must be a plain object',
    )
  }

  const { filters, sort } = options
  const filtered = filterAlerts(alerts, filters)
  return sortAlerts(filtered, sort)
}
