import assert from 'node:assert/strict'
import test from 'node:test'
import { createSupplierRepository } from './supplier-repository.js'
import { createSupplierService, findRiskPaths } from './supplier-service.js'

const now = new Date('2026-12-03T12:00:00.000Z')

function createService(initialSuppliers = []) {
  return createSupplierService(createSupplierRepository(initialSuppliers), {
    clock: () => now,
  })
}

const supplierInput = {
  name: 'Parallel supplier',
  category: 'Cloud',
  country: 'Brasil',
  criticality: 'medium',
}

function createAsyncService() {
  const repository = createSupplierRepository([])
  for (const method of [
    'getNextSupplierId',
    'listSuppliers',
    'getSupplier',
    'saveSupplier',
    'deleteSupplier',
  ]) {
    const original = repository[method]
    repository[method] = async (...args) => {
      await new Promise((resolve) => setImmediate(resolve))
      return original(...args)
    }
  }
  return {
    repository,
    service: createSupplierService(repository, { clock: () => now }),
  }
}

test('repository recusa cadastro com identificador duplicado', async () => {
  const { repository } = createAsyncService()
  await repository.saveSupplier({ id: 'SUP-001' }, { createOnly: true })
  await assert.rejects(
    repository.saveSupplier({ id: 'SUP-001' }, { createOnly: true }),
    { code: 'CONFLICT', statusCode: 409 },
  )
})

test('avaliações concorrentes recebem IDs distintos no repository assíncrono', async () => {
  const { service } = createAsyncService()
  const supplier = await service.createSupplier(supplierInput)
  const assessmentInput = {
    supplierId: supplier.id,
    assessedAt: '2026-12-01T12:00:00.000Z',
    expiresAt: '2027-12-01T12:00:00.000Z',
    criteria: Object.fromEntries(
      [
        'informationSecurityPolicy',
        'accessControl',
        'incidentManagement',
        'supplierChainSecurity',
        'vulnerabilityManagement',
      ].map((criterion) => [criterion, true]),
    ),
  }
  await Promise.all([
    service.recordSecurityAssessment(assessmentInput),
    service.recordSecurityAssessment(assessmentInput),
  ])
  const assessments = (await service.getSupplier({ supplierId: supplier.id }))
    .assessments
  assert.equal(assessments.length, 2)
  assert.equal(new Set(assessments.map((item) => item.id)).size, 2)
})

test('atualizações concorrentes de campos distintos são preservadas', async () => {
  const { service } = createAsyncService()
  const supplier = await service.createSupplier(supplierInput)
  await Promise.all([
    service.updateSupplier({ supplierId: supplier.id, name: 'Novo nome' }),
    service.updateSupplier({ supplierId: supplier.id, country: 'Portugal' }),
  ])
  const updated = await service.getSupplier({ supplierId: supplier.id })
  assert.equal(updated.name, 'Novo nome')
  assert.equal(updated.country, 'Portugal')
})

test('exclusão e inclusão concorrentes não deixam dependências órfãs', async () => {
  const { service } = createAsyncService()
  const [root, target] = await Promise.all([
    service.createSupplier({ ...supplierInput, name: 'Root' }),
    service.createSupplier({ ...supplierInput, name: 'Target' }),
  ])
  assert.notEqual(root.id, target.id)
  const results = await Promise.allSettled([
    service.addDependency({
      supplierId: root.id,
      relatedSupplierId: target.id,
    }),
    service.deleteSupplier({ supplierId: target.id }),
  ])
  assert.deepEqual(
    results.map((result) => result.status),
    ['fulfilled', 'rejected'],
  )
  assert.equal(results[1].reason.code, 'CONFLICT')
  assert.ok(await service.getSupplier({ supplierId: target.id }))
  assert.deepEqual(
    (await service.getSupplier({ supplierId: root.id })).dependencies,
    [target.id],
  )
})

test('exclusão anterior à inclusão rejeita vínculo ao fornecedor removido', async () => {
  const { service } = createAsyncService()
  const root = await service.createSupplier({ ...supplierInput, name: 'Root' })
  const target = await service.createSupplier({
    ...supplierInput,
    name: 'Target',
  })
  const results = await Promise.allSettled([
    service.deleteSupplier({ supplierId: target.id }),
    service.addDependency({
      supplierId: root.id,
      relatedSupplierId: target.id,
    }),
  ])
  assert.deepEqual(
    results.map((result) => result.status),
    ['fulfilled', 'rejected'],
  )
  assert.equal(results[1].reason.code, 'NOT_FOUND')
  assert.deepEqual(
    (await service.getSupplier({ supplierId: root.id })).dependencies,
    [],
  )
})

