import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import app, { createApp } from '../../app.js'

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (server)
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
})

async function request(path, options) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  return { payload: await response.json(), status: response.status }
}

test('exposes supplier and policy listings through the API envelope', async () => {
  const suppliers = await request('/suppliers')
  const policies = await request('/policies')

  assert.equal(suppliers.status, 200)
  assert.equal(suppliers.payload.data.length, 4)
  assert.equal(policies.status, 200)
  assert.deepEqual(
    policies.payload.data.map((policy) => policy.code),
    ['R01', 'R02', 'R03', 'R04'],
  )
})

test('supports supplier CRUD and returns explicit validation errors', async () => {
  const created = await request('/suppliers', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Temporary supplier',
      category: 'Testing',
      country: 'Brasil',
      legalOwner: 'Temporary owner',
      criticality: 'medium',
    }),
  })
  assert.equal(created.status, 201)
  const supplierId = created.payload.data.id

  const updated = await request(`/suppliers/${supplierId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name: 'Updated supplier', legalOwner: '' }),
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.payload.data.name, 'Updated supplier')
  assert.equal(updated.payload.data.legalOwner, '')

  const invalid = await request('/suppliers', {
    method: 'POST',
    body: JSON.stringify({ name: 'Missing required data' }),
  })
  assert.equal(invalid.status, 400)
  assert.equal(invalid.payload.error.code, 'VALIDATION_ERROR')

  const invalidType = await request('/suppliers', {
    method: 'POST',
    body: JSON.stringify({
      name: 7,
      category: 'Testing',
      country: 'Brasil',
      criticality: 'medium',
    }),
  })
  assert.equal(invalidType.status, 400)
  assert.equal(invalidType.payload.error.code, 'VALIDATION_ERROR')

  const deleted = await request(`/suppliers/${supplierId}`, {
    method: 'DELETE',
  })
  assert.equal(deleted.status, 200)
})

test('records assessments and computes risk paths and cycles', async () => {
  const assessment = await request('/suppliers/SUP-003/security-assessments', {
    method: 'POST',
    body: JSON.stringify({
      assessedAt: '2026-12-01T12:00:00.000Z',
      expiresAt: '2027-12-01T12:00:00.000Z',
      criteria: {
        informationSecurityPolicy: true,
        accessControl: true,
        incidentManagement: true,
        supplierChainSecurity: true,
        vulnerabilityManagement: true,
      },
    }),
  })
  assert.equal(assessment.status, 201)
  assert.equal(assessment.payload.data.riskLevel, 'low')

  const analysis = await request('/suppliers/SUP-001/dependency-analysis')
  assert.equal(analysis.status, 200)
  assert.ok(
    analysis.payload.data.riskFindings.some(
      (finding) =>
        finding.riskSupplierId === 'SUP-002' &&
        finding.path.join('>') === 'SUP-001>SUP-002',
    ),
  )

  const dependency = await request('/suppliers/SUP-003/dependencies', {
    method: 'POST',
    body: JSON.stringify({ relatedSupplierId: 'SUP-001' }),
  })
  assert.equal(dependency.status, 201)
  const cyclicAnalysis = await request('/suppliers/SUP-001/dependency-analysis')
  assert.ok(cyclicAnalysis.payload.data.cycles.length > 0)
})

test('mantém envelopes oficiais em erros 400, 404 e 409', async () => {
  const invalid = await request('/suppliers/%20SUP-001')
  assert.equal(invalid.status, 400)
  assert.equal(invalid.payload.error.code, 'VALIDATION_ERROR')

  const missing = await request('/suppliers/SUP-NOT-FOUND')
  assert.equal(missing.status, 404)
  assert.equal(missing.payload.error.code, 'NOT_FOUND')

  const duplicate = await request('/suppliers/SUP-001/dependencies', {
    method: 'POST',
    body: JSON.stringify({ relatedSupplierId: 'SUP-002' }),
  })
  assert.equal(duplicate.status, 409)
  assert.equal(duplicate.payload.error.code, 'CONFLICT')
})

test('falha inesperada usa HTTP 500 sem expor detalhes internos', async () => {
  const isolated = createApp({
    supplierService: {
      listSuppliers: async () => {
        throw new Error('private database details')
      },
    },
  })
  const localServer = isolated.listen(0, '127.0.0.1')
  try {
    await new Promise((resolve) => localServer.once('listening', resolve))
    const response = await fetch(
      `http://127.0.0.1:${localServer.address().port}/api/suppliers`,
    )
    const payload = await response.json()
    assert.equal(response.status, 500)
    assert.equal(payload.error.code, 'INTERNAL_ERROR')
    assert.equal(
      JSON.stringify(payload).includes('private database details'),
      false,
    )
  } finally {
    await new Promise((resolve, reject) =>
      localServer.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
