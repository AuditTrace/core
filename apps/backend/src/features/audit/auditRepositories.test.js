import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createSupabaseAuditRepository,
  createSupabaseEvidenceRepository,
} from './index.js'

function createSupabaseFixture(result) {
  const calls = []
  function getResult() {
    return typeof result === 'function' ? result(calls) : result
  }

  const query = {
    insert(value) {
      calls.push({ method: 'insert', value })
      return this
    },
    select(value) {
      calls.push({ method: 'select', value })
      return this
    },
    eq(column, value) {
      calls.push({ method: 'eq', column, value })
      return this
    },
    order(column, options) {
      calls.push({ method: 'order', column, options })
      return this
    },
    limit(value) {
      calls.push({ method: 'limit', value })
      return this
    },
    range(from, to) {
      calls.push({ method: 'range', from, to })
      return this
    },
    single() {
      return Promise.resolve(getResult())
    },
    maybeSingle() {
      return Promise.resolve(getResult())
    },
    then(resolve, reject) {
      return Promise.resolve(getResult()).then(resolve, reject)
    },
  }

  return {
    calls,
    client: {
      from(table) {
        calls.push({ method: 'from', table })
        return query
      },
    },
  }
}

test('Supabase audit repository maps the target table and columns', async () => {
  const row = {
    id: 'EVT-001',
    sequence_number: 4,
    previous_event_id: 'EVT-000',
    entity_type: 'purchase_order',
    entity_id: 'PO-1042',
    event_type: 'purchase_created',
    actor_id: 'USR-018',
    related_policy_code: 'R01',
    correlation_id: 'COR-001',
    details: 'Compra criada.',
    evidence_data: { source: 'test' },
    created_at: '2026-12-04T10:00:00.000Z',
  }
  const fixture = createSupabaseFixture({ data: row, error: null })
  const repository = createSupabaseAuditRepository({
    clientProvider: () => fixture.client,
  })

  const saved = await repository.save({
    id: 'EVT-001',
    previousEventId: 'EVT-000',
    entityType: 'purchase_order',
    entityId: 'PO-1042',
    eventType: 'purchase_created',
    actorId: 'USR-018',
    relatedPolicyCode: 'R01',
    correlationId: 'COR-001',
    details: 'Compra criada.',
    evidenceData: { source: 'test' },
  })

  assert.equal(fixture.calls[0].table, 'audit_events')
  assert.deepEqual(fixture.calls[1].value, {
    id: 'EVT-001',
    previous_event_id: 'EVT-000',
    entity_type: 'purchase_order',
    entity_id: 'PO-1042',
    event_type: 'purchase_created',
    actor_id: 'USR-018',
    related_policy_code: 'R01',
    correlation_id: 'COR-001',
    details: 'Compra criada.',
    evidence_data: { source: 'test' },
  })
  assert.deepEqual(saved, {
    id: 'EVT-001',
    sequenceNumber: 4,
    previousEventId: 'EVT-000',
    entityType: 'purchase_order',
    entityId: 'PO-1042',
    eventType: 'purchase_created',
    actorId: 'USR-018',
    relatedPolicyCode: 'R01',
    correlationId: 'COR-001',
    details: 'Compra criada.',
    evidenceData: { source: 'test' },
    createdAt: '2026-12-04T10:00:00.000Z',
  })
})

test('Supabase evidence repository maps evidence fields and table', async () => {
  const row = {
    id: 'EVD-001',
    alert_id: null,
    audit_event_id: 'EVT-001',
    title: 'Registro da compra',
    external_reference: 'DOC-01',
    created_at: '2026-12-04T10:00:00.000Z',
  }
  const fixture = createSupabaseFixture({ data: row, error: null })
  const repository = createSupabaseEvidenceRepository({
    clientProvider: () => fixture.client,
  })

  const saved = await repository.save({
    id: 'EVD-001',
    alertId: null,
    auditEventId: 'EVT-001',
    title: 'Registro da compra',
    externalReference: 'DOC-01',
  })

  assert.equal(fixture.calls[0].table, 'evidence')
  assert.deepEqual(fixture.calls[1].value, {
    id: 'EVD-001',
    alert_id: null,
    audit_event_id: 'EVT-001',
    title: 'Registro da compra',
    external_reference: 'DOC-01',
  })
  assert.deepEqual(saved, {
    id: 'EVD-001',
    alertId: null,
    auditEventId: 'EVT-001',
    title: 'Registro da compra',
    externalReference: 'DOC-01',
    createdAt: '2026-12-04T10:00:00.000Z',
  })
})

