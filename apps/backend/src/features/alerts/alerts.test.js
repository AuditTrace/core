import {
  SEVERITY_LEVELS,
  classifyAlertSeverity,
  createAlertsService,
  createInMemoryAlertRepository,
} from './index.js'

/**
 * Executa `console.assert` e lança erro caso a asserção falhe,
 * garantindo código de saída diferente de zero em caso de falha.
 *
 * @param {boolean} condition
 * @param {string} message
 */
function assert(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

/**
 * Fila mínima de apoio para testar a integração do serviço sem acoplar à PR #6.
 */
function createTestQueueStub() {
  const items = []
  return {
    enqueue(value) {
      items.push(value)
      return items.length
    },
    toArray() {
      return [...items]
    },
  }
}

/**
 * Executa testes silenciosos com `console.assert` para gerenciamento,
 * classificação por severidade, indexação por `Map` e deduplicação por `Set`.
 */
async function runAlertsCoreTests() {
  // 1. Classificação por severidade
  assert(
    classifyAlertSeverity('R01') === SEVERITY_LEVELS.HIGH,
    'R01 must default to high severity',
  )
  assert(
    classifyAlertSeverity('R02') === SEVERITY_LEVELS.CRITICAL,
    'R02 must default to critical severity',
  )
  assert(
    classifyAlertSeverity('R03') === SEVERITY_LEVELS.HIGH,
    'R03 must default to high severity',
  )
  assert(
    classifyAlertSeverity('R04') === SEVERITY_LEVELS.MEDIUM,
    'R04 must default to medium severity',
  )
  assert(
    classifyAlertSeverity('R99') === SEVERITY_LEVELS.LOW,
    'Unknown policy must default to low severity',
  )
  assert(
    classifyAlertSeverity('R04', 'CRITICAL') === SEVERITY_LEVELS.CRITICAL,
    'Explicit valid severity must override default',
  )

  let invalidSeverityRejected = false
  try {
    classifyAlertSeverity('R01', 'urgent')
  } catch (error) {
    invalidSeverityRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidSeverityRejected,
    'Invalid explicit severity must throw VALIDATION_ERROR',
  )

  let nonStringSeverityRejected = false
  try {
    classifyAlertSeverity('R01', 123)
  } catch (error) {
    nonStringSeverityRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    nonStringSeverityRejected,
    'Non-string severity must throw VALIDATION_ERROR',
  )

  // 2. Obrigatoriedade de alertQueue na criação do serviço
  let missingQueueRejected = false
  try {
    createAlertsService({
      alertRepository: createInMemoryAlertRepository(),
    })
  } catch (error) {
    missingQueueRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    missingQueueRejected,
    'createAlertsService without alertQueue must throw VALIDATION_ERROR',
  )

  // 3. Criação, indexação por Map, deduplicação por Set e fila após persistência
  const repository = createInMemoryAlertRepository()
  const queueStub = createTestQueueStub()
  const alertsService = createAlertsService({
    alertRepository: repository,
    alertQueue: queueStub,
  })

  const created = await alertsService.createAlert({
    id: 'ALT-100',
    policyCode: 'R02',
    subjectId: 'PO-1042',
    subjectType: 'purchase',
    subjectName: 'Compra de Licenças Cloud',
    title: 'Tentativa de autoaprovação detectada',
    description: 'Solicitante tentou aprovar o próprio pedido.',
    evidenceIds: ['EVT-410', 'EVT-410', '  EVT-411  '],
  })

  assert(created.id === 'ALT-100', 'Created alert must keep given ID')
  assert(
    created.severity === SEVERITY_LEVELS.CRITICAL,
    'R02 alert must be classified as critical',
  )
  assert(created.status === 'Open', 'New alert must start as Open')
  assert(
    created.evidenceAvailable === true,
    'evidenceAvailable must be true when evidenceIds is non-empty',
  )
  assert(
    JSON.stringify(created.evidenceIds) ===
      JSON.stringify(['EVT-410', 'EVT-411']),
    'Set must deduplicate and trim evidenceIds',
  )
  assert(
    JSON.stringify(queueStub.toArray()) === JSON.stringify(['ALT-100']),
    'Queue must receive alert ID after persistence succeeds',
  )

  // 4. Consulta por ID no Map e isolamento contra mutação externa
  const fetched = await alertsService.getAlert({ alertId: 'ALT-100' })
  assert(
    fetched.title === 'Tentativa de autoaprovação detectada',
    'getAlert must retrieve persisted alert by ID',
  )
  fetched.evidenceIds.push('EVT-TAMPERED')
  const fetchedAgain = await alertsService.getAlert({ alertId: 'ALT-100' })
  assert(
    fetchedAgain.evidenceIds.length === 2,
    'Repository must prevent external mutation of stored evidenceIds',
  )

  // 5. Rejeição de ID duplicado sem enfileirar novamente
  let duplicateRejected = false
  try {
    await alertsService.createAlert({
      id: 'ALT-100',
      policyCode: 'R01',
      subjectId: 'PO-1043',
      title: 'Duplicado',
    })
  } catch (error) {
    duplicateRejected = error.code === 'CONFLICT'
  }
  assert(duplicateRejected, 'Duplicate alert ID must throw CONFLICT')
  assert(
    queueStub.toArray().length === 1,
    'Failed persistence must not enqueue into FIFO queue',
  )

  // 6. Validação de campos obrigatórios e tipos dos campos opcionais
  let missingFieldsRejected = false
  try {
    await alertsService.createAlert({
      policyCode: 'R01',
      subjectId: '',
      title: 'Sem assunto',
    })
  } catch (error) {
    missingFieldsRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    missingFieldsRejected,
    'Missing required fields must throw VALIDATION_ERROR',
  )

  let invalidOptionalFieldRejected = false
  try {
    await alertsService.createAlert({
      policyCode: 'R01',
      subjectId: 'PO-1044',
      subjectName: 999,
      title: 'Nome de assunto inválido',
    })
  } catch (error) {
    invalidOptionalFieldRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidOptionalFieldRejected,
    'Invalid optional field type must throw VALIDATION_ERROR',
  )

  // 7. Alerta sem evidências, ID automático e listAlerts com filtros
  const withoutEvidence = await alertsService.createAlert({
    policyCode: 'R03',
    subjectId: 'SUP-001',
    title: 'Fornecedor crítico sem avaliação vigente',
  })
  assert(
    withoutEvidence.id === 'ALT-001',
    'Auto-generated ID must follow ALT-001 pattern',
  )
  assert(
    withoutEvidence.evidenceAvailable === false,
    'evidenceAvailable must be false when no evidenceIds are provided',
  )
  assert(
    (await alertsService.listAlerts()).length === 2,
    'listAlerts without filters must return all persisted alerts',
  )
  assert(
    (await alertsService.listAlerts({ filters: { policyCode: 'R02' } }))
      .length === 1,
    'listAlerts with policyCode filter must return matching alerts',
  )

  let invalidFiltersRejected = false
  try {
    await alertsService.listAlerts({ filters: ['R02'] })
  } catch (error) {
    invalidFiltersRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidFiltersRejected,
    'listAlerts with non-object filters must throw VALIDATION_ERROR',
  )
}

await runAlertsCoreTests()
