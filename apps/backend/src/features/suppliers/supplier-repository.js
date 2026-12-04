import { createApiError } from '../../shared/http/apiResponses.js'

const seedSuppliers = [
  {
    id: 'SUP-001',
    name: 'Nuvem Segura Tecnologia',
    category: 'Cloud services',
    country: 'Brasil',
    legalOwner: 'Nuvem Segura S.A.',
    criticality: 'critical',
    reviewStatus: 'Under review',
    dependencies: ['SUP-002', 'SUP-003'],
    assessments: [
      {
        id: 'SUP-001-ASM-1',
        assessorId: 'USR-018',
        assessedAt: '2025-11-20T12:00:00.000Z',
        expiresAt: '2026-11-20T12:00:00.000Z',
        criteria: {
          informationSecurityPolicy: true,
          accessControl: true,
          incidentManagement: true,
          supplierChainSecurity: true,
          vulnerabilityManagement: false,
        },
        score: 80,
        riskLevel: 'low',
      },
    ],
  },
  {
    id: 'SUP-002',
    name: 'DataBridge Processamento',
    category: 'Data processing',
    country: 'Brasil',
    legalOwner: 'DataBridge Ltda.',
    criticality: 'high',
    reviewStatus: 'Under review',
    dependencies: ['SUP-004'],
    assessments: [
      {
        id: 'SUP-002-ASM-1',
        assessorId: 'USR-018',
        assessedAt: '2026-10-10T12:00:00.000Z',
        expiresAt: '2027-10-10T12:00:00.000Z',
        criteria: {
          informationSecurityPolicy: true,
          accessControl: false,
          incidentManagement: true,
          supplierChainSecurity: false,
          vulnerabilityManagement: false,
        },
        score: 40,
        riskLevel: 'high',
      },
    ],
  },
  {
    id: 'SUP-003',
    name: 'Identidade Clara',
    category: 'Identity services',
    country: 'Portugal',
    legalOwner: 'Identidade Clara Europe Lda.',
    criticality: 'critical',
    reviewStatus: 'Pending',
    dependencies: [],
    assessments: [],
  },
  {
    id: 'SUP-004',
    name: 'Logística Digital',
    category: 'Infrastructure',
    country: 'Brasil',
    legalOwner: 'Logística Digital S.A.',
    criticality: 'medium',
    reviewStatus: 'Reviewed',
    dependencies: ['SUP-003'],
    assessments: [
      {
        id: 'SUP-004-ASM-1',
        assessorId: 'USR-019',
        assessedAt: '2026-09-10T12:00:00.000Z',
        expiresAt: '2027-09-10T12:00:00.000Z',
        criteria: {
          informationSecurityPolicy: true,
          accessControl: true,
          incidentManagement: false,
          supplierChainSecurity: true,
          vulnerabilityManagement: false,
        },
        score: 60,
        riskLevel: 'medium',
      },
    ],
  },
]

function clone(value) {
  return structuredClone(value)
}

function createSupplierRepository(initialSuppliers = seedSuppliers) {
  const suppliers = new Map(
    initialSuppliers.map((supplier) => [supplier.id, clone(supplier)]),
  )

  function listSuppliers() {
    return [...suppliers.values()].map(clone)
  }

  function getSupplier(supplierId) {
    const supplier = suppliers.get(supplierId)
    return supplier ? clone(supplier) : null
  }

  function saveSupplier(supplier, { createOnly = false } = {}) {
    if (createOnly && suppliers.has(supplier.id)) {
      throw createApiError('CONFLICT', 'Supplier ID already exists.')
    }
    suppliers.set(supplier.id, clone(supplier))
    return clone(supplier)
  }

  function deleteSupplier(supplierId) {
    return suppliers.delete(supplierId)
  }

  function getNextSupplierId() {
    const numericIds = [...suppliers.keys()]
      .map((id) => /^SUP-(\d+)$/.exec(id))
      .filter(Boolean)
      .map((match) => Number(match[1]))
      .filter(Number.isSafeInteger)
    const nextNumber = Math.max(0, ...numericIds) + 1
    return `SUP-${String(nextNumber).padStart(3, '0')}`
  }

  return {
    deleteSupplier,
    getNextSupplierId,
    getSupplier,
    listSuppliers,
    saveSupplier,
  }
}

export { createSupplierRepository }
