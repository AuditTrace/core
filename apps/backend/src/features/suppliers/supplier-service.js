const SECURITY_CRITERIA = [
  'informationSecurityPolicy',
  'accessControl',
  'incidentManagement',
  'supplierChainSecurity',
  'vulnerabilityManagement',
]

const policies = [
  {
    code: 'R01',
    name: 'Revalidação de compras alteradas',
    description:
      'Alterações no valor de uma compra aprovada exigem revalidação da aprovação.',
    iso27001Reference: 'Política interna',
    active: true,
  },
  {
    code: 'R02',
    name: 'Segregação de funções',
    description:
      'O solicitante não pode aprovar a própria compra; a tentativa é registrada.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.3',
    active: true,
  },
  {
    code: 'R03',
    name: 'Avaliação de segurança de fornecedores críticos',
    description:
      'Identifica fornecedores críticos sem avaliação de segurança atual.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.19',
    active: true,
  },
  {
    code: 'R04',
    name: 'Risco na cadeia de fornecimento',
    description:
      'Identifica riscos diretos e indiretos percorrendo dependências de fornecedores.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.21',
    active: true,
  },
]

function createDomainError(code, message, status = 400, details = []) {
  const error = new Error(message)
  error.code = code
  error.status = status
  error.details = details
  return error
}

function getAssessmentStatus(supplier, now = new Date()) {
  const assessments = supplier.assessments
    .slice()
    .sort(
      (left, right) => new Date(right.assessedAt) - new Date(left.assessedAt),
    )
  const assessment = assessments.find((item) => new Date(item.expiresAt) >= now)

  if (assessment) {
    return { assessment, status: 'current' }
  }

  return {
    assessment: assessments[0] ?? null,
    status: supplier.assessments.length ? 'expired' : 'missing',
  }
}

function classifyRisk(score) {
  if (score >= 80) return 'low'
  if (score >= 50) return 'medium'
  return 'high'
}

function getSupplierRisk(supplier, now = new Date()) {
  const { assessment, status } = getAssessmentStatus(supplier, now)
  return {
    assessment,
    assessmentStatus: status,
    riskLevel: status === 'current' ? assessment.riskLevel : 'unassessed',
  }
}

function findRiskPaths({
  rootSupplierId,
  suppliers,
  dependencies,
  riskySupplierIds,
}) {
  const supplierIds = new Set(suppliers.map((supplier) => supplier.id))
  const suppliersById = new Map(
    suppliers.map((supplier) => [supplier.id, supplier]),
  )
  const adjacency = new Map(
    suppliers.map((supplier) => [supplier.id, dependencies[supplier.id] ?? []]),
  )
  const riskFindings = []
  const cycles = []
  const findingsById = new Set()
  const explored = new Set()
  const activePath = []
  const activeIndexes = new Map()
  const cycleEdges = new Set()

  function visit(supplierId) {
    explored.add(supplierId)
    activeIndexes.set(supplierId, activePath.length)
    activePath.push(supplierId)

    if (
      supplierId !== rootSupplierId &&
      riskySupplierIds.has(supplierId) &&
      !findingsById.has(supplierId)
    ) {
      const supplier = suppliersById.get(supplierId)
      riskFindings.push({
        riskSupplierId: supplierId,
        riskLevel: supplier.riskLevel,
        path: [...activePath],
      })
      findingsById.add(supplierId)
    }

    for (const relatedId of adjacency.get(supplierId) ?? []) {
      if (!supplierIds.has(relatedId)) continue

      if (activeIndexes.has(relatedId)) {
        const cycle = [
          ...activePath.slice(activeIndexes.get(relatedId)),
          relatedId,
        ]
        const cycleEdge = `${supplierId}>${relatedId}`
        if (!cycleEdges.has(cycleEdge)) {
          cycles.push(cycle)
          cycleEdges.add(cycleEdge)
        }
        continue
      }

      if (!explored.has(relatedId)) visit(relatedId)
    }

    activePath.pop()
    activeIndexes.delete(supplierId)
  }

  if (supplierIds.has(rootSupplierId)) visit(rootSupplierId)
  return { riskFindings, cycles }
}