test('entradas ausentes e tipos inválidos retornam VALIDATION_ERROR', async () => {
  const { service } = createAsyncService()
  const supplier = await service.createSupplier(supplierInput)
  for (const invoke of [
    () => service.getSupplier(),
    () => service.getSupplier({ supplierId: null }),
    () => service.updateSupplier(),
    () => service.deleteSupplier(),
    () => service.addDependency(),
    () => service.removeDependency(),
    () => service.recordSecurityAssessment(),
    () => service.analyzeSupplierDependencies(),
    () => service.runSupplierRiskChecks(),
    () => service.getSupplier({ supplierId: ` ${supplier.id}` }),
    ...[{ assessedAt: true }, { expiresAt: {} }, { assessorId: 42 }].map(
      (invalid) => () =>
        service.recordSecurityAssessment({
          supplierId: supplier.id,
          assessedAt: '2026-12-01T12:00:00.000Z',
          expiresAt: '2027-12-01T12:00:00.000Z',
          criteria: {},
          ...invalid,
        }),
    ),
  ]) {
    await assert.rejects(invoke(), {
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    })
  }
})

test('serializa cadastros concorrentes e preserva IDs únicos', async () => {
  const service = createService()
  const created = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      service.createSupplier({ ...supplierInput, name: `Supplier ${index}` }),
    ),
  )
  assert.equal(new Set(created.map((supplier) => supplier.id)).size, 10)
  assert.equal((await service.listSuppliers()).length, 10)
})

test('serializa alterações concorrentes sem perder dependências', async () => {
  const service = createService()
  const [root, one, two] = await Promise.all([
    service.createSupplier({ ...supplierInput, name: 'Root' }),
    service.createSupplier({ ...supplierInput, name: 'One' }),
    service.createSupplier({ ...supplierInput, name: 'Two' }),
  ])
  const results = await Promise.allSettled([
    service.addDependency({ supplierId: root.id, relatedSupplierId: one.id }),
    service.addDependency({ supplierId: root.id, relatedSupplierId: two.id }),
    service.addDependency({ supplierId: root.id, relatedSupplierId: one.id }),
  ])
  assert.deepEqual(
    results.map((result) => result.status),
    ['fulfilled', 'fulfilled', 'rejected'],
  )
  assert.equal(results[2].reason.code, 'CONFLICT')
  assert.deepEqual(
    (await service.getSupplier({ supplierId: root.id })).dependencies,
    [one.id, two.id],
  )
  const recovered = await service.updateSupplier({
    supplierId: root.id,
    name: 'Recovered',
  })
  assert.equal(recovered.name, 'Recovered')
})

test('finds direct and indirect risks and records each evidence path once', () => {
  const result = findRiskPaths({
    rootSupplierId: 'A',
    suppliers: [
      { id: 'A', riskLevel: 'low' },
      { id: 'B', riskLevel: 'medium' },
      { id: 'C', riskLevel: 'high' },
      { id: 'D', riskLevel: 'low' },
    ],
    dependencies: { A: ['B', 'D'], B: ['C'], C: [], D: ['C'] },
    riskySupplierIds: new Set(['B', 'C']),
  })

  assert.deepEqual(result.riskFindings, [
    { riskSupplierId: 'B', riskLevel: 'medium', path: ['A', 'B'] },
    { riskSupplierId: 'C', riskLevel: 'high', path: ['A', 'B', 'C'] },
  ])
  assert.deepEqual(result.cycles, [])
})

test('detects reachable dependency cycles without looping', () => {
  const result = findRiskPaths({
    rootSupplierId: 'A',
    suppliers: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
    dependencies: { A: ['B'], B: ['C'], C: ['A'] },
    riskySupplierIds: new Set(),
  })

  assert.deepEqual(result.cycles, [['A', 'B', 'C', 'A']])
})

