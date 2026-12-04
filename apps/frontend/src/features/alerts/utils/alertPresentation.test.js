import {
  applyVisualAlertFilters,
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

  // 1. Validação de registro único e listagem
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

  // 2. Filtros visuais de status e evidência
  const secondAlert = {
    ...validAlert,
    id: 'ALT-002',
    status: 'Reviewed',
    evidenceIds: [],
    evidenceAvailable: false,
  }
  const items = [validAlert, secondAlert]

  assert(
    applyVisualAlertFilters(items, {
      tab: 'todos',
      severity: 'all',
      policy: 'all',
      status: 'Reviewed',
      evidence: 'all',
      search: '',
      sort: 'fifo',
    }).length === 1,
    'Status filter must isolate Reviewed alerts',
  )
  assert(
    applyVisualAlertFilters(items, {
      tab: 'todos',
      severity: 'all',
      policy: 'all',
      status: 'all',
      evidence: 'without_evidence',
      search: '',
      sort: 'fifo',
    })[0]?.id === 'ALT-002',
    'Evidence filter must isolate alerts without evidence',
  )
}

runAlertPresentationTests()
