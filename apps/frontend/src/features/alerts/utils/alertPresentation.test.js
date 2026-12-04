import {
  applyVisualAlertFilters,
  getDecisionLabel,
  getSeverityLabel,
  getSeverityTone,
  getSeverityWeight,
  getStatusLabel,
  isValidAlertListPayload,
  isValidAlertPayload,
} from './alertPresentation.js'

function assert(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

function runAlertPresentationTests() {
  const validAlert = {
    id: 'ALT-001',
    policyCode: 'R02',
    subjectId: 'PO-1042',
    title: 'Tentativa de autoaprovação',
    severity: 'critical',
    status: 'Open',
    evidenceIds: ['EVT-410'],
    evidenceAvailable: true,
    createdAt: '2026-12-03T09:15:00.000Z',
  }

  // 1. Validação de registro único e listagem (incluindo campos opcionais)
  assert(
    isValidAlertPayload(validAlert) === true,
    'Valid alert payload must pass validation',
  )
  assert(
    isValidAlertPayload(null) === false,
    'null alert payload must fail validation',
  )
  assert(
    isValidAlertPayload({ id: 'ALT-001', status: 'Reviewed' }) === false,
    'Incomplete alert payload (only id and status) must fail validation',
  )
  assert(
    isValidAlertPayload({ ...validAlert, evidenceIds: [123] }) === false,
    'Alert payload with non-string evidenceIds must fail validation',
  )
  assert(
    isValidAlertPayload({ ...validAlert, description: {} }) === false,
    'Alert payload with object description must fail validation',
  )
  assert(
    isValidAlertPayload({ ...validAlert, decisionJustification: 42 }) === false,
    'Alert payload with non-string decisionJustification must fail validation',
  )
  assert(
    isValidAlertPayload({ ...validAlert, evidenceAvailable: 'true' }) === false,
    'Alert payload with non-boolean evidenceAvailable must fail validation',
  )

  assert(
    isValidAlertListPayload([validAlert]) === true,
    'Array with valid alerts must pass validation',
  )
  assert(
    isValidAlertListPayload([null]) === false,
    'Array containing null ([null]) must fail validation',
  )
  assert(
    isValidAlertListPayload([{ id: 'ALT-001', status: 'Open' }]) === false,
    'Array containing incomplete alert must fail validation',
  )

  // 2. Filtros visuais e defaults seguros com filtros parciais / search omitido
  const secondAlert = {
    ...validAlert,
    id: 'ALT-002',
    status: 'Reviewed',
    severity: 'medium',
    evidenceIds: [],
    evidenceAvailable: false,
    createdAt: '2026-12-03T08:00:00.000Z',
  }
  const items = [validAlert, secondAlert]

  assert(
    applyVisualAlertFilters(items, {}).length === 2,
    'Partial empty filters object must return all alerts using safe defaults',
  )
  assert(
    applyVisualAlertFilters(items, { status: 'Reviewed' }).length === 1,
    'Status filter without search must isolate Reviewed alerts',
  )
  assert(
    applyVisualAlertFilters(items, { evidence: 'without_evidence' })[0]?.id ===
      'ALT-002',
    'Evidence filter must isolate alerts without evidence',
  )

  // 3. Ordenação determinística com datas ausentes ou inválidas
  const dateCases = [
    { ...validAlert, id: 'ALT-NODATE', createdAt: undefined },
    { ...validAlert, id: 'ALT-BADDATE', createdAt: 'not-a-date' },
    { ...validAlert, id: 'ALT-OLD', createdAt: '2026-12-01T10:00:00.000Z' },
    { ...validAlert, id: 'ALT-NEW', createdAt: '2026-12-04T10:00:00.000Z' },
  ]

  const sortedAsc = applyVisualAlertFilters(dateCases, { sort: 'created_asc' })
  assert(
    sortedAsc[0].id === 'ALT-OLD' &&
      sortedAsc[1].id === 'ALT-NEW' &&
      sortedAsc.slice(2).every((item) => item.id.includes('DATE')),
    'created_asc must place valid dates ascending and missing/invalid dates at the end',
  )

  const sortedDesc = applyVisualAlertFilters(dateCases, {
    sort: 'created_desc',
  })
  assert(
    sortedDesc[0].id === 'ALT-NEW' &&
      sortedDesc[1].id === 'ALT-OLD' &&
      sortedDesc.slice(2).every((item) => item.id.includes('DATE')),
    'created_desc must place valid dates descending and missing/invalid dates at the end',
  )

  const sortedSeverity = applyVisualAlertFilters(dateCases, {
    sort: 'severity_desc',
  })
  assert(
    sortedSeverity[0].id === 'ALT-OLD' && sortedSeverity[1].id === 'ALT-NEW',
    'severity_desc tie-breaker must sort valid dates before missing/invalid dates',
  )

  // 4. Helpers seguros (medium -> moderate e chaves de Object.prototype)
  assert(
    getSeverityTone('medium') === 'moderate',
    'medium severity must map to RiskBadge tone moderate',
  )
  assert(
    getSeverityLabel('toString') === 'toString',
    'Object.prototype keys must not leak into getSeverityLabel',
  )
  assert(
    getSeverityTone('constructor') === 'outline',
    'Object.prototype keys must fall back to outline in getSeverityTone',
  )
  assert(
    getSeverityWeight('toString') === 0,
    'Object.prototype keys must fall back to 0 in getSeverityWeight',
  )
  assert(
    getStatusLabel('constructor') === 'constructor',
    'Object.prototype keys must not leak into getStatusLabel',
  )
  assert(
    getDecisionLabel('toString') === 'toString',
    'Object.prototype keys must not leak into getDecisionLabel',
  )
}

runAlertPresentationTests()
