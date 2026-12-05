// Fictional presentation data; uses only the existing in-memory services.
import { createDemoServices } from '../demoServices.js'
import { createSupplierRepository } from '../features/suppliers/index.js'
const suppliers = [
  ['nexora', 'Nexora Cloud', 'Cloud computing', 'critical', 5, 'current'],
  [
    'datashield',
    'DataShield',
    'Information security',
    'critical',
    2,
    'expired',
  ],
  ['vertex', 'Vertex Networks', 'Network connectivity', 'high', 3, 'current'],
  [
    'corestack',
    'CoreStack',
    'Technology infrastructure',
    'critical',
    null,
    'missing',
  ],
  ['lumina', 'Lumina Systems', 'Software development', 'medium', 5, 'current'],
  ['atlas', 'Atlas Hardware', 'Technology equipment', 'high', 3, 'expired'],
  [
    'synapse',
    'Synapse Digital',
    'Enterprise integrations',
    'high',
    2,
    'current',
  ],
  ['prime', 'Prime Office', 'Corporate supplies', 'low', 5, 'current'],
]

const dependencies = [
  ['nexora', 'vertex'],
  ['nexora', 'synapse'],
  ['vertex', 'datashield'],
  ['vertex', 'atlas'],
  ['synapse', 'atlas'],
  ['datashield', 'corestack'],
  ['atlas', 'corestack'],
  ['atlas', 'lumina'],
  ['corestack', 'nexora'],
]

const purchases = [
  [
    'r01-live',
    'Contratação anual de infraestrutura cloud — R01',
    'nexora',
    4800000,
    'approved',
    'USR-002',
  ],
  [
    'r02-live',
    'Licenciamento de ferramentas de segurança — R02',
    'datashield',
    1850000,
    'pending',
    'USR-004',
  ],
  [
    'servers',
    'Modernização da infraestrutura de servidores',
    'corestack',
    9200000,
    'pending',
    'USR-002',
  ],
  [
    'switches',
    'Aquisição de switches corporativos',
    'vertex',
    2480000,
    'approved',
    'USR-002',
  ],
  [
    'licenses',
    'Renovação de licenças de software',
    'lumina',
    1260000,
    'approved',
    'USR-002',
  ],
  [
    'notebooks',
    'Aquisição de notebooks corporativos',
    'atlas',
    3600000,
    'pending',
    'USR-002',
  ],
  [
    'erp',
    'Integração de sistemas ERP',
    'synapse',
    2750000,
    'rejected',
    'USR-002',
  ],
  [
    'office',
    'Aquisição de suprimentos administrativos',
    'prime',
    320000,
    'approved',
    'USR-002',
  ],
  [
    'monitoring',
    'Implementação de solução de monitoramento',
    'datashield',
    1590000,
    'pending',
    'USR-004',
  ],
  [
    'storage',
    'Expansão de capacidade de armazenamento',
    'corestack',
    6500000,
    'rejected',
    'USR-002',
  ],
  [
    'network',
    'Atualização da infraestrutura de rede',
    'vertex',
    3240000,
    'reapproval',
    'USR-002',
    3100000,
  ],
  [
    'module',
    'Desenvolvimento de módulo corporativo',
    'lumina',
    2170000,
    'reapproval',
    'USR-002',
    2050000,
  ],
]

function daysFrom(now, days) {
  return new Date(now.getTime() + days * 86400000).toISOString()
}

function criteriaWithPassCount(count) {
  return Object.fromEntries(
    [
      'informationSecurityPolicy',
      'accessControl',
      'incidentManagement',
      'supplierChainSecurity',
      'vulnerabilityManagement',
    ].map((criterion, index) => [criterion, index < count]),
  )
}

