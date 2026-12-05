import { randomUUID } from 'node:crypto'
import { createAuditLinkedList } from './auditLinkedList.js'

const AUDIT_ENTITY_TYPES = new Set([
  'purchase_order',
  'supplier',
  'alert',
  'purchase_approval',
  'security_assessment',
  'policy',
])

function createAuditError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function requireRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw createAuditError('VALIDATION_ERROR', `${label} must be an object.`)
  }
  return value
}

function requireText(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw createAuditError(
      'VALIDATION_ERROR',
      `${fieldName} must be a non-empty string.`,
    )
  }
  return value.trim()
}

function optionalText(value, fieldName) {
  if (value === undefined || value === null) {
    return null
  }
  return requireText(value, fieldName)
}

function cloneJson(value, fieldName) {
  if (value === undefined) {
    return undefined
  }

  try {
    const serialized = JSON.stringify(value)
    if (serialized === undefined) {
      throw new TypeError('Value is not JSON serializable')
    }
    return JSON.parse(serialized)
  } catch {
    throw createAuditError(
      'VALIDATION_ERROR',
      `${fieldName} must contain JSON-serializable data.`,
    )
  }
}

function copyEvent(event) {
  return {
    ...event,
    evidenceData:
      event.evidenceData === undefined
        ? null
        : cloneJson(event.evidenceData, 'evidenceData'),
  }
}

function validateAuditFilters(filters = {}) {
  requireRecord(filters, 'filters')
  const allowedKeys = new Set(['purchaseId', 'supplierId', 'order'])
  for (const key of Object.keys(filters)) {
    if (!allowedKeys.has(key)) {
      throw createAuditError(
        'VALIDATION_ERROR',
        `Unsupported audit filter: ${key}.`,
      )
    }
  }

  const purchaseId =
    filters.purchaseId === undefined
      ? undefined
      : requireText(filters.purchaseId, 'purchaseId')
  const supplierId =
    filters.supplierId === undefined
      ? undefined
      : requireText(filters.supplierId, 'supplierId')
  if (purchaseId && supplierId) {
    throw createAuditError(
      'VALIDATION_ERROR',
      'Use purchaseId or supplierId, not both.',
    )
  }

  const order = filters.order === undefined ? 'asc' : filters.order
  if (order !== 'asc' && order !== 'desc') {
    throw createAuditError('VALIDATION_ERROR', 'order must be asc or desc.')
  }

  return { purchaseId, supplierId, order }
}

function cloneAuditList(events) {
  const list = createAuditLinkedList()
  let previousEventId = null
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored audit history is invalid.',
      )
    }

    if (event.previousEventId !== previousEventId) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored audit chain is inconsistent.',
      )
    }

    try {
      list.append(event)
    } catch {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored audit history is invalid.',
      )
    }
    previousEventId = event.id
  }
  return list
}

function createSerialExecutor() {
  let tail = Promise.resolve()

  return function run(operation) {
    const result = tail.then(operation)
    tail = result.catch(() => {})
    return result
  }
}

/**
 * Cria os casos de uso públicos da feature `audit`.
 *
 * A projeção ligada é reconstruída da persistência antes de consultas. A
 * escrita no banco ocorre antes da atualização da lista.
 *
 * @param {{
 *   auditRepository: {
 *     save: (event: object) => Promise<object>,
 *     findById: (eventId: string) => Promise<object | null>,
 *     findLast: () => Promise<object | null>,
 *     findAll: (params?: { order?: 'asc' | 'desc' }) => Promise<object[]>
 *   },
 *   evidenceRepository: {
 *     save: (evidence: object) => Promise<object>,
 *     findAll: (filters?: object) => Promise<object[]>
 *   }
 * }} dependencies
 */
