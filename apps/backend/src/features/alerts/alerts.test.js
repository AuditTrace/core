import {
  SEVERITY_LEVELS,
  classifyAlertSeverity,
  createAlertsService,
  createInMemoryAlertRepository,
} from './index.js'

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
  console.assert(
    classifyAlertSeverity('R01') === SEVERITY_LEVELS.HIGH,
    'R01 must default to high severity',
  )
  console.assert(
    classifyAlertSeverity('R02') === SEVERITY_LEVELS.CRITICAL,
    'R02 must default to critical severity',
  )
  console.assert(
    classifyAlertSeverity('R03') === SEVERITY_LEVELS.HIGH,
    'R03 must default to high severity',
  )
  console.assert(
    classifyAlertSeverity('R04') === SEVERITY_LEVELS.MEDIUM,
    'R04 must default to medium severity',
  )
  console.assert(
    classifyAlertSeverity('R99') === SEVERITY_LEVELS.LOW,
    'Unknown policy must default to low severity',
  )
  console.assert(
    classifyAlertSeverity('R04', 'CRITICAL') === SEVERITY_LEVELS.CRITICAL,
    'Explicit valid severity must override default',
  )

  let invalidSeverityRejected = false
  try {
    classifyAlertSeverity('R01', 'urgent')
  } catch (error) {
    invalidSeverityRejected = error.code === 'VALIDATION_ERROR'
  }
  console.assert(
    invalidSeverityRejected,
    'Invalid explicit severity must throw VALIDATION_ERROR',
  )

  // 2. Criação, indexação por Map, deduplicação por Set e fila após persistência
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

  console.assert(created.id === 'ALT-100', 'Created alert must keep given ID')
  console.assert(
    created.severity === SEVERITY_LEVELS.CRITICAL,
    'R02 alert must be classified as critical',
  )
  console.assert(created.status === 'Open', 'New alert must start as Open')
  console.assert(
    created.evidenceAvailable === true,
    'evidenceAvailable must be true when evidenceIds is non-empty',
  )
  console.assert(
    JSON.stringify(created.evidenceIds) ===
      JSON.stringify(['EVT-410', 'EVT-411']),
    'Set must deduplicate and trim evidenceIds',
  )
  console.assert(
    JSON.stringify(queueStub.toArray()) === JSON.stringify(['ALT-100']),
    'Queue must receive alert ID after persistence succeeds',
  )

  // 3. Consulta por ID no Map e isolamento contra mutação externa
  const fetched = await alertsService.getAlert({ alertId: 'ALT-100' })
  console.assert(
    fetched.title === 'Tentativa de autoaprovação detectada',
    'getAlert must retrieve persisted alert by ID',
  )
  fetched.evidenceIds.push('EVT-TAMPERED')
  const fetchedAgain = await alertsService.getAlert({ alertId: 'ALT-100' })
  console.assert(
    fetchedAgain.evidenceIds.length === 2,
    'Repository must prevent external mutation of stored evidenceIds',
  )

  // 4. Rejeição de ID duplicado sem enfileirar novamente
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
  console.assert(duplicateRejected, 'Duplicate alert ID must throw CONFLICT')
  console.assert(
    queueStub.toArray().length === 1,
    'Failed persistence must not enqueue into FIFO queue',
  )

  // 5. Rejeição de campos obrigatórios ausentes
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
  console.assert(
    missingFieldsRejected,
    'Missing required fields must throw VALIDATION_ERROR',
  )

  // 6. Alerta sem evidências e ID automático
  const withoutEvidence = await alertsService.createAlert({
    policyCode: 'R03',
    subjectId: 'SUP-001',
    title: 'Fornecedor crítico sem avaliação vigente',
  })
  console.assert(
    withoutEvidence.id === 'ALT-001',
    'Auto-generated ID must follow ALT-001 pattern',
  )
  console.assert(
    withoutEvidence.evidenceAvailable === false,
    'evidenceAvailable must be false when no evidenceIds are provided',
  )
  console.assert(
    (await alertsService.listAlerts()).length === 2,
    'listAlerts must return all persisted alerts',
  )
}

await runAlertsCoreTests()
