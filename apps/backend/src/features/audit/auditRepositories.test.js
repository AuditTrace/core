import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createSupabaseAuditRepository,
  createSupabaseEvidenceRepository,
} from './index.js'

function createSupabaseFixture(result) {
  const calls = []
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
    single() {
      return Promise.resolve(result)
    },
    maybeSingle() {
      return Promise.resolve(result)
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject)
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
  assert.deepEqual(fixture.calls.at(-1), {
    method: 'order',
    column: 'sequence_number',
    options: { ascending: true },
  })
})
