export const SEVERITY_LABELS = {
  critical: 'Crítico',
  high: 'Alto',
  medium: 'Médio',
  low: 'Baixo',
}

export const STATUS_LABELS = {
  Open: 'Pendente',
  'Under review': 'Em revisão',
  Reviewed: 'Revisado',
}

export const DECISION_LABELS = {
  acknowledged: 'Reconhecer',
  approved: 'Aprovar',
  rejected: 'Rejeitar',
  escalated: 'Escalar',
}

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

const SEVERITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Valida o contrato mínimo de um registro de alerta consumido pela interface,
 * reutilizado tanto na listagem quanto no retorno da revisão.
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

export function formatAlertDate(isoString) {
  if (!isoString) {
    return '—'
  }
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(parsed)
}

/**
 * Aplica filtros e ordenação visual apenas para exibição na tela,
 * sem alterar a ordem operacional da fila FIFO.
 */
export function applyVisualAlertFilters(
  alerts,
  { tab, severity, policy, status, evidence, search, sort },
) {
  const normalizedSearch = search.trim().toLowerCase()

  const filtered = alerts.filter((alert) => {
    const isReviewed = alert.status === 'Reviewed'

    if (tab === 'fila' && isReviewed) {
      return false
    }
    if (tab === 'revisados' && !isReviewed) {
      return false
    }
    if (status && status !== 'all' && alert.status !== status) {
      return false
    }
    if (severity !== 'all' && alert.severity !== severity) {
      return false
    }
    if (policy !== 'all' && alert.policyCode !== policy) {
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
      const diff =
        (SEVERITY_WEIGHT[b.severity] ?? 0) - (SEVERITY_WEIGHT[a.severity] ?? 0)
      if (diff !== 0) return diff
      return Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '')
    }
    if (sort === 'created_asc') {
      return Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '')
    }
    if (sort === 'created_desc') {
      return Date.parse(b.createdAt ?? '') - Date.parse(a.createdAt ?? '')
    }
    return 0
  })
}
