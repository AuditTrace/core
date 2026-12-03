import assert from 'node:assert/strict'
import test from 'node:test'
import { createSupplierRepository } from '../src/features/suppliers/supplier-repository.js'
import {
  createSupplierService,
  findRiskPaths,
} from '../src/features/suppliers/supplier-service.js'

const now = new Date('2026-12-03T12:00:00.000Z')

function createService(initialSuppliers = []) {
  return createSupplierService(createSupplierRepository(initialSuppliers), {
    clock: () => now,
  })
}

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

test('returns R03 for critical suppliers without a current assessment', () => {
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

  assert.equal(
    service.runSupplierRiskChecks({ supplierId: 'SUP-001' }).findings[0]
      .policyCode,
    'R03',
  )
})

test('records an assessment score and classifies risk from five criteria', () => {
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
  const supplier = service.recordSecurityAssessment({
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

test('rejects invalid assessment input and self-dependency', () => {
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

  assert.throws(
    () =>
      service.recordSecurityAssessment({
        supplierId: 'SUP-001',
        assessedAt: '2026-12-02',
        expiresAt: '2026-12-01',
        criteria: {},
      }),
    { code: 'VALIDATION_ERROR' },
  )
  assert.throws(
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
  assert.throws(
    () =>
      service.addDependency({
        supplierId: 'SUP-001',
        relatedSupplierId: 'SUP-001',
      }),
    { code: 'VALIDATION_ERROR' },
  )
})
