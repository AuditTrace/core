import { classifyAlertSeverity, createDomainError } from './alertSeverity.js'

/**
 * Status possíveis para o ciclo de vida de um alerta.
 * Definição final de transições pendente de alinhamento com a equipe.
 */
export const ALERT_STATUSES = Object.freeze({
  OPEN: 'Open',
  UNDER_REVIEW: 'Under review',
  REVIEWED: 'Reviewed',
})

/**
 * Decisões candidatas para registro de revisão de alerta (proposta provisória
 * sujeita a alinhamento final com a equipe).
 */
export const REVIEW_DECISIONS = Object.freeze({
  APPROVED: 'approved',
  REJECTED: 'rejected',
  ACKNOWLEDGED: 'acknowledged',
  ESCALATED: 'escalated',
})

const VALID_REVIEW_DECISIONS = new Set(Object.values(REVIEW_DECISIONS))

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
 * Valida a decisão informada na revisão, usando `acknowledged` como padrão
 * quando omitida.
 *
 * @param {unknown} decision
 * @returns {'approved' | 'rejected' | 'acknowledged' | 'escalated'}
 */
function parseReviewDecision(decision) {
  if (decision === undefined || decision === null) {
    return REVIEW_DECISIONS.ACKNOWLEDGED
  }

  if (typeof decision !== 'string') {
    throw createDomainError(
      'VALIDATION_ERROR',
      'decision must be a valid string',
    )
  }

  const normalized = decision.trim().toLowerCase()
  if (!VALID_REVIEW_DECISIONS.has(normalized)) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `Invalid review decision: ${decision}`,
    )
  }

  return normalized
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
 * Cria o serviço da feature `alerts` com injeção explícita de repositório,
 * fila FIFO obrigatória e escritor opcional de auditoria.
 *
 * @param {{
 *   alertRepository: {
 *     save: (alert: object) => Promise<object>,
 *     update?: (alertId: string, updates: object) => Promise<object>,
 *     findById: (alertId: string) => Promise<object | null>,
 *     findAll: (params?: { filters?: object }) => Promise<object[]>,
 *     has?: (alertId: string) => boolean
 *   },
 *   alertQueue: {
 *     enqueue: (value: string) => number,
 *     dequeue: () => string | null,
 *     peek: () => string | null
 *   },
 *   auditWriter: {
 *     appendAuditEvent: (input: object) => Promise<object>
 *   }
 * }} dependencies
 */
