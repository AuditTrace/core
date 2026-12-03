import { classifyAlertSeverity, createDomainError } from './alertSeverity.js'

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
 * e fila FIFO opcional (atualizada somente após confirmação da persistência).
 *
 * @param {{
 *   alertRepository: {
 *     save: (alert: object) => Promise<object>,
 *     findById: (alertId: string) => Promise<object | null>,
 *     findAll: () => Promise<object[]>
 *   },
 *   alertQueue?: { enqueue: (value: string) => number } | null
 * }} dependencies
 */
export function createAlertsService({ alertRepository, alertQueue = null }) {
  if (!alertRepository) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'alertRepository dependency is required',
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

    const id =
      typeof input.id === 'string' && input.id.trim().length > 0
        ? input.id.trim()
        : nextAlertId()

    const evidenceIds = normalizeEvidenceIds(input.evidenceIds)
    const severity = classifyAlertSeverity(policyCode, input.severity)

    const alert = {
      id,
      policyCode,
      subjectId,
      subjectType: input.subjectType ?? null,
      subjectName: input.subjectName ?? null,
      title,
      description: input.description ?? null,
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
    if (alertQueue) {
      alertQueue.enqueue(persisted.id)
    }

    return persisted
  }

  /**
   * Consulta um alerta por ID em O(1) médio no repositório em memória.
   *
   * @param {{ alertId: string }} params
   * @returns {Promise<object>}
   */
  async function getAlert({ alertId }) {
    const alert = await alertRepository.findById(alertId)
    if (!alert) {
      throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
    }
    return alert
  }

  /**
   * Lista todos os alertas cadastrados.
   *
   * @returns {Promise<object[]>}
   */
  async function listAlerts() {
    return alertRepository.findAll()
  }

  return {
    createAlert,
    getAlert,
    listAlerts,
  }
}
