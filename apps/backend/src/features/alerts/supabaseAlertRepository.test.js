import { createAlertQueue } from './alertQueue.js'
import { createSupabaseAlertRepository } from './index.js'

/**
 * Executa `console.assert` e lança erro caso a asserção falhe,
 * garantindo código de saída diferente de zero em caso de falha.
 *
 * @param {boolean} condition
 * @param {string} message
 */
function assert(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/**
 * Cria um cliente Supabase simulado em memória com suporte a relacionamento FK
 * `.select('*, evidence(id)')`, `.in(...)`, erros forçados e hooks assíncronos.
 */
function createFakeSupabaseClient({
  initialAlerts = [],
  initialEvidence = [],
  forcedError = null,
  forcedTransportError = null,
  onAlertsSelect = null,
  failOnEvidenceTable = false,
} = {}) {
  const alerts = initialAlerts.map((row) => ({ ...row }))
  const evidence = initialEvidence.map((row) => ({ ...row }))
  let nextQueuePos =
    alerts.reduce((max, row) => Math.max(max, row.queue_position ?? 0), 0) + 1

  function attachEvidence(row) {
    const linked = evidence
      .filter((ev) => ev.alert_id === row.id)
      .map((ev) => ({ id: ev.id }))
    return { ...row, evidence: linked }
  }

  function from(table) {
    const state = {
      table,
      op: 'select',
      selectClause: '*',
      insertRow: null,
      updatePatch: null,
      eqFilters: [],
      neqFilters: [],
      inFilters: [],
      orderField: null,
      orderAsc: true,
    }

    async function execute() {
      if (failOnEvidenceTable && table === 'evidence') {
        return {
          data: null,
          error: { code: 'XX000', message: 'evidence table broken' },
        }
      }
      if (forcedTransportError) {
        throw forcedTransportError
      }
      if (forcedError) {
        return { data: null, error: forcedError }
      }

      if (table === 'alerts' && state.op === 'insert') {
        if (alerts.some((row) => row.id === state.insertRow.id)) {
          return {
            data: null,
            error: { code: '23505', message: 'duplicate key' },
          }
        }
        const created = {
          queue_position: nextQueuePos++,
          created_at: '2026-12-04T11:00:00.000Z',
          ...state.insertRow,
        }
        alerts.push(created)
        return { data: { ...created }, error: null }
      }

      if (table === 'alerts' && state.op === 'update') {
        const targetId = state.eqFilters.find((f) => f.col === 'id')?.val
        const index = alerts.findIndex((row) => row.id === targetId)
        if (index === -1) {
          return { data: null, error: null }
        }
        alerts[index] = { ...alerts[index], ...state.updatePatch }
        const row = state.selectClause.includes('evidence')
          ? attachEvidence(alerts[index])
          : { ...alerts[index] }
        return { data: row, error: null }
      }

      if (table === 'alerts' && state.op === 'select' && onAlertsSelect) {
        await onAlertsSelect(state)
      }

      let rows = (table === 'alerts' ? alerts : evidence).map((row) => ({
        ...row,
      }))

      for (const { col, val } of state.eqFilters) {
        rows = rows.filter((row) => row[col] === val)
      }
      for (const { col, val } of state.neqFilters) {
        rows = rows.filter((row) => row[col] !== val)
      }
      for (const { col, vals } of state.inFilters) {
        const allowed = new Set(vals)
        rows = rows.filter((row) => allowed.has(row[col]))
      }
      if (state.orderField) {
        rows.sort((a, b) =>
          state.orderAsc
            ? (a[state.orderField] ?? 0) - (b[state.orderField] ?? 0)
            : (b[state.orderField] ?? 0) - (a[state.orderField] ?? 0),
        )
      }

      if (table === 'alerts' && state.selectClause.includes('evidence')) {
        rows = rows.map(attachEvidence)
      }

      return { data: rows, error: null }
    }

    const builder = {
      select(clause = '*') {
        state.selectClause = clause
        return builder
      },
      insert(row) {
        state.op = 'insert'
        state.insertRow = row
        return builder
      },
      update(patch) {
        state.op = 'update'
        state.updatePatch = patch
        return builder
      },
      eq(col, val) {
        state.eqFilters.push({ col, val })
        return builder
      },
      neq(col, val) {
        state.neqFilters.push({ col, val })
        return builder
      },
      in(col, vals) {
        state.inFilters.push({ col, vals })
        return builder
      },
      order(col, { ascending = true } = {}) {
        state.orderField = col
        state.orderAsc = ascending
        return builder
      },
      async single() {
        const result = await execute()
        if (result.error) return result
        return {
          data: Array.isArray(result.data) ? result.data[0] : result.data,
          error: null,
        }
      },
      async maybeSingle() {
        const result = await execute()
        if (result.error) return result
        const item = Array.isArray(result.data)
          ? (result.data[0] ?? null)
          : result.data
        return { data: item, error: null }
      },
      then(resolve, reject) {
        return execute().then(resolve, reject)
      },
    }

    return builder
  }

  return { from }
}

async function runSupabaseAlertRepositoryTests() {
  // 1. Sem fallback silencioso quando Supabase não está configurado + validação de options
  const prevUrl = process.env.SUPABASE_URL
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  delete process.env.SUPABASE_URL
  delete process.env.SUPABASE_SERVICE_ROLE_KEY

  const unconfiguredRepo = createSupabaseAlertRepository()
  let unavailablePropagated = false
  try {
    await unconfiguredRepo.findAll()
  } catch (error) {
    unavailablePropagated = error.code === 'SUPABASE_UNAVAILABLE'
  }
  assert(
    unavailablePropagated,
    'Unconfigured Supabase must throw SUPABASE_UNAVAILABLE without mock fallback',
  )

  if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl
  if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey

  let nullOptionsRejected = false
  try {
    createSupabaseAlertRepository(null)
  } catch (error) {
    nullOptionsRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    nullOptionsRejected,
    'createSupabaseAlertRepository(null) must throw VALIDATION_ERROR',
  )

  let badGetClientRejected = false
  try {
    createSupabaseAlertRepository({ getClient: 'not-a-fn' })
  } catch (error) {
    badGetClientRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    badGetClientRejected,
    'Non-function getClient must throw VALIDATION_ERROR',
  )

  // 2. findAll({ filters: { status: 'Open' } }) inclui open e next_for_review (ex: seed A-071)
  const fakeClient = createFakeSupabaseClient({
    initialAlerts: [
      {
        id: 'A-010',
        queue_position: 10,
        policy_code: 'R01',
        subject_id: 'PO-10',
        subject_name: 'Compra A',
        title: 'Valor alterado',
        description: null,
        evidence_available: true,
        severity: 'high',
        status: 'open',
        decision: null,
        decision_justification: null,
        reviewed_by: null,
        reviewed_at: null,
        created_at: '2026-12-03T10:00:00.000Z',
      },
      {
        id: 'A-071',
        queue_position: 5,
        policy_code: 'R02',
        subject_id: 'PO-1042',
        subject_name: 'Compra B',
        title: 'Autoaprovação (seed next_for_review)',
        description: null,
        evidence_available: false,
        severity: 'critical',
        status: 'next_for_review',
        decision: null,
        decision_justification: null,
        reviewed_by: null,
        reviewed_at: null,
        created_at: '2026-12-03T09:00:00.000Z',
      },
      {
        id: 'A-001',
        queue_position: 1,
        policy_code: 'R04',
        subject_id: 'SUP-01',
        subject_name: 'Fornecedor X',
        title: 'Já revisado',
        description: null,
        evidence_available: false,
        severity: 'medium',
        status: 'reviewed',
        decision: 'acknowledged',
        decision_justification: 'Mitigado',
        reviewed_by: 'USR-019',
        reviewed_at: '2026-12-03T08:30:00.000Z',
        created_at: '2026-12-03T08:00:00.000Z',
      },
    ],
    initialEvidence: [
      { id: 'E-201', alert_id: 'A-010' },
      { id: 'E-202', alert_id: 'A-010' },
    ],
  })

  const repo = createSupabaseAlertRepository({ getClient: () => fakeClient })

  const openAlerts = await repo.findAll({ filters: { status: 'Open' } })
  assert(
    JSON.stringify(openAlerts.map((a) => a.id)) ===
      JSON.stringify(['A-071', 'A-010']),
    'findAll(status: Open) must include both next_for_review (A-071) and open (A-010)',
  )

  const exactNextForReview = await repo.findAll({
    filters: { status: 'next_for_review' },
  })
  assert(
    JSON.stringify(exactNextForReview.map((a) => a.id)) ===
      JSON.stringify(['A-071']),
    'Explicit status next_for_review must match exact DB status',
  )

  const found = await repo.findById('A-010')
  assert(
    found?.id === 'A-010' &&
      found.status === 'Open' &&
      found.queuePosition === 10 &&
      JSON.stringify(found.evidenceIds) === JSON.stringify(['E-201', 'E-202']),
    'findById must map row and attach linked evidenceIds via FK select',
  )
  assert((await repo.has('A-010')) === true, 'has must return true for A-010')
  assert(
    (await repo.has('A-999')) === false,
    'has must return false for missing ID',
  )
  assert(
    (await repo.findById('A-999')) === null,
    'findById must return null when alert does not exist',
  )

  // 3. save() valida obrigatórios, normaliza severity, não ecoa evidenceIds e exige reviewedBy/At
  const inserted = await repo.save({
    id: 'A-020',
    policyCode: 'R03',
    subjectId: 'SUP-02',
    subjectName: 'Fornecedor Y',
    title: 'Sem avaliação',
    severity: 'HIGH',
    status: 'Open',
    evidenceIds: ['EVT-UNPERSISTED'],
  })
  assert(
    inserted.id === 'A-020' &&
      inserted.severity === 'high' &&
      inserted.queuePosition === 11 &&
      inserted.evidenceIds.length === 0,
    'save must normalize severity and return evidenceIds: [] (not echoing unpersisted IDs)',
  )

  const invalidSaves = [
    {
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Sem ID',
      severity: 'low',
    },
    {
      id: 'A-BAD1',
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Severidade inválida',
      severity: 'urgent',
    },
    {
      id: 'A-BAD2',
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Descrição inválida',
      severity: 'low',
      description: 123,
    },
    {
      id: 'A-BAD3',
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Reviewed sem metadados',
      severity: 'low',
      status: 'Reviewed',
    },
    {
      id: 'A-BAD4',
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Decisão fora da constraint',
      severity: 'low',
      decision: 'rejected',
    },
  ]
  for (const invalidInput of invalidSaves) {
    let rejected = false
    try {
      await repo.save(invalidInput)
    } catch (error) {
      rejected = error.code === 'VALIDATION_ERROR'
    }
    assert(
      rejected,
      `Invalid save input (${invalidInput.title}) must throw VALIDATION_ERROR`,
    )
  }

  let conflictThrown = false
  try {
    await repo.save({
      id: 'A-020',
      policyCode: 'R03',
      subjectId: 'SUP-02',
      title: 'Duplicado',
      severity: 'high',
    })
  } catch (error) {
    conflictThrown = error.code === 'CONFLICT'
  }
  assert(conflictThrown, 'Duplicate PK (23505) must map to CONFLICT')

  // 4. update() em operação única, validando decisões do banco, patch vazio, chaves e espaços
  const updated = await repo.update('A-071', {
    status: 'Reviewed',
    decision: 'DISMISSED',
    decisionJustification: '  Autoaprovação bloqueada  ',
    reviewedBy: '  USR-019  ',
    reviewedAt: '2026-12-04T11:05:00.000Z',
  })
  assert(
    updated.status === 'Reviewed' &&
      updated.decision === 'dismissed' &&
      updated.decisionJustification === 'Autoaprovação bloqueada' &&
      updated.reviewedBy === 'USR-019',
    'update must normalize decision/strings and return single-query result',
  )

  const invalidUpdates = [
    ['A-010', {}],
    ['A-010', { unknownField: 'x' }],
    ['A-010', { decision: 'approved' }],
    [
      'A-010',
      {
        status: 'Reviewed',
        reviewedBy: '   ',
        reviewedAt: '2026-12-04T11:05:00.000Z',
      },
    ],
  ]
  for (const [targetId, patch] of invalidUpdates) {
    let rejected = false
    try {
      await repo.update(targetId, patch)
    } catch (error) {
      rejected = error.code === 'VALIDATION_ERROR'
    }
    assert(
      rejected,
      `Invalid update (${JSON.stringify(patch)}) must throw VALIDATION_ERROR`,
    )
  }

  let updateNotFound = false
  try {
    await repo.update('A-999', { status: 'Under review' })
  } catch (error) {
    updateNotFound = error.code === 'NOT_FOUND'
  }
  assert(updateNotFound, 'update on non-existent ID must throw NOT_FOUND')

  // 5. rehydrateQueue: erro se faltar clear(), independência de evidence e concorrência com save()
  let missingClearRejected = false
  try {
    await repo.rehydrateQueue({ enqueue: () => 1 })
  } catch (error) {
    missingClearRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    missingClearRejected,
    'rehydrateQueue without clear() must throw VALIDATION_ERROR',
  )

  const evidenceBrokenRepo = createSupabaseAlertRepository({
    getClient: () =>
      createFakeSupabaseClient({
        initialAlerts: [
          {
            id: 'A-300',
            queue_position: 1,
            policy_code: 'R01',
            subject_id: 'PO-300',
            title: 'Pendente',
            severity: 'low',
            status: 'open',
          },
        ],
        failOnEvidenceTable: true,
      }),
  })
  const evQueue = createAlertQueue()
  const evRehydrated = await evidenceBrokenRepo.rehydrateQueue(evQueue)
  assert(
    JSON.stringify(evRehydrated) === JSON.stringify(['A-300']),
    'rehydrateQueue must not depend on public.evidence table',
  )

  // Concorrência: save() durante rehydrateQueue pausada + reidratação concorrente fora de ordem
  let selectCall = 0
  const firstRehydrateDeferred = createDeferred()
  const secondRehydrateDeferred = createDeferred()
  const concurrentClient = createFakeSupabaseClient({
    initialAlerts: [
      {
        id: 'A-501',
        queue_position: 1,
        policy_code: 'R01',
        subject_id: 'PO-501',
        title: 'Primeiro',
        severity: 'high',
        status: 'open',
      },
    ],
    async onAlertsSelect() {
      selectCall += 1
      if (selectCall === 1) {
        await firstRehydrateDeferred.promise
      } else if (selectCall === 2) {
        await secondRehydrateDeferred.promise
      }
    },
  })
  const concurrentRepo = createSupabaseAlertRepository({
    getClient: () => concurrentClient,
  })
  const concurrentQueue = createAlertQueue()
  concurrentQueue.enqueue('STALE')

  const rehydrate1 = concurrentRepo.rehydrateQueue(concurrentQueue)
  // Salva A-502 enquanto rehydrate1 está pausada
  await concurrentRepo.save({
    id: 'A-502',
    policyCode: 'R02',
    subjectId: 'PO-502',
    title: 'Criado durante reidratação',
    severity: 'critical',
    status: 'Open',
  })
  // Inicia rehydrate2 mais nova (invalida rehydrate1)
  const rehydrate2 = concurrentRepo.rehydrateQueue(concurrentQueue)

  // Resolve a mais nova primeiro, depois a antiga fora de ordem
  secondRehydrateDeferred.resolve()
  await rehydrate2
  firstRehydrateDeferred.resolve()
  const staleResult = await rehydrate1

  assert(
    staleResult.length === 0 &&
      JSON.stringify(concurrentQueue.toArray()) ===
        JSON.stringify(['A-501', 'A-502']),
    'Older out-of-order rehydrateQueue must be discarded and concurrent save preserved',
  )

  // 6. Erro de transporte (fetch failed) e códigos PostgreSQL 23502, 23503, 23514, 22P02
  const transportRepo = createSupabaseAlertRepository({
    getClient: () =>
      createFakeSupabaseClient({
        forcedTransportError: new TypeError('fetch failed: internal-host:5432'),
      }),
  })
  let transportMapped = false
  try {
    await transportRepo.findAll()
  } catch (error) {
    transportMapped =
      error.code === 'PERSISTENCE_ERROR' &&
      !error.message.includes('internal-host') &&
      error.cause instanceof TypeError
  }
  assert(
    transportMapped,
    'Network/transport TypeError must map to PERSISTENCE_ERROR without leaking host',
  )

  for (const pgCode of ['23502', '23503', '23514', '22P02']) {
    const constraintRepo = createSupabaseAlertRepository({
      getClient: () =>
        createFakeSupabaseClient({
          forcedError: { code: pgCode, message: 'constraint error' },
        }),
    })
    let mappedValidation = false
    try {
      await constraintRepo.findAll()
    } catch (error) {
      mappedValidation = error.code === 'VALIDATION_ERROR'
    }
    assert(
      mappedValidation,
      `Postgres code ${pgCode} must map to VALIDATION_ERROR`,
    )
  }
}

await runSupabaseAlertRepositoryTests()
