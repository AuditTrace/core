import { getSupabaseClient } from '../../config/supabase.js'
import { createDomainError } from './alertSeverity.js'

const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical'])

const DB_STATUS_BY_DOMAIN = Object.freeze({
  Open: 'open',
  open: 'open',
  next_for_review: 'next_for_review',
  'Under review': 'in_review',
  in_review: 'in_review',
  Reviewed: 'reviewed',
  reviewed: 'reviewed',
})

const DOMAIN_STATUS_BY_DB = Object.freeze({
  open: 'Open',
  next_for_review: 'Open',
  in_review: 'Under review',
  reviewed: 'Reviewed',
})

const DEFAULT_PAGE_SIZE = 1000

/**
 * Mapeamento bidirecional centralizado entre decisões do domínio (`alertService` / UI)
 * e os valores aceitos pela constraint `alerts_decision_check` em `database/schema.sql`.
 */
const DB_DECISION_BY_DOMAIN = Object.freeze({
  approved: 'resolved',
  rejected: 'dismissed',
  acknowledged: 'acknowledged',
  escalated: 'escalated',
  resolved: 'resolved',
  dismissed: 'dismissed',
})

const DOMAIN_DECISION_BY_DB = Object.freeze({
  resolved: 'approved',
  dismissed: 'rejected',
  acknowledged: 'acknowledged',
  escalated: 'escalated',
})

const ALLOWED_FILTER_KEYS = new Set([
  'policyCode',
  'severity',
  'status',
  'subjectId',
])

const ALLOWED_UPDATE_KEYS = new Set([
  'status',
  'decision',
  'decisionJustification',
  'reviewedBy',
  'reviewedAt',
])

const KNOWN_ERROR_CODES = new Set([
  'VALIDATION_ERROR',
  'CONFLICT',
  'NOT_FOUND',
  'PERSISTENCE_ERROR',
  'SUPABASE_UNAVAILABLE',
])

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `${fieldName} must be a non-empty string`,
    )
  }
  return value.trim()
}

function parseOptionalTrimmedString(value, fieldName) {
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

function normalizeSeverity(severity) {
  const normalized = requireNonEmptyString(severity, 'severity').toLowerCase()
  if (!VALID_SEVERITIES.has(normalized)) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `Invalid alert severity: ${severity}`,
    )
  }
  return normalized
}

function toDbStatus(status) {
  if (status === undefined || status === null) {
    return 'open'
  }
  if (
    typeof status !== 'string' ||
    !Object.hasOwn(DB_STATUS_BY_DOMAIN, status)
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `Invalid alert status: ${status}`,
    )
  }
  return DB_STATUS_BY_DOMAIN[status]
}

function toDomainStatus(dbStatus) {
  if (
    typeof dbStatus === 'string' &&
    Object.hasOwn(DOMAIN_STATUS_BY_DB, dbStatus)
  ) {
    return DOMAIN_STATUS_BY_DB[dbStatus]
  }
  return dbStatus ?? 'Open'
}

function toDbDecision(decision) {
  if (decision === undefined || decision === null) {
    return null
  }
  if (typeof decision !== 'string' || decision.trim().length === 0) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `Invalid alert decision: ${decision}`,
    )
  }
  const normalized = decision.trim().toLowerCase()
  if (!Object.hasOwn(DB_DECISION_BY_DOMAIN, normalized)) {
    throw createDomainError(
      'VALIDATION_ERROR',
      `Invalid alert decision: ${decision}`,
    )
  }
  return DB_DECISION_BY_DOMAIN[normalized]
}

function toDomainDecision(dbDecision) {
  if (
    typeof dbDecision === 'string' &&
    Object.hasOwn(DOMAIN_DECISION_BY_DB, dbDecision)
  ) {
    return DOMAIN_DECISION_BY_DB[dbDecision]
  }
  return dbDecision ?? null
}

function mapSupabaseError(dbError, fallbackMessage) {
  const pgCode = dbError?.code
  if (pgCode === '23505') {
    return createDomainError('CONFLICT', 'Alert already exists.')
  }
  if (
    pgCode === '23502' ||
    pgCode === '23503' ||
    pgCode === '23514' ||
    pgCode === '22P02'
  ) {
    return createDomainError(
      'VALIDATION_ERROR',
      'Alert data violates schema constraints.',
    )
  }

  const err = createDomainError('PERSISTENCE_ERROR', fallbackMessage)
  err.cause = dbError
  return err
}

/**
 * Executa uma consulta Supabase preservando erros de domínio/configuração
 * e encapsulando exceções inesperadas de rede/transporte em `PERSISTENCE_ERROR`.
 */
