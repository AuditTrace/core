const AUDIT_EVENT_COLUMNS =
  'id,sequence_number,previous_event_id,entity_type,entity_id,event_type,actor_id,related_policy_code,correlation_id,details,evidence_data,created_at'
const AUDIT_PAGE_SIZE = 1000

function createAuditError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function cloneEvent(event) {
  return {
    ...event,
    evidenceData:
      event.evidenceData === undefined
        ? undefined
        : structuredClone(event.evidenceData),
  }
}

function mapDatabaseError(error) {
  if (error?.code === '23505') {
    return createAuditError('CONFLICT', 'Audit event already exists.')
  }
  if (error?.code === '23503') {
    return createAuditError(
      'NOT_FOUND',
      'An audit event reference does not exist.',
    )
  }
  if (error?.code === '23514') {
    return createAuditError(
      'VALIDATION_ERROR',
      'Audit event violates a database constraint.',
    )
  }
  return createAuditError('PERSISTENCE_ERROR', 'Could not access audit data.')
}

function mapAuditRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw createAuditError('PERSISTENCE_ERROR', 'Audit data is invalid.')
  }

  return {
    id: row.id,
    sequenceNumber: row.sequence_number,
    previousEventId: row.previous_event_id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    eventType: row.event_type,
    actorId: row.actor_id,
    relatedPolicyCode: row.related_policy_code,
    correlationId: row.correlation_id,
    details: row.details,
    evidenceData: row.evidence_data,
    createdAt: row.created_at,
  }
}

function toAuditRow(event) {
  return {
    id: event.id,
    previous_event_id: event.previousEventId,
    entity_type: event.entityType,
    entity_id: event.entityId,
    event_type: event.eventType,
    actor_id: event.actorId,
    related_policy_code: event.relatedPolicyCode,
    correlation_id: event.correlationId,
    details: event.details,
    evidence_data: event.evidenceData,
  }
}

/**
 * Repository server-side para a tabela `audit_events` do schema v2.
 * Expõe somente inserção e leitura; não oferece atualização nem exclusão.
 *
 * @param {{ clientProvider: () => object }} dependencies
 */
export function createSupabaseAuditRepository({ clientProvider }) {
  if (typeof clientProvider !== 'function') {
    throw new TypeError('clientProvider must be a function')
  }

  async function execute(query) {
    try {
      const { data, error } = await query
      if (error) {
        throw mapDatabaseError(error)
      }
      return data
    } catch (error) {
      if (
        [
          'CONFLICT',
          'NOT_FOUND',
          'VALIDATION_ERROR',
          'PERSISTENCE_ERROR',
          'SUPABASE_UNAVAILABLE',
        ].includes(error?.code)
      ) {
        throw error
      }
      throw createAuditError(
        'PERSISTENCE_ERROR',
        'Could not access audit data.',
      )
    }
  }

  async function save(event) {
    const client = clientProvider()
    const row = await execute(
      client
        .from('audit_events')
        .insert(toAuditRow(event))
        .select(AUDIT_EVENT_COLUMNS)
        .single(),
    )
    return mapAuditRow(row)
  }

  async function findById(eventId) {
    const client = clientProvider()
    const row = await execute(
      client
        .from('audit_events')
        .select(AUDIT_EVENT_COLUMNS)
        .eq('id', eventId)
        .maybeSingle(),
    )
    return row === null ? null : mapAuditRow(row)
  }

  async function findLast() {
    const client = clientProvider()
    const row = await execute(
      client
        .from('audit_events')
        .select(AUDIT_EVENT_COLUMNS)
        .order('sequence_number', { ascending: false })
        .limit(1)
        .maybeSingle(),
    )
    return row === null ? null : mapAuditRow(row)
  }

  async function findAll({ order = 'asc' } = {}) {
    if (order !== 'asc' && order !== 'desc') {
      throw createAuditError('VALIDATION_ERROR', 'order must be asc or desc.')
    }

    const client = clientProvider()
    const rows = []
    for (let offset = 0; ; offset += AUDIT_PAGE_SIZE) {
      const page = await execute(
        client
          .from('audit_events')
          .select(AUDIT_EVENT_COLUMNS)
          .order('sequence_number', { ascending: order === 'asc' })
          .range(offset, offset + AUDIT_PAGE_SIZE - 1),
      )
      if (!Array.isArray(page)) {
        throw createAuditError('PERSISTENCE_ERROR', 'Audit data is invalid.')
      }

      rows.push(...page)
      if (page.length < AUDIT_PAGE_SIZE) {
        break
      }
    }
    return rows.map(mapAuditRow)
  }

  return { save, findById, findLast, findAll }
}

/**
 * Mock descartável e explicitamente selecionado para testes locais.
 * A ordenação preserva `sequence_number`; IDs e predecessores são únicos.
 */
export function createInMemoryAuditRepository() {
  /** @type {Map<string, object>} */
  const eventsById = new Map()
  /** @type {Map<string, string>} predecessor ID -> successor ID */
  const successorsByPredecessor = new Map()
  let rootId = null
  let lastEventId = null
  let sequenceNumber = 0

  async function save(event) {
    if (!event?.id || eventsById.has(event.id)) {
      throw createAuditError('CONFLICT', 'Audit event already exists.')
    }

    if (event.previousEventId === null) {
      if (rootId !== null) {
        throw createAuditError('CONFLICT', 'Audit chain already has a root.')
      }
    } else if (!eventsById.has(event.previousEventId)) {
      throw createAuditError(
        'NOT_FOUND',
        'Audit event predecessor was not found.',
      )
    } else if (successorsByPredecessor.has(event.previousEventId)) {
      throw createAuditError('CONFLICT', 'Audit event predecessor is invalid.')
    }

    sequenceNumber += 1
    const stored = cloneEvent({
      ...event,
      sequenceNumber,
      createdAt: new Date().toISOString(),
    })
    eventsById.set(stored.id, stored)
    lastEventId = stored.id

    if (stored.previousEventId === null) {
      rootId = stored.id
    } else {
      successorsByPredecessor.set(stored.previousEventId, stored.id)
    }

    return cloneEvent(stored)
  }

  async function findById(eventId) {
    const event = eventsById.get(eventId)
    return event ? cloneEvent(event) : null
  }

  async function findLast() {
    const event = eventsById.get(lastEventId)
    return event ? cloneEvent(event) : null
  }

  async function findAll({ order = 'asc' } = {}) {
    if (order !== 'asc' && order !== 'desc') {
      throw createAuditError('VALIDATION_ERROR', 'order must be asc or desc.')
    }

    const events = [...eventsById.values()].sort(
      (left, right) => left.sequenceNumber - right.sequenceNumber,
    )
    if (order === 'desc') {
      events.reverse()
    }
    return events.map(cloneEvent)
  }

  return { save, findById, findLast, findAll }
}
