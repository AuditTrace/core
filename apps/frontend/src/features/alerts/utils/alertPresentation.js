export const SEVERITY_LABELS = Object.freeze({
  critical: 'Crítico',
  high: 'Alto',
  medium: 'Médio',
  low: 'Baixo',
})

export const SEVERITY_TONES = Object.freeze({
  critical: 'critical',
  high: 'high',
  medium: 'moderate',
  low: 'low',
})

export const STATUS_LABELS = Object.freeze({
  Open: 'Pendente',
  'Under review': 'Em revisão',
  Reviewed: 'Revisado',
})

const statusTones = {
  Open: 'warning',
  'Under review': 'info',
  Reviewed: 'success',
}

export const DECISION_LABELS = Object.freeze({
  acknowledged: 'Reconhecer',
  approved: 'Aprovar',
  rejected: 'Rejeitar',
  escalated: 'Escalar',
})

export const EVIDENCE_FILTER_OPTIONS = [
  { value: 'all', label: 'Todas as evidências' },
  { value: 'with_evidence', label: 'Com evidência' },
  { value: 'without_evidence', label: 'Sem evidência' },
]

export const SORT_OPTIONS = [
  { value: 'fifo', label: 'Ordem padrão' },
  { value: 'severity_desc', label: 'Severidade (maior primeiro)' },
  { value: 'created_asc', label: 'Mais antigos primeiro' },
  { value: 'created_desc', label: 'Mais recentes primeiro' },
]

export const SEVERITY_WEIGHT = Object.freeze({
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
})

function safeLookup(map, key, fallback) {
  if (typeof key !== 'string' || !Object.hasOwn(map, key)) {
    return fallback
  }
  return map[key]
}

export function getSeverityLabel(severity) {
  return safeLookup(SEVERITY_LABELS, severity, severity || '—')
}

export function getSeverityTone(severity) {
  return safeLookup(SEVERITY_TONES, severity, 'outline')
}

export function getSeverityWeight(severity) {
  return safeLookup(SEVERITY_WEIGHT, severity, 0)
}

export function getStatusLabel(status) {
  return safeLookup(STATUS_LABELS, status, status || '—')
}

export function getStatusTone(status) {
  return safeLookup(statusTones, status, 'neutral')
}

export function getDecisionLabel(decision) {
  return safeLookup(DECISION_LABELS, decision, decision || '—')
}

export function getReviewQueueErrorMessage(error) {
  if (error?.code === 'REQUEST_TIMEOUT') {
    return 'A API não respondeu a tempo ao consultar a fila de revisão.'
  }
  if (
    error?.code === 'NETWORK_ERROR' ||
    error?.code === 'RESPONSE_READ_ERROR'
  ) {
    return 'Falha de comunicação com a API ao consultar a fila de revisão.'
  }
  if (error?.status === 404) {
    return 'A rota da fila de revisão não está disponível nesta API.'
  }
  if (error?.status === 503) {
    return 'O serviço da fila de revisão está temporariamente indisponível.'
  }
  return 'Não foi possível consultar a fila de revisão.'
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function isOptionalString(value) {
  return value === undefined || value === null || typeof value === 'string'
}

function isOptionalBoolean(value) {
  return value === undefined || value === null || typeof value === 'boolean'
}

const OPTIONAL_STRING_FIELDS = [
  'description',
  'subjectName',
  'subjectType',
  'decision',
  'decisionJustification',
  'reviewedBy',
  'reviewedAt',
  'createdAt',
]

/**
 * Valida o contrato mínimo e os tipos dos campos opcionais de um registro de
 * alerta consumido pela interface (listagem e retorno da revisão).
 */
export function isValidAlertPayload(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false
  }

  const hasRequiredStrings =
    isNonEmptyString(candidate.id) &&
    isNonEmptyString(candidate.policyCode) &&
    isNonEmptyString(candidate.subjectId) &&
    isNonEmptyString(candidate.title) &&
    isNonEmptyString(candidate.severity) &&
    isNonEmptyString(candidate.status)

  if (!hasRequiredStrings) {
    return false
  }

  if (!isOptionalBoolean(candidate.evidenceAvailable)) {
    return false
  }

  for (const field of OPTIONAL_STRING_FIELDS) {
    if (!isOptionalString(candidate[field])) {
      return false
    }
  }

  if (candidate.evidenceIds !== undefined && candidate.evidenceIds !== null) {
    if (
      !Array.isArray(candidate.evidenceIds) ||
      !candidate.evidenceIds.every(isNonEmptyString)
    ) {
      return false
    }
  }

  return true
}

