import assert from 'node:assert/strict'
import { test } from 'node:test'
import { auditDemoData } from '../src/features/audit/data/auditDemoData.js'
import {
  entityKey,
  eventsForEntity,
  filterAuditEvents,
  filterEvidence,
  indexAuditRecords,
  orderEvents,
  readAuditFilters,
  resolveEntityKey,
  selectionForSource,
} from '../src/features/audit/logic/auditRecords.js'

const { events, evidence, evidenceDescriptions } = auditDemoData
const actorName = (id) => (id === 'USR-002' ? 'Mariana Costa' : id)
const ids = (records) => records.map(({ id }) => id)
const purchaseKey = entityKey(events[0])

test('filters events by Portuguese labels, names and IDs, ignoring accents', () => {
  const filter = (filters) =>
    ids(filterAuditEvents(events, { busca: '', ...filters }, actorName))

  assert.deepEqual(filter({ busca: 'alteracao de valor' }), ['EVT-006'])
  assert.deepEqual(filter({ busca: 'Mariana Costa', entidade: purchaseKey }), [
    'EVT-006',
    'EVT-005',
  ])
  assert.deepEqual(filter({ ator: 'USR-003', tipo: 'purchase_created' }), [])
  assert.deepEqual(filter({ busca: 'EVT-008' }), ['EVT-008'])
  assert.deepEqual(filter({ entidade: purchaseKey, ordem: 'cronologica' }), [
    'EVT-005',
    'EVT-006',
  ])
})

test('date bounds include the selected day in Brasília and ordering is chronological', () => {
  const beforeMidnight = { ...events[0], createdAt: '2026-12-04T02:59:00Z' }
  const afterMidnight = { ...events[1], createdAt: '2026-12-04T03:01:00Z' }
  const input = [afterMidnight, beforeMidnight]

  assert.deepEqual(
    ids(
      filterAuditEvents(
        input,
        { busca: '', de: '2026-12-03', ate: '2026-12-03' },
        actorName,
      ),
    ),
    ['EVT-005'],
  )
  assert.deepEqual(ids(orderEvents(input)), ['EVT-005', 'EVT-006'])
  assert.deepEqual(ids(input), ['EVT-006', 'EVT-005'])
})

test('uses explicit evidence-to-event IDs and supports alert-only records', () => {
  const alertOnly = {
    id: 'EVD-ALERT',
    title: 'Registro avulso',
    alertId: 'ALT-001',
  }
  const collection = [...evidence, alertOnly]
  const { eventsById, evidenceByEvent } = indexAuditRecords(events, collection)
  const filter = (filters) =>
    ids(
      filterEvidence(
        collection,
        { busca: '', ...filters },
        eventsById,
        evidenceDescriptions,
      ),
    )

  assert.deepEqual(ids(evidenceByEvent.get('EVT-006')), ['EVD-001'])
  assert.equal(evidenceByEvent.has('EVT-005'), false)
  assert.deepEqual(filter({ entidade: purchaseKey }), ['EVD-001'])
  assert.deepEqual(filter({ busca: 'invalidação', alerta: 'ALT-001' }), [
    'EVD-001',
  ])
  assert.deepEqual(filter({ alerta: 'ALT-001' }), ['EVD-001', 'EVD-ALERT'])
})

test('keeps purchases and suppliers with the same ID separate in filters, timelines and evidence links', () => {
  const purchase = { ...events[0], entityId: 'REF:123' }
  const purchaseUpdate = { ...events[1], entityId: purchase.entityId }
  const supplier = { ...events[3], entityId: purchase.entityId }
  const collision = [purchase, purchaseUpdate, supplier]
  const filterKey = entityKey(purchase)
  const query = new URLSearchParams({ entidade: filterKey })
  const filters = readAuditFilters(new URLSearchParams(query.toString()), [
    'busca',
    'entidade',
  ])
  const { eventsById } = indexAuditRecords(collision, evidence)

  assert.equal(resolveEntityKey(filters.entidade, collision), filterKey)
  assert.deepEqual(ids(eventsForEntity(collision, filterKey)), [
    'EVT-005',
    'EVT-006',
  ])
  assert.deepEqual(ids(filterAuditEvents(collision, filters, actorName)), [
    'EVT-006',
    'EVT-005',
  ])
  assert.deepEqual(
    ids(filterEvidence(evidence, filters, eventsById, evidenceDescriptions)),
    ['EVD-001'],
  )
  assert.deepEqual(ids(eventsForEntity(collision, entityKey(supplier))), [
    'EVT-008',
  ])
  assert.equal(
    resolveEntityKey(purchase.entityId, collision.slice(0, 2)),
    filterKey,
  )
  const ambiguousKey = resolveEntityKey(purchase.entityId, collision)
  assert.deepEqual(eventsForEntity(collision, ambiguousKey), [])
})

test('accepts leap days in URL filters and ignores invalid formats and impossible dates', () => {
  const readPeriod = (de, ate) =>
    readAuditFilters(new URLSearchParams({ de, ate }), ['de', 'ate'])

  assert.deepEqual(readPeriod('2024-02-29', '2000-02-29'), {
    de: '2024-02-29',
    ate: '2000-02-29',
  })
  for (const invalid of [
    '2026-02-29',
    '1900-02-29',
    '2026-04-31',
    '2026-12-99',
    '2026-00-12',
    '0000-01-01',
    '2026-2-09',
    '2026-12-03T00:00:00Z',
    'invalid',
  ]) {
    assert.deepEqual(readPeriod(invalid, invalid), { de: '', ate: '' }, invalid)
  }

  const filters = {
    busca: '',
    ...readPeriod('2026-12-99', '2026-12-03'),
  }
  assert.equal(
    filterAuditEvents(events, filters, actorName).length,
    events.length,
  )
})

test('discards a selected event or evidence when leaving its source', () => {
  for (const [source, otherSource, kind] of [
    ['api', 'demo', 'event'],
    ['demo', 'api', 'evidence'],
  ]) {
    const selection = { source, kind, id: 'SAME-ID' }
    assert.equal(selectionForSource(selection, source), selection)

    const clearedSelection = selectionForSource(selection, otherSource)
    assert.equal(clearedSelection, null)
    assert.equal(selectionForSource(clearedSelection, source), null)
  }
})