function createSupplierService(
  repository,
  { clock = () => new Date(), hasPurchaseForSupplier } = {},
) {
  function enrichSupplier(supplier) {
    if (!supplier) return null
    const risk = getSupplierRisk(supplier, clock())
    return { ...supplier, ...risk }
  }

  async function listSuppliers() {
    return (await repository.listSuppliers()).map(enrichSupplier)
  }

  async function getSupplier({ supplierId }) {
    const supplier = await repository.getSupplier(supplierId)
    if (!supplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    return enrichSupplier(supplier)
  }

  async function createSupplier(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Supplier data must be an object.',
      )
    }
    const requiredFields = ['name', 'category', 'country']
    if (
      requiredFields.some(
        (field) =>
          typeof input[field] !== 'string' || input[field].trim().length === 0,
      )
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Name, category and country are required.',
      )
    }
    if (
      input.legalOwner !== undefined &&
      typeof input.legalOwner !== 'string'
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Legal owner must be a string.',
      )
    }
    if (!['critical', 'high', 'medium', 'low'].includes(input.criticality)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Criticality must be critical, high, medium or low.',
      )
    }

    const supplier = {
      id: await repository.getNextSupplierId(),
      name: input.name.trim(),
      category: input.category.trim(),
      country: input.country.trim(),
      legalOwner: input.legalOwner?.trim() ?? '',
      criticality: input.criticality,
      reviewStatus: 'Pending',
      dependencies: [],
      assessments: [],
    }
    return enrichSupplier(await repository.saveSupplier(supplier))
  }

  async function updateSupplier({ supplierId, ...input }) {
    const supplier = await repository.getSupplier(supplierId)
    if (!supplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    const fields = ['name', 'category', 'country', 'legalOwner']
    for (const field of fields) {
      if (field in input) {
        const canBeEmpty = field === 'legalOwner'
        if (
          typeof input[field] !== 'string' ||
          (!canBeEmpty && !input[field].trim())
        ) {
          throw createDomainError(
            'VALIDATION_ERROR',
            `${field} must be ${canBeEmpty ? 'a string' : 'a non-empty string'}.`,
          )
        }
        supplier[field] = input[field].trim()
      }
    }
    if ('criticality' in input) {
      if (!['critical', 'high', 'medium', 'low'].includes(input.criticality)) {
        throw createDomainError('VALIDATION_ERROR', 'Invalid criticality.')
      }
      supplier.criticality = input.criticality
    }

    return enrichSupplier(await repository.saveSupplier(supplier))
  }

  async function deleteSupplier({ supplierId }) {
    const supplier = await repository.getSupplier(supplierId)
    if (!supplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    if (hasPurchaseForSupplier && (await hasPurchaseForSupplier(supplierId))) {
      throw createDomainError(
        'CONFLICT',
        'Supplier is referenced by purchase orders.',
        409,
      )
    }
    const hasDependants = (await repository.listSuppliers()).some((item) =>
      item.dependencies.includes(supplierId),
    )
    if (hasDependants) {
      throw createDomainError(
        'CONFLICT',
        'Remove incoming dependency relationships before deleting this supplier.',
        409,
      )
    }
    await repository.deleteSupplier(supplierId)
    return { supplierId }
  }

  async function recordSecurityAssessment({
    supplierId,
    assessorId = '',
    assessedAt,
    expiresAt,
    criteria,
  }) {
    const supplier = await repository.getSupplier(supplierId)
    if (!supplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    const assessedDate = new Date(assessedAt)
    const expiryDate = new Date(expiresAt)
    if (
      !assessedAt ||
      !expiresAt ||
      Number.isNaN(assessedDate.getTime()) ||
      Number.isNaN(expiryDate.getTime()) ||
      assessedDate > clock() ||
      expiryDate <= assessedDate
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'Assessment dates are invalid; expiry must follow the assessment date.',
      )
    }
    if (
      !criteria ||
      SECURITY_CRITERIA.some(
        (criterion) => typeof criteria[criterion] !== 'boolean',
      )
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'A true or false response is required for every security criterion.',
      )
    }

    const score = Math.round(
      (SECURITY_CRITERIA.filter((criterion) => criteria[criterion]).length /
        SECURITY_CRITERIA.length) *
        100,
    )
    const assessment = {
      id: `${supplierId}-ASM-${supplier.assessments.length + 1}`,
      assessorId,
      assessedAt: assessedDate.toISOString(),
      expiresAt: expiryDate.toISOString(),
      criteria: Object.fromEntries(
        SECURITY_CRITERIA.map((criterion) => [criterion, criteria[criterion]]),
      ),
      score,
      riskLevel: classifyRisk(score),
    }

    supplier.assessments.push(assessment)
    supplier.reviewStatus = 'Reviewed'
    await repository.saveSupplier(supplier)
    return enrichSupplier(supplier)
  }

  async function addDependency({
    supplierId,
    relatedSupplierId,
    relationType = 'depends_on',
  }) {
    if (
      typeof relatedSupplierId !== 'string' ||
      typeof relationType !== 'string' ||
      !relationType.trim()
    ) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'A related supplier and relationship type are required.',
      )
    }
    const supplier = await repository.getSupplier(supplierId)
    const relatedSupplier = await repository.getSupplier(relatedSupplierId)
    if (!supplier || !relatedSupplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    if (supplierId === relatedSupplierId) {
      throw createDomainError(
        'VALIDATION_ERROR',
        'A supplier cannot depend on itself.',
      )
    }
    if (supplier.dependencies.includes(relatedSupplierId)) {
      throw createDomainError(
        'CONFLICT',
        'This dependency relationship already exists.',
        409,
      )
    }
    supplier.dependencies.push(relatedSupplierId)
    supplier.relationTypes ??= {}
    supplier.relationTypes[relatedSupplierId] = relationType.trim()
    await repository.saveSupplier(supplier)
    return enrichSupplier(supplier)
  }

  async function removeDependency({ supplierId, relatedSupplierId }) {
    const supplier = await repository.getSupplier(supplierId)
    if (!supplier) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    if (!supplier.dependencies.includes(relatedSupplierId)) {
      throw createDomainError(
        'NOT_FOUND',
        'Dependency relationship not found.',
        404,
      )
    }
    supplier.dependencies = supplier.dependencies.filter(
      (id) => id !== relatedSupplierId,
    )
    if (supplier.relationTypes) delete supplier.relationTypes[relatedSupplierId]
    await repository.saveSupplier(supplier)
    return enrichSupplier(supplier)
  }

  async function analyzeSupplierDependencies({ supplierId }) {
    const suppliers = await listSuppliers()
    if (!suppliers.some((supplier) => supplier.id === supplierId)) {
      throw createDomainError('NOT_FOUND', 'Supplier not found.', 404)
    }
    const dependencies = Object.fromEntries(
      suppliers.map((supplier) => [supplier.id, supplier.dependencies]),
    )
    const riskySupplierIds = new Set(
      suppliers
        .filter((supplier) =>
          ['unassessed', 'medium', 'high'].includes(supplier.riskLevel),
        )
        .map((supplier) => supplier.id),
    )
    const { riskFindings, cycles } = findRiskPaths({
      rootSupplierId: supplierId,
      suppliers,
      dependencies,
      riskySupplierIds,
    })
    return {
      supplierId,
      dependencies: suppliers
        .filter((supplier) => dependencies[supplier.id].length)
        .flatMap((supplier) =>
          dependencies[supplier.id].map((relatedSupplierId) => ({
            supplierId: supplier.id,
            relatedSupplierId,
            relationType:
              supplier.relationTypes?.[relatedSupplierId] ?? 'depends_on',
          })),
        ),
      riskFindings,
      cycles,
    }
  }

  async function runSupplierRiskChecks({ supplierId }) {
    const supplier = await getSupplier({ supplierId })
    const findings = []
    const { assessmentStatus } = supplier
    if (supplier.criticality === 'critical' && assessmentStatus !== 'current') {
      findings.push({
        policyCode: 'R03',
        supplierId,
        assessmentStatus,
        severity: 'high',
        message: `Critical supplier has a ${assessmentStatus} security assessment.`,
      })
    }

    const analysis = await analyzeSupplierDependencies({ supplierId })
    for (const risk of analysis.riskFindings) {
      findings.push({
        policyCode: 'R04',
        supplierId: risk.riskSupplierId,
        riskLevel: risk.riskLevel,
        path: risk.path,
        severity:
          risk.riskLevel === 'high' || risk.riskLevel === 'unassessed'
            ? 'high'
            : 'medium',
        message: `Supplier risk found along ${risk.path.join(' → ')}.`,
      })
    }

    return { supplierId, findings, cycles: analysis.cycles }
  }

  function listPolicies() {
    return policies.map((policy) => ({ ...policy }))
  }

  return {
    addDependency,
    analyzeSupplierDependencies,
    createSupplier,
    deleteSupplier,
    getSupplier,
    listPolicies,
    listSuppliers,
    recordSecurityAssessment,
    removeDependency,
    runSupplierRiskChecks,
    updateSupplier,
  }
}

export {
  createDomainError,
  createSupplierService,
  findRiskPaths,
  getAssessmentStatus,
  getSupplierRisk,
}