/**
 * Valida que o retorno da listagem é um array de alertas válidos.
 */
export function isValidAlertListPayload(list) {
  return Array.isArray(list) && list.every(isValidAlertPayload)
}

function parseTimestamp(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null
  }
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? null : timestamp
}

/**
 * Compara datas de forma determinística e transitiva, empurrando datas
 * ausentes ou inválidas para o final tanto em ordem ascendente quanto descendente.
 */
function compareTimestamps(aValue, bValue, direction = 'asc') {
  const timeA = parseTimestamp(aValue)
  const timeB = parseTimestamp(bValue)

  if (timeA === null && timeB === null) {
    return 0
  }
  if (timeA === null) {
    return 1
  }
  if (timeB === null) {
    return -1
  }

  return direction === 'desc' ? timeB - timeA : timeA - timeB
}

export function selectRecentOpenAlerts(alerts) {
  return alerts
    .filter(({ status }) => status === 'Open')
    .sort(
      (a, b) =>
        compareTimestamps(a.createdAt, b.createdAt, 'desc') ||
        a.id.localeCompare(b.id, 'en'),
    )
    .slice(0, 4)
}

export function formatAlertDate(isoString) {
  const timestamp = parseTimestamp(isoString)
  if (timestamp === null) {
    return '—'
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(timestamp))
}

/**
 * Aplica filtros e ordenação visual apenas para exibição na tela,
 * sem alterar a ordem operacional da fila FIFO.
 */
export function applyVisualAlertFilters(alerts = [], filters = {}) {
  const safeAlerts = Array.isArray(alerts) ? alerts : []
  const {
    tab = 'todos',
    severity = 'all',
    policy = null,
    status = 'all',
    evidence = 'all',
    search = '',
    sort = 'fifo',
  } = filters && typeof filters === 'object' ? filters : {}

  const normalizedSearch =
    typeof search === 'string' ? search.trim().toLowerCase() : ''

  const filtered = safeAlerts.filter((alert) => {
    const isReviewed = alert.status === 'Reviewed'

    if (tab === 'fila' && isReviewed) {
      return false
    }
    if (tab === 'revisados' && !isReviewed) {
      return false
    }
    if (status !== 'all' && alert.status !== status) {
      return false
    }
    if (severity !== 'all' && alert.severity !== severity) {
      return false
    }
    if (policy !== null && alert.policyCode !== policy) {
      return false
    }

    const hasEvidence =
      Boolean(alert.evidenceAvailable) || (alert.evidenceIds?.length ?? 0) > 0
    if (evidence === 'with_evidence' && !hasEvidence) {
      return false
    }
    if (evidence === 'without_evidence' && hasEvidence) {
      return false
    }

    if (normalizedSearch) {
      const fields = [
        alert.id,
        alert.title,
        alert.description,
        alert.subjectId,
        alert.subjectName,
        alert.policyCode,
      ]
      const matches = fields.some(
        (field) =>
          typeof field === 'string' &&
          field.toLowerCase().includes(normalizedSearch),
      )
      if (!matches) {
        return false
      }
    }
    return true
  })

  if (sort === 'fifo') {
    return filtered
  }

  return [...filtered].sort((a, b) => {
    if (sort === 'severity_desc') {
      const diff = getSeverityWeight(b.severity) - getSeverityWeight(a.severity)
      if (diff !== 0) return diff
      return compareTimestamps(a.createdAt, b.createdAt, 'asc')
    }
    if (sort === 'created_asc') {
      return compareTimestamps(a.createdAt, b.createdAt, 'asc')
    }
    if (sort === 'created_desc') {
      return compareTimestamps(a.createdAt, b.createdAt, 'desc')
    }
    return 0
  })
}
