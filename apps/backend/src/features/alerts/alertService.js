import { classifyAlertSeverity, createDomainError } from './alertSeverity.js'

/**
 * Valida e normaliza um campo string opcional antes da persistência.
 *
 * @param {unknown} value
 * @param {string} fieldName
 * @returns {string | null}
 */
function parseOptionalString(value, fieldName) {
  if (value === undefined || value === null) {
    return null
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `${fieldName} must be a non-empty string when provided`,
    )
  }

  return value.trim()
}

/**
 * Deduplica e valida os IDs de evidência utilizando `Set` em O(k),
 * onde k é a quantidade de evidências recebidas.
 *
 * @param {string[]} [evidenceIds]
 * @returns {string[]}
 */
function normalizeEvidenceIds(evidenceIds = []) {
  if (!Array.isArray(evidenceIds)) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'evidenceIds must be an array of strings',
    )
  }

  const uniqueIds = new Set()
  for (const evidenceId of evidenceIds) {
    if (typeof evidenceId !== 'string' || evidenceId.trim().length === 0) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Each evidenceId must be a non-empty string',
      )
    }
    uniqueIds.add(evidenceId.trim())
  }

  return Array.from(uniqueIds)
}

/**
 * Cria o serviço da feature `alerts` com injeção explícita de repositório
 * e fila FIFO obrigatória (atualizada somente após confirmação da persistência).
 *
 * @param {{
 *   alertRepository: {
 *     save: (alert: object) => Promise<object>,
 *     findById: (alertId: string) => Promise<object | null>,
 *     findAll: (params?: { filters?: object }) => Promise<object[]>
 *   },
 *   alertQueue: { enqueue: (value: string) => number }
 * }} dependencies
 */
export function createAlertsService({ alertRepository, alertQueue }) {
  if (!alertRepository) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'alertRepository dependency is required',
    )
  }

  if (!alertQueue || typeof alertQueue.enqueue !== 'function') {
    throw createDomainError(
      'VALIDATION_ERROR',
      'alertQueue dependency with enqueue is required',
    )
  }

  let sequence = 0

  function nextAlertId() {
    sequence += 1
    return `ALT-${String(sequence).padStart(3, '0')}`
  }

  /**
   * Gera, classifica, vincula evidências/política, persiste o alerta e,
   * somente após confirmação, enfileira seu ID na fila FIFO.
   *
   * @param {{
   *   id?: string,
   *   policyCode: string,
   *   subjectId: string,
   *   subjectType?: string | null,
   *   subjectName?: string | null,
   *   title: string,
   *   description?: string | null,
   *   severity?: string,
   *   evidenceIds?: string[]
   * }} input
   * @returns {Promise<object>}
   */
  async function createAlert(input) {
    if (!input || typeof input !== 'object') {
      throw createDomainError('VALIDATION_ERROR', 'Alert input is required')
    }

    const policyCode =
      typeof input.policyCode === 'string' ? input.policyCode.trim() : ''
    const subjectId =
      typeof input.subjectId === 'string' ? input.subjectId.trim() : ''
    const title = typeof input.title === 'string' ? input.title.trim() : ''

    if (!policyCode || !subjectId || !title) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'policyCode, subjectId, and title are required',
      )
    }

    const explicitId = parseOptionalString(input.id, 'id')
    const subjectType = parseOptionalString(input.subjectType, 'subjectType')
    const subjectName = parseOptionalString(input.subjectName, 'subjectName')
    const description = parseOptionalString(input.description, 'description')
    const evidenceIds = normalizeEvidenceIds(input.evidenceIds)
    const severity = classifyAlertSeverity(policyCode, input.severity)
    const id = explicitId ?? nextAlertId()

    const alert = {
      id,
      policyCode,
      subjectId,
      subjectType,
      subjectName,
      title,
      description,
      severity,
      evidenceIds,
      evidenceAvailable: evidenceIds.length > 0,
      status: 'Open',
      decision: null,
      decisionJustification: null,
      createdAt: new Date().toISOString(),
    }

    const persisted = await alertRepository.save(alert)

    // Atualiza a fila em memória somente após a persistência confirmar.
    alertQueue.enqueue(persisted.id)

    return persisted
  }

  /**
   * Consulta um alerta por ID em O(1 + k) médio no repositório em memória.
   *
   * @param {{ alertId: string }} params
   * @returns {Promise<object>}
   */
  async function getAlert({ alertId }) {
    if (typeof alertId !== 'string' || alertId.trim().length === 0) {
      throw createDomainError('VALIDATION_ERROR', 'alertId is required')
    }

    const alert = await alertRepository.findById(alertId.trim())
    if (!alert) {
      throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
    }
    return alert
  }

  /**
   * Lista alertas aplicando filtros opcionais conforme `docs/module-contracts.md`.
   * Leituras e filtros não alteram a ordem da fila FIFO.
   *
   * @param {{ filters?: object }} [params]
   * @returns {Promise<object[]>}
   */
  async function listAlerts({ filters } = {}) {
    if (
      filters !== undefined &&
      (!filters || typeof filters !== 'object' || Array.isArray(filters))
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'filters must be a plain object',
      )
    }

    return alertRepository.findAll({ filters })
  }

  return {
    createAlert,
    getAlert,
    listAlerts,
  }
}