async function executeQuery(queryFn, fallbackMessage) {
  try {
    const result = await queryFn()
    if (result?.error) {
      throw mapSupabaseError(result.error, fallbackMessage)
    }
    return result
  } catch (error) {
    if (typeof error?.code === 'string' && KNOWN_ERROR_CODES.has(error.code)) {
      throw error
    }
    const wrapped = createDomainError('PERSISTENCE_ERROR', fallbackMessage)
    wrapped.cause = error
    throw wrapped
  }
}

function extractEvidenceIds(row) {
  if (!Array.isArray(row?.evidence)) {
    return []
  }
  const ids = []
  for (const item of row.evidence) {
    if (typeof item?.id === 'string' && item.id.trim().length > 0) {
      ids.push(item.id)
    }
  }
  return ids
}

function mapRowToDomain(row) {
  const evidenceIds = extractEvidenceIds(row)
  return {
    id: row.id,
    queuePosition: row.queue_position ?? null,
    policyCode: row.policy_code,
    subjectId: row.subject_id,
    subjectType: null,
    subjectName: row.subject_name ?? null,
    title: row.title,
    description: row.description ?? null,
    severity: row.severity,
    evidenceIds,
    // Derivado dos vínculos reais em public.evidence (alinhado à pendência #8 de docs/data-model.md).
    evidenceAvailable: evidenceIds.length > 0,
    status: toDomainStatus(row.status),
    decision: toDomainDecision(row.decision),
    decisionJustification: row.decision_justification ?? null,
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ?? null,
    createdAt: row.created_at ?? null,
  }
}

function validateAndNormalizeFilters(filters) {
  if (filters === undefined) {
    return undefined
  }
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'filters must be a plain object',
    )
  }

  const normalized = {}
  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTER_KEYS.has(key)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `Unsupported alert filter: ${key}`,
      )
    }
    if (value === undefined) {
      continue
    }
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `${key} filter must be a non-empty string`,
      )
    }

    const trimmed = value.trim()
    if (key === 'status') {
      normalized.statusValues =
        trimmed === 'Open' ? ['open', 'next_for_review'] : [toDbStatus(trimmed)]
    } else if (key === 'severity') {
      normalized.severity = trimmed.toLowerCase()
    } else {
      normalized[key] = trimmed
    }
  }
  return normalized
}

/**
 * Repositório Supabase/PostgreSQL para a feature `alerts`.
 * Mapeia `public.alerts` e `public.evidence` (`database/schema.sql`) para o
 * contrato em inglês (`camelCase`) do domínio, sem fallback silencioso para mock.
 *
 * Nota sobre `public.evidence`: o vínculo de evidências pertence à entidade própria
 * `evidence` (`docs/data-model.md`, via FK `evidence.alert_id`); `save()` não grava
 * linhas em `public.evidence` e persiste `evidence_available: false`, retornando
 * `evidenceIds: []` e `evidenceAvailable: false` até que evidências sejam vinculadas
 * em etapa posterior.
 *
 * Complexidade Big O:
 * - save / update / findById / has: O(log N) busca indexada B-tree em PostgreSQL + O(k) evidências
 * - findAll / listPendingForFifo:   O(n + E) paginado em lotes de `pageSize` (padrão 1000)
 * - rehydrateQueue:                 O(n) paginado apenas sobre IDs pendentes (execução única na inicialização)
 *
 * @param {{ getClient?: () => import('@supabase/supabase-js').SupabaseClient, pageSize?: number }} [options]
 */
