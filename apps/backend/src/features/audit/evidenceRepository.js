const EVIDENCE_COLUMNS =
  'id,alert_id,audit_event_id,title,external_reference,created_at'

function createEvidenceError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function mapEvidenceRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw createEvidenceError('PERSISTENCE_ERROR', 'Evidence data is invalid.')
  }

  return {
    id: row.id,
    alertId: row.alert_id,
    auditEventId: row.audit_event_id,
    title: row.title,
    externalReference: row.external_reference,
    createdAt: row.created_at,
  }
}

function toEvidenceRow(evidence) {
  return {
    id: evidence.id,
    alert_id: evidence.alertId,
    audit_event_id: evidence.auditEventId,
    title: evidence.title,
    external_reference: evidence.externalReference,
  }
}

function mapDatabaseError(error) {
  if (error?.code === '23505') {
    return createEvidenceError('CONFLICT', 'Evidence already exists.')
  }
  if (error?.code === '23503') {
    return createEvidenceError(
      'NOT_FOUND',
      'An evidence reference does not exist.',
    )
  }
  if (error?.code === '23514') {
    return createEvidenceError(
      'VALIDATION_ERROR',
      'Evidence violates a database constraint.',
    )
  }
  return createEvidenceError(
    'PERSISTENCE_ERROR',
    'Could not access evidence data.',
  )
}

/**
 * Repository server-side para a tabela `evidence` do schema v2.
 * Expõe somente inserção e leitura.
 *
 * @param {{ clientProvider: () => object }} dependencies
 */
export function createSupabaseEvidenceRepository({ clientProvider }) {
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
      throw createEvidenceError(
        'PERSISTENCE_ERROR',
        'Could not access evidence data.',
      )
    }
  }

  async function save(evidence) {
    const client = clientProvider()
    const row = await execute(
      client
        .from('evidence')
        .insert(toEvidenceRow(evidence))
        .select(EVIDENCE_COLUMNS)
        .single(),
    )
    return mapEvidenceRow(row)
  }

  async function findAll({ alertId, auditEventId } = {}) {
    const client = clientProvider()
    let query = client
      .from('evidence')
      .select(EVIDENCE_COLUMNS)
      .order('created_at', { ascending: true })

    if (alertId !== undefined) {
      query = query.eq('alert_id', alertId)
    }
    if (auditEventId !== undefined) {
      query = query.eq('audit_event_id', auditEventId)
    }

    const rows = await execute(query)
    if (!Array.isArray(rows)) {
      throw createEvidenceError(
        'PERSISTENCE_ERROR',
        'Evidence data is invalid.',
      )
    }
    return rows.map(mapEvidenceRow)
  }

  return { save, findAll }
}

/**
 * Mock em memória separado do seed e da persistência real.
 */
export function createInMemoryEvidenceRepository() {
  /** @type {Map<string, object>} */
  const evidenceById = new Map()

  async function save(evidence) {
    if (!evidence?.id || evidenceById.has(evidence.id)) {
      throw createEvidenceError('CONFLICT', 'Evidence already exists.')
    }

    const stored = {
      ...evidence,
      createdAt: new Date().toISOString(),
    }
    evidenceById.set(stored.id, stored)
    return { ...stored }
  }

  async function findAll({ alertId, auditEventId } = {}) {
    return [...evidenceById.values()]
      .filter(
        (evidence) =>
          (alertId === undefined || evidence.alertId === alertId) &&
          (auditEventId === undefined ||
            evidence.auditEventId === auditEventId),
      )
      .map((evidence) => ({ ...evidence }))
  }

  return { save, findAll }
}