export function createAuditService({ auditRepository, evidenceRepository }) {
  if (
    !auditRepository ||
    typeof auditRepository.save !== 'function' ||
    typeof auditRepository.findById !== 'function' ||
    typeof auditRepository.findLast !== 'function' ||
    typeof auditRepository.findAll !== 'function'
  ) {
    throw createAuditError(
      'VALIDATION_ERROR',
      'A complete auditRepository dependency is required.',
    )
  }

  if (
    !evidenceRepository ||
    typeof evidenceRepository.save !== 'function' ||
    typeof evidenceRepository.findAll !== 'function'
  ) {
    throw createAuditError(
      'VALIDATION_ERROR',
      'A complete evidenceRepository dependency is required.',
    )
  }

  const runSerial = createSerialExecutor()
  let linkedList = createAuditLinkedList()

  async function loadAuditHistory() {
    const events = await auditRepository.findAll({ order: 'asc' })
    if (!Array.isArray(events)) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored audit history is invalid.',
      )
    }
    linkedList = cloneAuditList(events)
  }

  /**
   * Persiste o evento antes de anexá-lo à projeção ligada. A busca da cauda
   * retorna um único registro ordenado por índice; `append` custa O(1) médio.
   *
   * @param {{
   *   eventType: string,
   *   actorId?: string,
   *   entityType: string,
   *   entityId: string,
   *   relatedPolicyCode?: string,
   *   correlationId?: string,
   *   details?: string,
   *   evidenceData?: unknown
   * }} input
   * @param {{ transaction?: object }} [options]
   * @returns {Promise<object>}
   */
  async function appendAuditEvent(input, options = {}) {
    const { transaction } = options ?? {}
    requireRecord(input, 'input')
    if (transaction !== undefined) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'This repository does not support transaction contexts.',
      )
    }

    const eventType = requireText(input.eventType, 'eventType')
    const entityType = requireText(input.entityType, 'entityType')
    if (!AUDIT_ENTITY_TYPES.has(entityType)) {
      throw createAuditError(
        'VALIDATION_ERROR',
        'entityType is not supported by the audit schema.',
      )
    }
    const event = {
      id: `EVT-${randomUUID()}`,
      previousEventId: null,
      entityType,
      entityId: requireText(input.entityId, 'entityId'),
      eventType,
      actorId: optionalText(input.actorId, 'actorId'),
      relatedPolicyCode: optionalText(
        input.relatedPolicyCode,
        'relatedPolicyCode',
      ),
      correlationId: optionalText(input.correlationId, 'correlationId'),
      details: optionalText(input.details, 'details'),
      evidenceData: cloneJson(input.evidenceData, 'evidenceData') ?? null,
    }

    return runSerial(async () => {
      const previousEvent = await auditRepository.findLast()
      if (
        previousEvent !== null &&
        (!previousEvent ||
          typeof previousEvent !== 'object' ||
          typeof previousEvent.id !== 'string')
      ) {
        throw createAuditError(
          'PERSISTENCE_ERROR',
          'Stored audit history is invalid.',
        )
      }

      const eventToPersist = {
        ...event,
        previousEventId: previousEvent?.id ?? null,
      }
      const persistedEvent = await auditRepository.save(eventToPersist)

      if ((linkedList.getLast()?.id ?? null) === (previousEvent?.id ?? null)) {
        try {
          linkedList.append(persistedEvent)
        } catch {
          await loadAuditHistory()
          throw createAuditError(
            'PERSISTENCE_ERROR',
            'Audit history was saved but could not be projected.',
          )
        }
      }

      return copyEvent(persistedEvent)
    })
  }

  /**
   * Lista eventos em ordem de sequência, materializando e filtrando a lista
   * ligada em O(n) tempo e O(n) espaço para o resultado.
   *
   * @param {{ purchaseId?: string, supplierId?: string, order?: 'asc' | 'desc' }} [filters]
   * @returns {Promise<object[]>}
   */
  async function listAuditEvents(filters = {}) {
    const normalizedFilters = validateAuditFilters(filters)

    return runSerial(async () => {
      await loadAuditHistory()
      let events = linkedList.toArray()

      if (normalizedFilters.purchaseId) {
        events = events.filter(
          (event) =>
            event.entityType === 'purchase_order' &&
            event.entityId === normalizedFilters.purchaseId,
        )
      } else if (normalizedFilters.supplierId) {
        events = events.filter(
          (event) =>
            event.entityType === 'supplier' &&
            event.entityId === normalizedFilters.supplierId,
        )
      }

      if (normalizedFilters.order === 'desc') {
        events.reverse()
      }
      return events.map(copyEvent)
    })
  }

  /**
   * Cria evidência independente, vinculada a um alerta, evento, ou ambos.
   *
   * @param {{
   *   alertId?: string,
   *   auditEventId?: string,
   *   title: string,
   *   externalReference?: string
   * }} input
   * @param {{ transaction?: object }} [options]
   * @returns {Promise<object>}
   */
  async function createEvidence(input, options = {}) {
    const { transaction } = options ?? {}
    requireRecord(input, 'input')
    if (transaction !== undefined) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'This repository does not support transaction contexts.',
      )
    }

    const alertId = optionalText(input.alertId, 'alertId')
    const auditEventId = optionalText(input.auditEventId, 'auditEventId')
    if (!alertId && !auditEventId) {
      throw createAuditError(
        'VALIDATION_ERROR',
        'Evidence must reference an alert or an audit event.',
      )
    }

    const evidence = {
      id: `EVD-${randomUUID()}`,
      alertId,
      auditEventId,
      title: requireText(input.title, 'title'),
      externalReference: optionalText(
        input.externalReference,
        'externalReference',
      ),
    }

    if (auditEventId && !(await auditRepository.findById(auditEventId))) {
      throw createAuditError('NOT_FOUND', 'Audit event was not found.')
    }

    const saved = await evidenceRepository.save(evidence)
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored evidence data is invalid.',
      )
    }
    return { ...saved }
  }

  /**
   * Lista evidências por vínculo opcional em O(n) relativo aos registros
   * retornados pela persistência.
   *
   * @param {{ alertId?: string, auditEventId?: string }} [filters]
   * @returns {Promise<object[]>}
   */
  async function listEvidence(filters = {}) {
    requireRecord(filters, 'filters')
    const allowedKeys = new Set(['alertId', 'auditEventId'])
    for (const key of Object.keys(filters)) {
      if (!allowedKeys.has(key)) {
        throw createAuditError(
          'VALIDATION_ERROR',
          `Unsupported evidence filter: ${key}.`,
        )
      }
    }

    const normalizedFilters = {
      alertId:
        filters.alertId === undefined
          ? undefined
          : requireText(filters.alertId, 'alertId'),
      auditEventId:
        filters.auditEventId === undefined
          ? undefined
          : requireText(filters.auditEventId, 'auditEventId'),
    }
    const evidence = await evidenceRepository.findAll(normalizedFilters)
    if (!Array.isArray(evidence)) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored evidence data is invalid.',
      )
    }
    if (
      evidence.some(
        (item) => !item || typeof item !== 'object' || Array.isArray(item),
      )
    ) {
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Stored evidence data is invalid.',
      )
    }
    return evidence.map((item) => ({ ...item }))
  }

  return {
    appendAuditEvent,
    listAuditEvents,
    createEvidence,
    listEvidence,
  }
}