export function createAlertsService({
  alertRepository,
  alertQueue,
  auditWriter,
}) {
  if (!alertRepository) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'alertRepository dependency is required',
    )
  }

  if (
    !alertQueue ||
    typeof alertQueue.enqueue !== 'function' ||
    typeof alertQueue.peek !== 'function' ||
    typeof alertQueue.dequeue !== 'function'
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'alertQueue dependency with enqueue, peek, and dequeue is required',
    )
  }

  if (!auditWriter || typeof auditWriter.appendAuditEvent !== 'function') {
    throw createDomainError(
      'VALIDATION_ERROR',
      'auditWriter dependency with appendAuditEvent is required',
    )
  }

  let sequence = 0
  let stateVersion = 0
  const reviewingAlertIds = new Set()
  /** @type {Map<string, object>} */
  const pendingReviewSnapshots = new Map()

  function cloneAlertSnapshot(alert) {
    return {
      ...alert,
      evidenceIds: Array.isArray(alert.evidenceIds)
        ? [...alert.evidenceIds]
        : [],
    }
  }

  async function nextAlertId() {
    let candidate
    do {
      sequence += 1
      candidate = `ALT-${String(sequence).padStart(3, '0')}`
    } while (
      typeof alertRepository.has === 'function' &&
      (await alertRepository.has(candidate))
    )
    return candidate
  }

  /**
   * Avança a cabeça da fila FIFO caso contenha alertas já revisados
   * (suporta revisão fora da cabeça sem perder a ordem dos pendentes).
   *
   * Utiliza `stateVersion` e `pendingReviewSnapshots` para descartar leituras
   * obsoletas após `await` e impedir que revisões em andamento sejam expostas
   * ou removam itens da fila antes da confirmação da auditoria.
   *
   * Complexidade Big O: O(m * (T_findById + 1)) no pior caso ao saltar m alertas
   * já revisados na frente da fila, onde T_findById = O(1 + k) no repositório em
   * memória (k = evidências do alerta); O(1 + k) amortizado ao longo das operações.
   *
   * @returns {Promise<object | null>}
   */
  async function peekNextAlert() {
    while (true) {
      const observedVersion = stateVersion
      const nextId = alertQueue.peek()
      if (!nextId) {
        return null
      }

      if (pendingReviewSnapshots.has(nextId)) {
        return cloneAlertSnapshot(pendingReviewSnapshots.get(nextId))
      }

      const alert = await alertRepository.findById(nextId)

      if (pendingReviewSnapshots.has(nextId)) {
        return cloneAlertSnapshot(pendingReviewSnapshots.get(nextId))
      }

      // Descarta leitura obsoleta caso a FIFO ou alguma revisão tenha mudado no await.
      if (observedVersion !== stateVersion || alertQueue.peek() !== nextId) {
        continue
      }

      if (alert && alert.status !== ALERT_STATUSES.REVIEWED) {
        return alert
      }

      alertQueue.dequeue()
      stateVersion += 1
    }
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
    const id = explicitId ?? (await nextAlertId())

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
      status: ALERT_STATUSES.OPEN,
      decision: null,
      decisionJustification: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    }

    const persisted = await alertRepository.save(alert)

    // Atualiza a fila em memória somente após a persistência confirmar.
    alertQueue.enqueue(persisted.id)
    stateVersion += 1

    return persisted
  }

  /**
   * Registra a revisão de um alerta, valida decisão e justificativa não vazia
   * (obrigatoriedade provisória sujeita a alinhamento com a equipe), impede
   * revisões simultâneas do mesmo alerta, persiste a atualização, registra o
   * evento de auditoria obrigatório e atualiza a fila FIFO somente após
   * confirmação das gravações. Em caso de falha na auditoria, reverte o estado
   * do alerta em memória para permitir nova tentativa.
   *
   * @param {{
   *   alertId: string,
   *   actorId: string,
   *   decision?: string,
   *   justification?: string
   * }} params
   * @returns {Promise<{ alert: object, auditEvent: object }>}
   */
  async function reviewAlert(params) {
    if (!params || typeof params !== 'object') {
      throw createDomainError('VALIDATION_ERROR', 'Review params are required')
    }

    const { alertId, actorId, decision, justification } = params

    if (typeof alertId !== 'string' || alertId.trim().length === 0) {
      throw createDomainError('VALIDATION_ERROR', 'alertId is required')
    }

    if (typeof actorId !== 'string' || actorId.trim().length === 0) {
      throw createDomainError('VALIDATION_ERROR', 'actorId is required')
    }

    if (
      typeof justification !== 'string' ||
      justification.trim().length === 0
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'justification is required when reviewing an alert',
      )
    }

    if (typeof alertRepository.update !== 'function') {
      throw createDomainError(
        'VALIDATION_ERROR',
        'alertRepository must implement update',
      )
    }

    const normalizedAlertId = alertId.trim()
    const normalizedActorId = actorId.trim()
    const normalizedJustification = justification.trim()
    const normalizedDecision = parseReviewDecision(decision)

    if (reviewingAlertIds.has(normalizedAlertId)) {
      throw createDomainError(
        'CONFLICT',
        `Alert review already in progress: ${normalizedAlertId}`,
      )
    }

    reviewingAlertIds.add(normalizedAlertId)

    try {
      const existing = await alertRepository.findById(normalizedAlertId)
      if (!existing) {
        throw createDomainError(
          'NOT_FOUND',
          `Alert not found: ${normalizedAlertId}`,
        )
      }

      if (existing.status === ALERT_STATUSES.REVIEWED) {
        throw createDomainError(
          'CONFLICT',
          `Alert already reviewed: ${normalizedAlertId}`,
        )
      }

      // Mantém o estado anterior visível às consultas até confirmar update e auditoria.
      pendingReviewSnapshots.set(
        normalizedAlertId,
        cloneAlertSnapshot(existing),
      )
      stateVersion += 1

      const persisted = await alertRepository.update(normalizedAlertId, {
        status: ALERT_STATUSES.REVIEWED,
        decision: normalizedDecision,
        decisionJustification: normalizedJustification,
        reviewedBy: normalizedActorId,
        reviewedAt: new Date().toISOString(),
      })

      let auditEvent
      try {
        auditEvent = await auditWriter.appendAuditEvent({
          eventType: 'ALERT_REVIEWED',
          actorId: normalizedActorId,
          entityType: 'alert',
          entityId: persisted.id,
          relatedPolicyCode: persisted.policyCode,
          details: normalizedJustification,
          evidenceData: {
            decision: normalizedDecision,
            previousStatus: existing.status,
            nextStatus: persisted.status,
          },
        })
      } catch (auditError) {
        // Reverte o estado em memória para manter consistência com auditoria e FIFO.
        try {
          await alertRepository.update(normalizedAlertId, {
            status: existing.status,
            decision: existing.decision,
            decisionJustification: existing.decisionJustification,
            reviewedBy: existing.reviewedBy,
            reviewedAt: existing.reviewedAt,
          })
          stateVersion += 1
        } catch (rollbackError) {
          stateVersion += 1
          const combinedError = createDomainError(
            auditError?.code || 'PERSISTENCE_ERROR',
            auditError?.message ||
              'Audit persistence failed and rollback failed',
          )
          combinedError.cause = { auditError, rollbackError }
          throw combinedError
        }
        throw auditError
      }

      // Confirma visibilidade do novo estado e atualiza a FIFO após gravações confirmadas.
      pendingReviewSnapshots.delete(normalizedAlertId)
      if (alertQueue.peek() === persisted.id) {
        alertQueue.dequeue()
      }
      stateVersion += 1

      return {
        alert: persisted,
        auditEvent,
      }
    } finally {
      pendingReviewSnapshots.delete(normalizedAlertId)
      reviewingAlertIds.delete(normalizedAlertId)
    }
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

    const normalizedId = alertId.trim()
    if (pendingReviewSnapshots.has(normalizedId)) {
      return cloneAlertSnapshot(pendingReviewSnapshots.get(normalizedId))
    }

    const alert = await alertRepository.findById(normalizedId)
    if (!alert) {
      throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
    }
    return alert
  }

  /**
   * Lista alertas aplicando filtros opcionais conforme `docs/module-contracts.md`.
   * Leituras e filtros não alteram a ordem da fila FIFO nem expõem revisões não confirmadas.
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

    if (pendingReviewSnapshots.size === 0) {
      return alertRepository.findAll({ filters })
    }

    const all = await alertRepository.findAll()
    const consistent = all.map((item) =>
      pendingReviewSnapshots.has(item.id)
        ? cloneAlertSnapshot(pendingReviewSnapshots.get(item.id))
        : item,
    )

    if (!filters) {
      return consistent
    }

    return consistent.filter((alert) => {
      if (filters.policyCode && alert.policyCode !== filters.policyCode) {
        return false
      }
      if (filters.severity && alert.severity !== filters.severity) {
        return false
      }
      if (filters.status && alert.status !== filters.status) {
        return false
      }
      if (filters.subjectId && alert.subjectId !== filters.subjectId) {
        return false
      }
      return true
    })
  }

  return {
    createAlert,
    peekNextAlert,
    reviewAlert,
    getAlert,
    listAlerts,
  }
}