test('DFS acadêmica: isolado, autoaresta, convergência e cadeia sem risco', () => {
  const suppliers = ['A', 'B', 'C', 'D'].map((id) => ({
    id,
    riskLevel: 'high',
  }))
  const isolated = findRiskPaths({
    rootSupplierId: 'A',
    suppliers,
    dependencies: {},
    riskySupplierIds: new Set(),
  })
  const selfEdge = findRiskPaths({
    rootSupplierId: 'A',
    suppliers,
    dependencies: { A: ['A'] },
    riskySupplierIds: new Set(),
  })
  const convergence = findRiskPaths({
    rootSupplierId: 'A',
    suppliers,
    dependencies: { A: ['B', 'C'], B: ['D'], C: ['D'] },
    riskySupplierIds: new Set(['D']),
  })
  console.assert(
    isolated.riskFindings.length === 0 && isolated.cycles.length === 0,
  )
  console.assert(selfEdge.cycles.length === 1)
  console.assert(convergence.riskFindings.length === 1)
  assert.deepEqual(isolated, { riskFindings: [], cycles: [] })
  assert.deepEqual(selfEdge.cycles, [['A', 'A']])
  assert.deepEqual(convergence.riskFindings[0].path, ['A', 'B', 'D'])
})

test('identificador de memória ignora IDs fora do padrão sem gerar NaN', () => {
  const repository = createSupplierRepository([
    { id: 'CUSTOM-ID' },
    { id: 'SUP-009' },
    { id: 'SUP-xyz' },
  ])
  assert.equal(repository.getNextSupplierId(), 'SUP-010')
})

test('recusa exclusão de fornecedor referenciado por compras', async () => {
  const repository = createSupplierRepository()
  const service = createSupplierService(repository, {
    hasPurchaseForSupplier: async (id) => id === 'SUP-001',
  })
  await assert.rejects(service.deleteSupplier({ supplierId: 'SUP-001' }), {
    code: 'CONFLICT',
    statusCode: 409,
  })
  assert.ok(repository.getSupplier('SUP-001'))
})

test('returns R03 for critical suppliers without a current assessment', async () => {
  const service = createService([
    {
      id: 'SUP-001',
      name: 'Critical vendor',
      category: 'Cloud',
      country: 'Brasil',
      criticality: 'critical',
      dependencies: [],
      assessments: [],
    },
  ])

  const result = await service.runSupplierRiskChecks({ supplierId: 'SUP-001' })
  assert.equal(result.findings[0].policyCode, 'R03')
})

test('records an assessment score and classifies risk from five criteria', async () => {
  const service = createService([
    {
      id: 'SUP-001',
      name: 'Vendor',
      category: 'Cloud',
      country: 'Brasil',
      criticality: 'high',
      dependencies: [],
      assessments: [],
    },
  ])
  const supplier = await service.recordSecurityAssessment({
    supplierId: 'SUP-001',
    assessedAt: '2026-12-01T12:00:00.000Z',
    expiresAt: '2027-12-01T12:00:00.000Z',
    criteria: {
      informationSecurityPolicy: true,
      accessControl: true,
      incidentManagement: false,
      supplierChainSecurity: false,
      vulnerabilityManagement: false,
    },
  })

  assert.equal(supplier.riskLevel, 'high')
  assert.equal(supplier.assessment.score, 40)
})

test('rejects invalid assessment input and self-dependency', async () => {
  const service = createService([
    {
      id: 'SUP-001',
      name: 'Vendor',
      category: 'Cloud',
      country: 'Brasil',
      criticality: 'high',
      dependencies: [],
      assessments: [],
    },
  ])

  await assert.rejects(
    () =>
      service.recordSecurityAssessment({
        supplierId: 'SUP-001',
        assessedAt: '2026-12-02',
        expiresAt: '2026-12-01',
        criteria: {},
      }),
    { code: 'VALIDATION_ERROR' },
  )
  await assert.rejects(
    () =>
      service.recordSecurityAssessment({
        supplierId: 'SUP-001',
        assessedAt: '2027-01-01T12:00:00.000Z',
        expiresAt: '2027-12-01T12:00:00.000Z',
        criteria: {
          informationSecurityPolicy: true,
          accessControl: true,
          incidentManagement: true,
          supplierChainSecurity: true,
          vulnerabilityManagement: true,
        },
      }),
    { code: 'VALIDATION_ERROR' },
  )
  await assert.rejects(
    () =>
      service.addDependency({
        supplierId: 'SUP-001',
        relatedSupplierId: 'SUP-001',
      }),
    { code: 'VALIDATION_ERROR' },
  )
})
