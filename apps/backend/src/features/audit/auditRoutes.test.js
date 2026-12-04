import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { createApp } from '../../app.js'

let server
let apiBaseUrl
let receivedFilters
let serviceUnavailable = false

before(async () => {
  const auditService = {
    async listAuditEvents(filters) {
      receivedFilters = filters
      if (serviceUnavailable) {
        const error = new Error('Persistence is not configured.')
        error.code = 'SUPABASE_UNAVAILABLE'
        throw error
      }
      return [
        {
          id: 'EVT-001',
          sequenceNumber: 1,
          previousEventId: null,
          entityType: 'purchase_order',
          entityId: 'PO-1042',
          eventType: 'purchase_created',
          actorId: 'USR-018',
          relatedPolicyCode: null,
          correlationId: null,
          details: null,
          evidenceData: null,
          createdAt: '2026-12-04T10:00:00.000Z',
        },
      ]
    },
  }
  const app = createApp({ auditService })
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  apiBaseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test('GET /audit-events returns the documented success envelope', async () => {
  const response = await fetch(
    `${apiBaseUrl}/audit-events?purchaseId=PO-1042&order=desc`,
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    data: [
      {
        id: 'EVT-001',
        sequenceNumber: 1,
        previousEventId: null,
        entityType: 'purchase_order',
        entityId: 'PO-1042',
        eventType: 'purchase_created',
        actorId: 'USR-018',
        relatedPolicyCode: null,
        correlationId: null,
        details: null,
        evidenceData: null,
        createdAt: '2026-12-04T10:00:00.000Z',
      },
    ],
  })
  assert.deepEqual(receivedFilters, {
    purchaseId: 'PO-1042',
    supplierId: undefined,
    order: 'desc',
  })
})

test('GET /audit-events rejects unsupported and repeated query parameters', async () => {
  for (const search of [
    '?unknown=value',
    '?order=asc&order=desc',
    '?purchaseId=',
  ]) {
    const response = await fetch(`${apiBaseUrl}/audit-events${search}`)
    assert.equal(response.status, 400)
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR')
  }
})

test('GET /audit-events surfaces missing Supabase configuration as 503', async () => {
  serviceUnavailable = true
  const response = await fetch(`${apiBaseUrl}/audit-events`)
  serviceUnavailable = false

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    error: {
      code: 'SUPABASE_UNAVAILABLE',
      message: 'The persistence service is not configured.',
    },
  })
})