/** Populate one fresh in-memory composition. Never pass external repositories. */
async function initializeDemoScenarios(
  { purchaseService, supplierService, alertsService, auditService },
  { now = new Date() } = {},
) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('A valid presentation clock is required.')
  }
  if (
    !purchaseService?.listPurchases ||
    !purchaseService?.createPurchase ||
    !supplierService?.listSuppliers ||
    !supplierService?.createSupplier
  ) {
    throw new TypeError('Existing purchase and supplier services are required.')
  }
  if (
    (await supplierService.listSuppliers()).length ||
    (await purchaseService.listPurchases()).length
  ) {
    throw new Error(
      'Presentation services must start empty; create a fresh in-memory composition.',
    )
  }

  const supplierIds = {}
  for (const [
    key,
    name,
    category,
    criticality,
    score,
    assessmentState,
  ] of suppliers) {
    const supplier = await supplierService.createSupplier({
      name,
      category,
      country: 'Brasil',
      legalOwner: `${name} Ltda.`,
      criticality,
    })
    supplierIds[key] = supplier.id
    if (assessmentState !== 'missing') {
      await supplierService.recordSecurityAssessment({
        supplierId: supplier.id,
        assessorId: 'USR-001',
        assessedAt: daysFrom(now, assessmentState === 'expired' ? -400 : -30),
        expiresAt: daysFrom(now, assessmentState === 'expired' ? -1 : 335),
        criteria: criteriaWithPassCount(score),
      })
    }
  }
  for (const [from, to] of dependencies) {
    await supplierService.addDependency({
      supplierId: supplierIds[from],
      relatedSupplierId: supplierIds[to],
    })
  }

  const purchaseIds = {}
  for (const [
    key,
    description,
    supplierKey,
    amountCents,
    state,
    requesterId,
    initialAmountCents,
  ] of purchases) {
    const purchase = await purchaseService.createPurchase({
      requesterId,
      supplierId: supplierIds[supplierKey],
      amountCents: initialAmountCents ?? amountCents,
      description,
      businessJustification: `Necessidade operacional de ${description.toLowerCase()}.`,
    })
    purchaseIds[key] = purchase.id
    if (state === 'approved' || state === 'reapproval') {
      await purchaseService.approvePurchase({
        purchaseId: purchase.id,
        actorId: 'USR-003',
      })
    }
    if (state === 'reapproval') {
      await purchaseService.changePurchaseAmount({
        purchaseId: purchase.id,
        actorId: requesterId,
        amountCents,
      })
    }
    if (state === 'rejected') {
      await purchaseService.rejectPurchase({
        purchaseId: purchase.id,
        actorId: 'USR-003',
        reason: 'Escopo e prioridade não confirmados para esta contratação.',
      })
    }
  }

  // Historical R02, separate from the purchase reserved for the live demo.
  try {
    await purchaseService.approvePurchase({
      purchaseId: purchaseIds.monitoring,
      actorId: 'USR-004',
    })
    throw new Error('R02 did not block the historical self-approval attempt.')
  } catch (error) {
    if (error.code !== 'SELF_APPROVAL_FORBIDDEN') throw error
  }

  // Link the actual governance records through Audit's public contract.
  const alerts = await alertsService.listAlerts()
  const events = await auditService.listAuditEvents()
  for (const alert of alerts) {
    const event = events.find(
      (candidate) =>
        candidate.entityId === alert.subjectId &&
        candidate.relatedPolicyCode === alert.policyCode &&
        candidate.evidenceData?.alertId === alert.id,
    )
    if (!event) {
      throw new Error(`No audit event corresponds to alert ${alert.id}.`)
    }
    await auditService.createEvidence({
      alertId: alert.id,
      auditEventId: event.id,
      title: `Ocorrência demonstrativa ${alert.policyCode}`,
    })
  }
  return { supplierIds, purchaseIds }
}

/** Create and populate a new integrated, memory-only presentation session. */
export async function createSeededDemoServices({
  now = new Date(),
  clock,
} = {}) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('A valid presentation clock is required.')
  }
  if (clock !== undefined && typeof clock !== 'function') {
    throw new TypeError('The operational clock must be a function.')
  }
  const startedAt = Date.now()
  const operationalClock =
    clock ?? (() => new Date(now.getTime() + Date.now() - startedAt))
  const services = createDemoServices({
    supplierRepository: createSupplierRepository([]),
    supplierClock: operationalClock,
  })
  const ids = await initializeDemoScenarios(services, { now })
  return { services, ids }
}