test('Supabase audit reads are ordered by the persisted sequence number', async () => {
  const fixture = createSupabaseFixture({ data: [], error: null })
  const repository = createSupabaseAuditRepository({
    clientProvider: () => fixture.client,
  })

  assert.deepEqual(await repository.findAll(), [])
  assert.deepEqual(
    fixture.calls.find((call) => call.method === 'order'),
    {
      method: 'order',
      column: 'sequence_number',
      options: { ascending: true },
    },
  )
  assert.deepEqual(
    fixture.calls.find((call) => call.method === 'range'),
    {
      method: 'range',
      from: 0,
      to: 999,
    },
  )
})

test('Supabase audit findLast queries only the highest sequence number', async () => {
  const row = {
    id: 'EVT-003',
    sequence_number: 3,
    previous_event_id: 'EVT-002',
    entity_type: 'purchase_order',
    entity_id: 'PO-1042',
    event_type: 'purchase_updated',
    actor_id: null,
    related_policy_code: null,
    correlation_id: null,
    details: null,
    evidence_data: null,
    created_at: '2026-12-04T10:00:00.000Z',
  }
  const fixture = createSupabaseFixture({ data: row, error: null })
  const repository = createSupabaseAuditRepository({
    clientProvider: () => fixture.client,
  })

  assert.equal((await repository.findLast()).id, 'EVT-003')
  assert.deepEqual(
    fixture.calls.find((call) => call.method === 'order'),
    {
      method: 'order',
      column: 'sequence_number',
      options: { ascending: false },
    },
  )
  assert.deepEqual(
    fixture.calls.find((call) => call.method === 'limit'),
    {
      method: 'limit',
      value: 1,
    },
  )
})

test('Supabase audit findAll paginates beyond the PostgREST row limit', async () => {
  const rows = Array.from({ length: 1002 }, (_, index) => ({
    id: `EVT-${index + 1}`,
    sequence_number: index + 1,
    previous_event_id: index === 0 ? null : `EVT-${index}`,
    entity_type: 'purchase_order',
    entity_id: 'PO-1042',
    event_type: 'purchase_updated',
    actor_id: null,
    related_policy_code: null,
    correlation_id: null,
    details: null,
    evidence_data: null,
    created_at: '2026-12-04T10:00:00.000Z',
  }))
  const fixture = createSupabaseFixture((calls) => {
    const range = calls.filter((call) => call.method === 'range').at(-1)
    return {
      data: rows.slice(range.from, range.to + 1),
      error: null,
    }
  })
  const repository = createSupabaseAuditRepository({
    clientProvider: () => fixture.client,
  })

  assert.equal((await repository.findAll()).length, 1002)
  assert.deepEqual(
    fixture.calls
      .filter((call) => call.method === 'range')
      .map(({ from, to }) => [from, to]),
    [
      [0, 999],
      [1000, 1999],
    ],
  )
})

test('Supabase repositories surface invalid rows and preserve unavailable errors', async () => {
  const invalidAuditFixture = createSupabaseFixture({
    data: [null],
    error: null,
  })
  const auditRepository = createSupabaseAuditRepository({
    clientProvider: () => invalidAuditFixture.client,
  })
  await assert.rejects(auditRepository.findAll(), {
    code: 'PERSISTENCE_ERROR',
  })

  const invalidEvidenceFixture = createSupabaseFixture({
    data: [null],
    error: null,
  })
  const evidenceRepository = createSupabaseEvidenceRepository({
    clientProvider: () => invalidEvidenceFixture.client,
  })
  await assert.rejects(evidenceRepository.findAll(), {
    code: 'PERSISTENCE_ERROR',
  })

  const unavailableError = new Error('Supabase is unavailable')
  unavailableError.code = 'SUPABASE_UNAVAILABLE'
  const unavailableFixture = createSupabaseFixture(
    Promise.reject(unavailableError),
  )
  const unavailableAuditRepository = createSupabaseAuditRepository({
    clientProvider: () => unavailableFixture.client,
  })
  await assert.rejects(unavailableAuditRepository.findAll(), {
    code: 'SUPABASE_UNAVAILABLE',
  })

  const unavailableEvidenceFixture = createSupabaseFixture(
    Promise.reject(unavailableError),
  )
  const unavailableEvidenceRepository = createSupabaseEvidenceRepository({
    clientProvider: () => unavailableEvidenceFixture.client,
  })
  await assert.rejects(unavailableEvidenceRepository.findAll(), {
    code: 'SUPABASE_UNAVAILABLE',
  })
})