export function createSupabaseAlertRepository(options = {}) {
  if (
    options !== undefined &&
    (!options || typeof options !== 'object' || Array.isArray(options))
  ) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'Repository options must be a plain object',
    )
  }

  const { getClient = getSupabaseClient, pageSize = DEFAULT_PAGE_SIZE } =
    options
  if (typeof getClient !== 'function') {
    throw createDomainError(
      'VALIDATION_ERROR',
      'getClient option must be a function',
    )
  }
  if (!Number.isInteger(pageSize) || pageSize <= 0) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'pageSize option must be a positive integer',
    )
  }

  let isRehydrating = false

  /**
   * Percorre todas as páginas de uma consulta ordenada deterministicamente via `.range()`,
   * evitando o limite padrão de 1000 registros do Supabase/PostgREST.
   *
   * @param {() => any} buildQuery
   * @param {string} fallbackMessage
   * @returns {Promise<object[]>}
   */
  async function fetchAllPages(buildQuery, fallbackMessage) {
    const allRows = []
    let from = 0

    while (true) {
      const to = from + pageSize - 1
      const { data } = await executeQuery(
        () => buildQuery().range(from, to),
        fallbackMessage,
      )
      const rows = Array.isArray(data) ? data : []
      if (rows.length === 0) {
        break
      }

      allRows.push(...rows)
      from += rows.length
    }

    return allRows
  }

  /**
   * Persiste um novo alerta em `public.alerts`.
   * Não grava nem confirma associação em `public.evidence` (etapa posterior da
   * entidade `evidence`), persistindo `evidence_available: false` e retornando
   * `evidenceIds: []` e `evidenceAvailable: false`.
   *
   * @param {object} alert
   * @returns {Promise<object>}
   */
  async function save(alert) {
    if (!alert || typeof alert !== 'object' || Array.isArray(alert)) {
      throw createDomainError('VALIDATION_ERROR', 'Alert object is required')
    }

    const id = requireNonEmptyString(alert.id, 'id')
    const policyCode = requireNonEmptyString(alert.policyCode, 'policyCode')
    const subjectId = requireNonEmptyString(alert.subjectId, 'subjectId')
    const title = requireNonEmptyString(alert.title, 'title')
    const severity = normalizeSeverity(alert.severity)
    const status = toDbStatus(alert.status)
    const decision = toDbDecision(alert.decision)

    const subjectName = parseOptionalTrimmedString(
      alert.subjectName,
      'subjectName',
    )
    const description = parseOptionalTrimmedString(
      alert.description,
      'description',
    )
    const decisionJustification = parseOptionalTrimmedString(
      alert.decisionJustification,
      'decisionJustification',
    )
    const reviewedBy = parseOptionalTrimmedString(
      alert.reviewedBy,
      'reviewedBy',
    )
    const reviewedAt = parseOptionalTrimmedString(
      alert.reviewedAt,
      'reviewedAt',
    )

    if (status === 'reviewed' && (!reviewedBy || !reviewedAt)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'reviewedBy and reviewedAt are required when status is reviewed',
      )
    }

    const client = getClient()
    const payload = {
      id,
      policy_code: policyCode,
      subject_id: subjectId,
      subject_name: subjectName,
      title,
      description,
      evidence_available: false,
      severity,
      status,
      decision,
      decision_justification: decisionJustification,
      reviewed_by: reviewedBy,
      reviewed_at: reviewedAt,
    }

    const { data } = await executeQuery(
      () => client.from('alerts').insert(payload).select('*').single(),
      'Failed to insert alert into Supabase.',
    )

    if (!data) {
      throw createDomainError(
        'PERSISTENCE_ERROR',
        'Failed to insert alert into Supabase.',
      )
    }

    return mapRowToDomain({ ...data, evidence: [] })
  }

  /**
   * Atualiza campos de revisão/status de um alerta existente em `public.alerts`
   * numa única operação com `.select('*, evidence(id)')`.
   *
   * @param {string} alertId
   * @param {object} updates
   * @returns {Promise<object>}
   */
  async function update(alertId, updates) {
    const normalizedId = requireNonEmptyString(alertId, 'alertId')
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'updates must be a plain object',
      )
    }

    for (const key of Object.keys(updates)) {
      if (!ALLOWED_UPDATE_KEYS.has(key)) {
        throw createDomainError(
          'VALIDATION_ERROR',
          `Unsupported update field: ${key}`,
        )
      }
    }

    const dbUpdates = {}
    if (updates.status !== undefined) {
      dbUpdates.status = toDbStatus(updates.status)
    }
    if (updates.decision !== undefined) {
      dbUpdates.decision = toDbDecision(updates.decision)
    }
    if (updates.decisionJustification !== undefined) {
      dbUpdates.decision_justification = parseOptionalTrimmedString(
        updates.decisionJustification,
        'decisionJustification',
      )
    }
    if (updates.reviewedBy !== undefined) {
      dbUpdates.reviewed_by = parseOptionalTrimmedString(
        updates.reviewedBy,
        'reviewedBy',
      )
    }
    if (updates.reviewedAt !== undefined) {
      dbUpdates.reviewed_at = parseOptionalTrimmedString(
        updates.reviewedAt,
        'reviewedAt',
      )
    }

    if (Object.keys(dbUpdates).length === 0) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'At least one valid update field is required',
      )
    }

    if (
      dbUpdates.status === 'reviewed' &&
      (!dbUpdates.reviewed_by || !dbUpdates.reviewed_at)
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'reviewedBy and reviewedAt are required when status is reviewed',
      )
    }

    const client = getClient()
    const { data } = await executeQuery(
      () =>
        client
          .from('alerts')
          .update(dbUpdates)
          .eq('id', normalizedId)
          .select('*, evidence(id)')
          .maybeSingle(),
      'Failed to update alert in Supabase.',
    )

    if (!data) {
      throw createDomainError('NOT_FOUND', `Alert not found: ${normalizedId}`)
    }

    return mapRowToDomain(data)
  }

  /**
   * Busca um alerta por ID em `public.alerts` com suas evidências via FK.
   *
   * @param {string} alertId
   * @returns {Promise<object | null>}
   */
  async function findById(alertId) {
    const normalizedId = requireNonEmptyString(alertId, 'alertId')
    const client = getClient()

    const { data } = await executeQuery(
      () =>
        client
          .from('alerts')
          .select('*, evidence(id)')
          .eq('id', normalizedId)
          .maybeSingle(),
      'Failed to fetch alert from Supabase.',
    )

    return data ? mapRowToDomain(data) : null
  }

  /**
   * Verifica se um ID de alerta já existe em `public.alerts`.
   *
   * @param {string} alertId
   * @returns {Promise<boolean>}
   */
  async function has(alertId) {
    if (typeof alertId !== 'string' || alertId.trim().length === 0) {
      return false
    }

    const client = getClient()
    const { data } = await executeQuery(
      () =>
        client
          .from('alerts')
          .select('id')
          .eq('id', alertId.trim())
          .maybeSingle(),
      'Failed to check alert existence.',
    )

    return Boolean(data)
  }

  /**
   * Lista alertas de `public.alerts` ordenados por `queue_position ASC`
   * aplicando filtros opcionais.
   *
   * @param {{ filters?: object }} [params]
   * @returns {Promise<object[]>}
   */
  async function findAll({ filters } = {}) {
    const normalizedFilters = validateAndNormalizeFilters(filters)
    const client = getClient()

    const rows = await fetchAllPages(() => {
      let query = client
        .from('alerts')
        .select('*, evidence(id)')
        .order('queue_position', { ascending: true })

      if (normalizedFilters?.policyCode) {
        query = query.eq('policy_code', normalizedFilters.policyCode)
      }
      if (normalizedFilters?.severity) {
        query = query.eq('severity', normalizedFilters.severity)
      }
      if (normalizedFilters?.statusValues) {
        query =
          normalizedFilters.statusValues.length === 1
            ? query.eq('status', normalizedFilters.statusValues[0])
            : query.in('status', normalizedFilters.statusValues)
      }
      if (normalizedFilters?.subjectId) {
        query = query.eq('subject_id', normalizedFilters.subjectId)
      }

      return query
    }, 'Failed to list alerts from Supabase.')

    return rows.map(mapRowToDomain)
  }

  /**
   * Carrega os alertas pendentes (`status <> 'reviewed'`) em ordem determinística
   * (`queue_position ASC`, índice `alerts_fifo_pending_idx`), paginando via `.range()`.
   *
   * @returns {Promise<object[]>}
   */
  async function listPendingForFifo() {
    const client = getClient()
    const rows = await fetchAllPages(
      () =>
        client
          .from('alerts')
          .select('*, evidence(id)')
          .neq('status', 'reviewed')
          .order('queue_position', { ascending: true }),
      'Failed to load pending alerts for FIFO rehydration.',
    )

    return rows.map(mapRowToDomain)
  }

  /**
   * Reidrata uma instância de `alertQueue` em memória com os IDs pendentes
   * persistidos em ordem determinística (`queue_position ASC`).
   * Deve ser executada apenas na inicialização do serviço, antes de expor as rotas
   * de Alertas, para não concorrer com criação, revisão ou rollback em execução.
   * Acumula todos os IDs paginados em memória antes de limpar e reconstruir a fila.
   *
   * @param {{ clear: () => void, enqueue: (value: string) => number }} alertQueue
   * @returns {Promise<string[]>} IDs enfileirados em ordem FIFO.
   */
  async function rehydrateQueue(alertQueue) {
    if (
      !alertQueue ||
      typeof alertQueue.enqueue !== 'function' ||
      typeof alertQueue.clear !== 'function'
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'alertQueue with enqueue and clear is required for rehydration',
      )
    }

    if (isRehydrating) {
      throw createDomainError(
        'CONFLICT',
        'Queue rehydration is already in progress',
      )
    }

    isRehydrating = true
    try {
      const client = getClient()
      const rows = await fetchAllPages(
        () =>
          client
            .from('alerts')
            .select('id')
            .neq('status', 'reviewed')
            .order('queue_position', { ascending: true }),
        'Failed to load pending alert IDs for FIFO rehydration.',
      )

      const enqueuedSet = new Set()
      const rehydratedIds = []
      for (const row of rows) {
        if (typeof row?.id === 'string' && !enqueuedSet.has(row.id)) {
          enqueuedSet.add(row.id)
          rehydratedIds.push(row.id)
        }
      }

      alertQueue.clear()
      for (const id of rehydratedIds) {
        alertQueue.enqueue(id)
      }

      return rehydratedIds
    } finally {
      isRehydrating = false
    }
  }

  return {
    save,
    update,
    findById,
    has,
    findAll,
    listPendingForFifo,
    rehydrateQueue,
  }
}
