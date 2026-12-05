import {
  ALERT_STATUSES,
  REVIEW_DECISIONS,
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
    dequeue() {
      return items.length === 0 ? null : items.shift()
    },
    peek() {
      return items.length === 0 ? null : items[0]
    },
    toArray() {
      return [...items]
    },
  }
}

/**
 * Escritor mínimo de auditoria para testes isolados da feature `alerts`.
 */
function createTestAuditWriter() {
  const events = []
  return {
    events,
    async appendAuditEvent(eventInput) {
      const event = { id: `EVT-TEST-${events.length + 1}`, ...eventInput }
      events.push(event)
      return event
    },
  }
}

/**
 * Executa testes silenciosos com `console.assert` para gerenciamento,
 * classificação por severidade, indexação por `Map`, deduplicação por `Set`
 * e fluxo de revisão de alertas.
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

  // 2. Obrigatoriedade de alertQueue e auditWriter na criação do serviço
  let missingQueueRejected = false
  try {
    createAlertsService({
      alertRepository: createInMemoryAlertRepository(),
      auditWriter: createTestAuditWriter(),
    })
  } catch (error) {
    missingQueueRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    missingQueueRejected,
    'createAlertsService without alertQueue must throw VALIDATION_ERROR',
  )

  let missingAuditWriterRejected = false
  try {
    createAlertsService({
      alertRepository: createInMemoryAlertRepository(),
      alertQueue: createTestQueueStub(),
    })
  } catch (error) {
    missingAuditWriterRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    missingAuditWriterRejected,
    'createAlertsService without auditWriter must throw VALIDATION_ERROR',
  )

  // 3. Criação, indexação por Map, deduplicação por Set e fila após persistência
  const repository = createInMemoryAlertRepository()
  const queueStub = createTestQueueStub()
  const recordedAuditEvents = []
  const alertsService = createAlertsService({
    alertRepository: repository,
    alertQueue: queueStub,
    auditWriter: {
      async appendAuditEvent(eventInput) {
        const event = {
          id: `EVT-TEST-${recordedAuditEvents.length + 1}`,
          ...eventInput,
        }
        recordedAuditEvents.push(event)
        return event
      },
    },
  })

  assert(
    (await alertsService.peekNextAlert()) === null,
    'peekNextAlert on empty queue must return null',
  )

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
  assert(created.status === ALERT_STATUSES.OPEN, 'New alert must start as Open')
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

  // 8. peekNextAlert e fluxo de revisão (decisão, justificativa, status e fila FIFO)
  const nextPending = await alertsService.peekNextAlert()
  assert(
    nextPending?.id === 'ALT-100',
    'peekNextAlert must return the head of the FIFO queue without removing it',
  )
  assert(
    queueStub.toArray().length === 2,
    'peekNextAlert must not dequeue items',
  )

  let emptyJustificationRejected = false
  try {
    await alertsService.reviewAlert({
      alertId: 'ALT-100',
      actorId: 'USR-019',
      decision: REVIEW_DECISIONS.REJECTED,
      justification: '   ',
    })
  } catch (error) {
    emptyJustificationRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    emptyJustificationRejected,
    'reviewAlert with empty justification must throw VALIDATION_ERROR',
  )

  let notFoundReviewRejected = false
  try {
    await alertsService.reviewAlert({
      alertId: 'ALT-999',
      actorId: 'USR-019',
      justification: 'Não existe',
    })
  } catch (error) {
    notFoundReviewRejected = error.code === 'NOT_FOUND'
  }
  assert(
    notFoundReviewRejected,
    'reviewAlert on unknown ID must throw NOT_FOUND',
  )

  const reviewResult = await alertsService.reviewAlert({
    alertId: 'ALT-100',
    actorId: 'USR-019',
    decision: REVIEW_DECISIONS.REJECTED,
    justification: 'Tentativa bloqueada confirmada em trilha.',
  })

  assert(
    reviewResult.alert.status === ALERT_STATUSES.REVIEWED,
    'Reviewed alert status must become Reviewed',
  )
  assert(
    reviewResult.alert.decision === REVIEW_DECISIONS.REJECTED,
    'Reviewed alert must store normalized decision',
  )
  assert(
    reviewResult.alert.decisionJustification ===
      'Tentativa bloqueada confirmada em trilha.',
    'Reviewed alert must store trimmed justification',
  )
  assert(
    reviewResult.alert.reviewedBy === 'USR-019',
    'Reviewed alert must store actorId',
  )
  assert(
    typeof reviewResult.alert.reviewedAt === 'string' &&
      !Number.isNaN(Date.parse(reviewResult.alert.reviewedAt)),
    'Reviewed alert must store valid ISO reviewedAt timestamp',
  )
  assert(
    reviewResult.auditEvent?.eventType === 'ALERT_REVIEWED',
    'reviewAlert must emit audit event when auditWriter is provided',
  )
  assert(
    recordedAuditEvents.length === 1,
    'Audit writer must record 1 event for the review',
  )
  assert(
    JSON.stringify(queueStub.toArray()) === JSON.stringify(['ALT-001']),
    'Reviewing head alert must dequeue it after persistence',
  )
  assert(
    (await alertsService.peekNextAlert())?.id === 'ALT-001',
    'peekNextAlert must advance to ALT-001 after ALT-100 is reviewed',
  )

  let doubleReviewRejected = false
  try {
    await alertsService.reviewAlert({
      alertId: 'ALT-100',
      actorId: 'USR-020',
      justification: 'Segunda tentativa',
    })
  } catch (error) {
    doubleReviewRejected = error.code === 'CONFLICT'
  }
  assert(
    doubleReviewRejected,
    'Reviewing an already reviewed alert must throw CONFLICT',
  )

  // 9. Falha de persistência na revisão não altera a fila FIFO
  const failingQueue = createTestQueueStub()
  const failingService = createAlertsService({
    alertRepository: {
      save: repository.save,
      findById: repository.findById,
      findAll: repository.findAll,
      async update() {
        const err = new Error('Simulated DB error')
        err.code = 'PERSISTENCE_ERROR'
        throw err
      },
    },
    alertQueue: failingQueue,
    auditWriter: createTestAuditWriter(),
  })
  failingQueue.enqueue('ALT-001')

  let persistenceFailurePropagated = false
  try {
    await failingService.reviewAlert({
      alertId: 'ALT-001',
      actorId: 'USR-019',
      justification: 'Revisão que falha no banco',
    })
  } catch (error) {
    persistenceFailurePropagated = error.code === 'PERSISTENCE_ERROR'
  }
  assert(
    persistenceFailurePropagated,
    'Persistence failure during reviewAlert must propagate',
  )
  assert(
    JSON.stringify(failingQueue.toArray()) === JSON.stringify(['ALT-001']),
    'Failed review persistence must not dequeue from FIFO',
  )

  // 10. Revisão fora da cabeça da fila e salto automático em peekNextAlert
  const outOfOrderRepo = createInMemoryAlertRepository()
  const outOfOrderQueue = createTestQueueStub()
  const outOfOrderService = createAlertsService({
    alertRepository: outOfOrderRepo,
    alertQueue: outOfOrderQueue,
    auditWriter: createTestAuditWriter(),
  })

  await outOfOrderService.createAlert({
    id: 'ALT-001',
    policyCode: 'R01',
    subjectId: 'PO-1',
    title: 'Primeiro na fila (ID explícito)',
  })
  const secondAuto = await outOfOrderService.createAlert({
    policyCode: 'R03',
    subjectId: 'SUP-2',
    title: 'Segundo na fila (ID automático sem colisão)',
  })
  assert(
    secondAuto.id === 'ALT-002',
    'Auto-generated ID must skip already used ALT-001',
  )

  // Revisa o segundo alerta primeiro (fora da cabeça da fila)
  await outOfOrderService.reviewAlert({
    alertId: 'ALT-002',
    actorId: 'USR-019',
    justification: 'Revisão fora da cabeça confirmada.',
  })
  assert(
    (await outOfOrderService.peekNextAlert())?.id === 'ALT-001',
    'peekNextAlert must still return ALT-001 when ALT-002 was reviewed first',
  )

  // Agora revisa a cabeça (ALT-001); peekNextAlert deve pular ALT-002 já revisado
  await outOfOrderService.reviewAlert({
    alertId: 'ALT-001',
    actorId: 'USR-019',
    justification: 'Cabeça revisada em seguida.',
  })
  assert(
    (await outOfOrderService.peekNextAlert()) === null,
    'peekNextAlert must skip already reviewed items and return null',
  )

  // 11. Casos extras: decision inválida, decision omitida, params inválidos e falha no auditWriter
  let invalidDecisionRejected = false
  try {
    await outOfOrderService.reviewAlert({
      alertId: 'ALT-001',
      actorId: 'USR-019',
      decision: 'invalid_decision',
      justification: 'Teste de decisão inválida.',
    })
  } catch (error) {
    invalidDecisionRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidDecisionRejected,
    'reviewAlert with invalid decision must throw VALIDATION_ERROR',
  )

  let invalidParamsRejected = false
  try {
    await outOfOrderService.reviewAlert(null)
  } catch (error) {
    invalidParamsRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidParamsRejected,
    'reviewAlert with null params must throw VALIDATION_ERROR',
  )

  let invalidAuditWriterRejected = false
  try {
    createAlertsService({
      alertRepository: createInMemoryAlertRepository(),
      alertQueue: createTestQueueStub(),
      auditWriter: {},
    })
  } catch (error) {
    invalidAuditWriterRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidAuditWriterRejected,
    'createAlertsService with invalid auditWriter must throw VALIDATION_ERROR',
  )

  const defaultDecisionRepo = createInMemoryAlertRepository()
  const defaultDecisionQueue = createTestQueueStub()
  const defaultDecisionService = createAlertsService({
    alertRepository: defaultDecisionRepo,
    alertQueue: defaultDecisionQueue,
    auditWriter: createTestAuditWriter(),
  })
  await defaultDecisionService.createAlert({
    id: 'ALT-200',
    policyCode: 'R01',
    subjectId: 'PO-200',
    title: 'Teste de decisão padrão',
  })
  const defaultReview = await defaultDecisionService.reviewAlert({
    alertId: 'ALT-200',
    actorId: 'USR-019',
    justification: 'Decisão omitida deve usar acknowledged.',
  })
  assert(
    defaultReview.alert.decision === REVIEW_DECISIONS.ACKNOWLEDGED,
    'Omitted decision must default to acknowledged',
  )

  // Falha em auditWriter.appendAuditEvent deve reverter o alerta e manter a FIFO intacta
  const auditFailRepo = createInMemoryAlertRepository()
  const auditFailQueue = createTestQueueStub()
  let shouldFailAudit = true
  const auditFailService = createAlertsService({
    alertRepository: auditFailRepo,
    alertQueue: auditFailQueue,
    auditWriter: {
      async appendAuditEvent(eventInput) {
        if (shouldFailAudit) {
          const err = new Error('Simulated audit persistence error')
          err.code = 'PERSISTENCE_ERROR'
          throw err
        }
        return { id: 'EVT-RETRY-1', ...eventInput }
      },
    },
  })
  await auditFailService.createAlert({
    id: 'ALT-300',
    policyCode: 'R02',
    subjectId: 'PO-300',
    title: 'Teste de falha no auditWriter',
  })

  let auditFailurePropagated = false
  try {
    await auditFailService.reviewAlert({
      alertId: 'ALT-300',
      actorId: 'USR-019',
      justification: 'Tentativa com falha na auditoria.',
    })
  } catch (error) {
    auditFailurePropagated = error.code === 'PERSISTENCE_ERROR'
  }
  assert(
    auditFailurePropagated,
    'Failure in auditWriter.appendAuditEvent must propagate',
  )
  assert(
    JSON.stringify(auditFailQueue.toArray()) === JSON.stringify(['ALT-300']),
    'Failure in auditWriter.appendAuditEvent must not dequeue from FIFO',
  )

  const rolledBackAlert = await auditFailService.getAlert({
    alertId: 'ALT-300',
  })
  assert(
    rolledBackAlert.status === ALERT_STATUSES.OPEN,
    'Failed audit must roll back alert status to Open',
  )
  assert(
    rolledBackAlert.decision === null &&
      rolledBackAlert.decisionJustification === null &&
      rolledBackAlert.reviewedBy === null &&
      rolledBackAlert.reviewedAt === null,
    'Failed audit must roll back decision metadata',
  )

  // Nova tentativa após recuperação da auditoria deve concluir normalmente
  shouldFailAudit = false
  const retriedReview = await auditFailService.reviewAlert({
    alertId: 'ALT-300',
    actorId: 'USR-019',
    justification: 'Nova tentativa após falha de auditoria.',
  })
  assert(
    retriedReview.alert.status === ALERT_STATUSES.REVIEWED &&
      retriedReview.auditEvent?.id === 'EVT-RETRY-1',
    'Retry after audit failure must succeed and record audit event',
  )
  assert(
    auditFailQueue.toArray().length === 0,
    'Retry success must dequeue ALT-300 from FIFO',
  )

  // 12. Revisões simultâneas do mesmo alerta devem bloquear a segunda com CONFLICT
  const concurrentRepo = createInMemoryAlertRepository()
  const concurrentQueue = createTestQueueStub()
  const concurrentAudit = createTestAuditWriter()
  const concurrentService = createAlertsService({
    alertRepository: concurrentRepo,
    alertQueue: concurrentQueue,
    auditWriter: {
      async appendAuditEvent(eventInput) {
        await new Promise((resolve) => setTimeout(resolve, 10))
        return concurrentAudit.appendAuditEvent(eventInput)
      },
    },
  })
  await concurrentService.createAlert({
    id: 'ALT-400',
    policyCode: 'R01',
    subjectId: 'PO-400',
    title: 'Teste de concorrência na revisão',
  })

  const [firstAttempt, secondAttempt] = await Promise.allSettled([
    concurrentService.reviewAlert({
      alertId: 'ALT-400',
      actorId: 'USR-019',
      justification: 'Primeira revisão simultânea.',
    }),
    concurrentService.reviewAlert({
      alertId: 'ALT-400',
      actorId: 'USR-020',
      justification: 'Segunda revisão simultânea.',
    }),
  ])

  assert(
    firstAttempt.status === 'fulfilled' && secondAttempt.status === 'rejected',
    'Only one concurrent review must succeed',
  )
  assert(
    secondAttempt.status === 'rejected' &&
      secondAttempt.reason?.code === 'CONFLICT',
    'Second concurrent review must fail with CONFLICT',
  )
  assert(
    concurrentAudit.events.length === 1,
    'Concurrent review must generate only 1 audit event',
  )

  // 13. Regressão: peekNextAlert concorrente durante auditoria pendente não remove da FIFO
  function createDeferred() {
    let resolve
    let reject
    const promise = new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }

  const pendingAuditRepo = createInMemoryAlertRepository()
  const pendingAuditQueue = createTestQueueStub()
  const auditDeferred = createDeferred()
  const pendingAuditService = createAlertsService({
    alertRepository: pendingAuditRepo,
    alertQueue: pendingAuditQueue,
    auditWriter: {
      appendAuditEvent() {
        return auditDeferred.promise
      },
    },
  })

  await pendingAuditService.createAlert({
    id: 'ALT-500',
    policyCode: 'R02',
    subjectId: 'PO-500',
    title: 'Cabeça em revisão pendente de auditoria',
  })
  await pendingAuditService.createAlert({
    id: 'ALT-501',
    policyCode: 'R01',
    subjectId: 'PO-501',
    title: 'Segundo alerta pendente',
  })

  const pendingReviewPromise = pendingAuditService.reviewAlert({
    alertId: 'ALT-500',
    actorId: 'USR-019',
    justification: 'Aguardando confirmação da auditoria.',
  })

  // Enquanto appendAuditEvent está pendente, consultas não podem expor Reviewed nem remover da FIFO
  const detailDuringAudit = await pendingAuditService.getAlert({
    alertId: 'ALT-500',
  })
  assert(
    detailDuringAudit.status === ALERT_STATUSES.OPEN &&
      detailDuringAudit.decision === null,
    'getAlert during pending audit must keep previous Open status',
  )

  const reviewedListDuringAudit = await pendingAuditService.listAlerts({
    filters: { status: ALERT_STATUSES.REVIEWED },
  })
  assert(
    reviewedListDuringAudit.length === 0,
    'listAlerts(Reviewed) during pending audit must not expose unconfirmed review',
  )

  const openListDuringAudit = await pendingAuditService.listAlerts({
    filters: { status: ALERT_STATUSES.OPEN },
  })
  assert(
    openListDuringAudit.some(
      (item) => item.id === 'ALT-500' && item.status === ALERT_STATUSES.OPEN,
    ),
    'listAlerts(Open) during pending audit must still return ALT-500 as Open',
  )

  const peekDuringAudit = await pendingAuditService.peekNextAlert()
  assert(
    peekDuringAudit?.id === 'ALT-500' &&
      peekDuringAudit?.status === ALERT_STATUSES.OPEN,
    'peekNextAlert during pending audit must keep ALT-500 as Open at head',
  )
  assert(
    JSON.stringify(pendingAuditQueue.toArray()) ===
      JSON.stringify(['ALT-500', 'ALT-501']),
    'FIFO must not dequeue ALT-500 before audit confirmation',
  )

  // Se a auditoria falhar, ALT-500 volta para Open e preserva a posição #1 na FIFO
  const simulatedAuditErr = new Error('Audit write failed')
  simulatedAuditErr.code = 'PERSISTENCE_ERROR'
  auditDeferred.reject(simulatedAuditErr)

  let auditRejected = false
  try {
    await pendingReviewPromise
  } catch (error) {
    auditRejected = error.code === 'PERSISTENCE_ERROR'
  }
  assert(auditRejected, 'Pending review must propagate audit failure')
  assert(
    (await pendingAuditService.getAlert({ alertId: 'ALT-500' })).status ===
      ALERT_STATUSES.OPEN,
    'ALT-500 must roll back to Open after audit failure',
  )
  assert(
    JSON.stringify(pendingAuditQueue.toArray()) ===
      JSON.stringify(['ALT-500', 'ALT-501']),
    'ALT-500 must remain at FIFO head after audit rollback',
  )

  // 14. Regressão: chamadas concorrentes de peekNextAlert não removem alerta ainda aberto
  const raceRepo = createInMemoryAlertRepository()
  const raceQueue = createTestQueueStub()
  let holdFindById = false
  const findHolders = []
  const controlledRepo = {
    save: raceRepo.save,
    update: raceRepo.update,
    findAll: raceRepo.findAll,
    has: raceRepo.has,
    async findById(id) {
      if (holdFindById && id === 'ALT-600') {
        const deferred = createDeferred()
        findHolders.push(deferred)
        await deferred.promise
      }
      return raceRepo.findById(id)
    },
  }
  const raceService = createAlertsService({
    alertRepository: controlledRepo,
    alertQueue: raceQueue,
    auditWriter: createTestAuditWriter(),
  })

  await raceService.createAlert({
    id: 'ALT-600',
    policyCode: 'R01',
    subjectId: 'PO-600',
    title: 'Alerta revisado fora da cabeça',
  })
  await raceService.createAlert({
    id: 'ALT-601',
    policyCode: 'R03',
    subjectId: 'SUP-601',
    title: 'Próximo alerta aberto',
  })
  await raceService.reviewAlert({
    alertId: 'ALT-601',
    actorId: 'USR-019',
    justification: 'Revisão temporária',
  })
  // Reverte cenário para ALT-600 Reviewed na frente e ALT-601 Open atrás
  await raceRepo.update('ALT-601', { status: ALERT_STATUSES.OPEN })
  await raceRepo.update('ALT-600', { status: ALERT_STATUSES.REVIEWED })

  holdFindById = true
  const peekPromiseA = raceService.peekNextAlert()
  const peekPromiseB = raceService.peekNextAlert()

  // Aguarda ambas entrarem no findById('ALT-600')
  while (findHolders.length < 2) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  holdFindById = false
  findHolders.forEach((holder) => holder.resolve())

  const [peekResA, peekResB] = await Promise.all([peekPromiseA, peekPromiseB])
  assert(
    peekResA?.id === 'ALT-601' && peekResB?.id === 'ALT-601',
    'Concurrent peekNextAlert calls must both resolve to open ALT-601',
  )
  assert(
    JSON.stringify(raceQueue.toArray()) === JSON.stringify(['ALT-601']),
    'Concurrent peekNextAlert must not dequeue open ALT-601',
  )

  // 15. Falha dupla (auditoria + rollback) preserva ambas as causas em error.cause
  const doubleFailRepo = createInMemoryAlertRepository()
  const doubleFailQueue = createTestQueueStub()
  let updateCallCount = 0
  const doubleFailService = createAlertsService({
    alertRepository: {
      save: doubleFailRepo.save,
      findById: doubleFailRepo.findById,
      findAll: doubleFailRepo.findAll,
      has: doubleFailRepo.has,
      async update(id, updates) {
        updateCallCount += 1
        if (updateCallCount === 2) {
          throw new Error('Rollback DB failure')
        }
        return doubleFailRepo.update(id, updates)
      },
    },
    alertQueue: doubleFailQueue,
    auditWriter: {
      async appendAuditEvent() {
        const err = new Error('Primary audit failure')
        err.code = 'PERSISTENCE_ERROR'
        throw err
      },
    },
  })
  await doubleFailService.createAlert({
    id: 'ALT-700',
    policyCode: 'R01',
    subjectId: 'PO-700',
    title: 'Teste de falha dupla',
  })

  let preservedBothCauses = false
  try {
    await doubleFailService.reviewAlert({
      alertId: 'ALT-700',
      actorId: 'USR-019',
      justification: 'Forçando falha dupla.',
    })
  } catch (error) {
    preservedBothCauses =
      error.cause?.auditError?.message === 'Primary audit failure' &&
      error.cause?.rollbackError?.message === 'Rollback DB failure'
  }
  assert(
    preservedBothCauses,
    'Double failure must preserve both auditError and rollbackError in cause',
  )

  // 16. Regressão: leitura obsoleta em peekNextAlert não retorna item já revisado nem remove item restaurado
  const staleRepo = createInMemoryAlertRepository()
  const staleQueue = createTestQueueStub()
  let pauseFindId = null
  let pausedFindDeferred = null
  const staleService = createAlertsService({
    alertRepository: {
      save: staleRepo.save,
      update: staleRepo.update,
      findAll: staleRepo.findAll,
      has: staleRepo.has,
      async findById(id) {
        if (pauseFindId === id) {
          pausedFindDeferred = createDeferred()
          await pausedFindDeferred.promise
        }
        return staleRepo.findById(id)
      },
    },
    alertQueue: staleQueue,
    auditWriter: createTestAuditWriter(),
  })

  await staleService.createAlert({
    id: 'ALT-900',
    policyCode: 'R01',
    subjectId: 'PO-900',
    title: 'Cabeça inicial A',
  })
  await staleService.createAlert({
    id: 'ALT-901',
    policyCode: 'R03',
    subjectId: 'SUP-901',
    title: 'Próximo item B',
  })

  // Pausa peekNextAlert lendo ALT-900; enquanto aguarda, ALT-900 é revisado e ALT-901 vira cabeça
  pauseFindId = 'ALT-900'
  const stalePeekPromise = staleService.peekNextAlert()
  while (!pausedFindDeferred) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  pauseFindId = null
  await staleService.reviewAlert({
    alertId: 'ALT-900',
    actorId: 'USR-019',
    justification: 'Revisado durante leitura concorrente.',
  })
  pausedFindDeferred.resolve()

  const stalePeekResult = await stalePeekPromise
  assert(
    stalePeekResult?.id === 'ALT-901',
    'Stale peekNextAlert must discard ALT-900 and return new head ALT-901',
  )
  assert(
    JSON.stringify(staleQueue.toArray()) === JSON.stringify(['ALT-901']),
    'Stale peekNextAlert must keep ALT-901 at head of FIFO',
  )

  // 17. Dirty read em getAlert pausado antes de reviewAlert com auditoria pendente + rollback
  const dirtyGetRepo = createInMemoryAlertRepository()
  const dirtyGetQueue = createTestQueueStub()
  const dirtyGetAuditDeferred = createDeferred()
  let pauseDirtyGet = false
  let dirtyGetFindDeferred = null
  const dirtyGetService = createAlertsService({
    alertRepository: {
      save: dirtyGetRepo.save,
      update: dirtyGetRepo.update,
      findAll: dirtyGetRepo.findAll,
      has: dirtyGetRepo.has,
      async findById(id) {
        const res = await dirtyGetRepo.findById(id)
        if (pauseDirtyGet && id === 'ALT-1000') {
          dirtyGetFindDeferred = createDeferred()
          await dirtyGetFindDeferred.promise
        }
        return res
      },
    },
    alertQueue: dirtyGetQueue,
    auditWriter: {
      appendAuditEvent() {
        return dirtyGetAuditDeferred.promise
      },
    },
  })
  await dirtyGetService.createAlert({
    id: 'ALT-1000',
    policyCode: 'R01',
    subjectId: 'PO-1000',
    title: 'Teste dirty read em getAlert',
  })

  pauseDirtyGet = true
  const dirtyGetPromise = dirtyGetService.getAlert({ alertId: 'ALT-1000' })
  while (!dirtyGetFindDeferred) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  pauseDirtyGet = false

  const dirtyGetReviewPromise = dirtyGetService.reviewAlert({
    alertId: 'ALT-1000',
    actorId: 'USR-019',
    justification: 'Revisão pendente durante getAlert.',
  })
  await new Promise((resolve) => setTimeout(resolve, 5))
  dirtyGetFindDeferred.resolve()

  const dirtyGetResult = await dirtyGetPromise
  assert(
    dirtyGetResult.status === ALERT_STATUSES.OPEN,
    'getAlert paused during pending review must never return Reviewed',
  )
  dirtyGetAuditDeferred.reject(
    Object.assign(new Error('Audit fail'), { code: 'PERSISTENCE_ERROR' }),
  )
  try {
    await dirtyGetReviewPromise
  } catch {
    // esperado
  }

  // 18. Dirty read em listAlerts (caminho rápido com pendingReviewSnapshots inicialmente vazio)
  const dirtyListFastRepo = createInMemoryAlertRepository()
  const dirtyListFastQueue = createTestQueueStub()
  const dirtyListFastAudit = createDeferred()
  let pauseFastFindAll = false
  let fastFindAllDeferred = null
  const dirtyListFastService = createAlertsService({
    alertRepository: {
      save: dirtyListFastRepo.save,
      update: dirtyListFastRepo.update,
      findById: dirtyListFastRepo.findById,
      has: dirtyListFastRepo.has,
      async findAll(params) {
        const rows = await dirtyListFastRepo.findAll(params)
        if (pauseFastFindAll) {
          fastFindAllDeferred = createDeferred()
          await fastFindAllDeferred.promise
        }
        return rows
      },
    },
    alertQueue: dirtyListFastQueue,
    auditWriter: {
      appendAuditEvent() {
        return dirtyListFastAudit.promise
      },
    },
  })
  await dirtyListFastService.createAlert({
    id: 'ALT-1100',
    policyCode: 'R02',
    subjectId: 'PO-1100',
    title: 'Teste dirty read caminho rápido',
  })

  pauseFastFindAll = true
  const fastListPromise = dirtyListFastService.listAlerts({
    filters: { status: ALERT_STATUSES.REVIEWED },
  })
  while (!fastFindAllDeferred) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  pauseFastFindAll = false

  const fastReviewPromise = dirtyListFastService.reviewAlert({
    alertId: 'ALT-1100',
    actorId: 'USR-019',
    justification: 'Revisão em andamento.',
  })
  await new Promise((resolve) => setTimeout(resolve, 5))
  dirtyListFastAudit.reject(
    Object.assign(new Error('Audit fail'), { code: 'PERSISTENCE_ERROR' }),
  )
  try {
    await fastReviewPromise
  } catch {
    // esperado
  }
  fastFindAllDeferred.resolve()
  const fastListResult = await fastListPromise
  assert(
    fastListResult.length === 0,
    'listAlerts fast path must not return Reviewed after rollback',
  )

  // 19. Dirty read em listAlerts (caminho lento lendo Reviewed antes do rollback limpar snapshot)
  const dirtyListSlowRepo = createInMemoryAlertRepository()
  const dirtyListSlowQueue = createTestQueueStub()
  const dirtyListSlowAudit = createDeferred()
  let pauseSlowFindAll = false
  let slowFindAllDeferred = null
  const dirtyListSlowService = createAlertsService({
    alertRepository: {
      save: dirtyListSlowRepo.save,
      update: dirtyListSlowRepo.update,
      findById: dirtyListSlowRepo.findById,
      has: dirtyListSlowRepo.has,
      async findAll(params) {
        const rows = await dirtyListSlowRepo.findAll(params)
        if (pauseSlowFindAll) {
          slowFindAllDeferred = createDeferred()
          await slowFindAllDeferred.promise
        }
        return rows
      },
    },
    alertQueue: dirtyListSlowQueue,
    auditWriter: {
      appendAuditEvent() {
        return dirtyListSlowAudit.promise
      },
    },
  })
  await dirtyListSlowService.createAlert({
    id: 'ALT-1200',
    policyCode: 'R02',
    subjectId: 'PO-1200',
    title: 'Teste dirty read caminho lento',
  })

  const slowReviewPromise = dirtyListSlowService.reviewAlert({
    alertId: 'ALT-1200',
    actorId: 'USR-019',
    justification: 'Revisão pendente no caminho lento.',
  })
  await new Promise((resolve) => setTimeout(resolve, 5))

  pauseSlowFindAll = true
  const slowListPromise = dirtyListSlowService.listAlerts({
    filters: { status: ALERT_STATUSES.REVIEWED },
  })
  while (!slowFindAllDeferred) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  pauseSlowFindAll = false

  dirtyListSlowAudit.reject(
    Object.assign(new Error('Audit fail'), { code: 'PERSISTENCE_ERROR' }),
  )
  try {
    await slowReviewPromise
  } catch {
    // esperado
  }
  slowFindAllDeferred.resolve()
  const slowListResult = await slowListPromise
  assert(
    slowListResult.length === 0,
    'listAlerts slow path must discard stale Reviewed read after rollback',
  )

  // 20. Após falha dupla (auditoria + rollback), peekNextAlert e reviewAlert não removem da FIFO e sinalizam reconciliação
  let doubleFailPeekRejected = false
  try {
    await doubleFailService.peekNextAlert()
  } catch (error) {
    doubleFailPeekRejected =
      error.code === 'PERSISTENCE_ERROR' && error.details?.alertId === 'ALT-700'
  }
  assert(
    doubleFailPeekRejected,
    'peekNextAlert after double failure must throw PERSISTENCE_ERROR with alertId',
  )
  assert(
    JSON.stringify(doubleFailQueue.toArray()) === JSON.stringify(['ALT-700']),
    'peekNextAlert after double failure must not silently dequeue ALT-700',
  )

  const doubleFailDetail = await doubleFailService.getAlert({
    alertId: 'ALT-700',
  })
  assert(
    doubleFailDetail.status === ALERT_STATUSES.OPEN &&
      doubleFailDetail.decision === null &&
      doubleFailDetail.decisionJustification === null,
    'getAlert after double failure must not expose unconfirmed Reviewed state',
  )

  const doubleFailReviewedList = await doubleFailService.listAlerts({
    filters: { status: ALERT_STATUSES.REVIEWED },
  })
  assert(
    doubleFailReviewedList.length === 0,
    'listAlerts(Reviewed) after double failure must not expose ALT-700',
  )

  const doubleFailOpenList = await doubleFailService.listAlerts({
    filters: { status: ALERT_STATUSES.OPEN },
  })
  assert(
    doubleFailOpenList.some(
      (item) => item.id === 'ALT-700' && item.status === ALERT_STATUSES.OPEN,
    ),
    'listAlerts(Open) after double failure must keep ALT-700 as Open',
  )

  // 21. createAlert() concorrente na cauda não causa retentativas em peekNextAlert()
  const tailRepo = createInMemoryAlertRepository()
  const tailQueue = createTestQueueStub()
  let tailFindCount = 0
  let tailFindDeferred = null
  const tailService = createAlertsService({
    alertRepository: {
      save: tailRepo.save,
      update: tailRepo.update,
      findAll: tailRepo.findAll,
      has: tailRepo.has,
      async findById(id) {
        tailFindCount += 1
        if (tailFindCount === 1) {
          tailFindDeferred = createDeferred()
          await tailFindDeferred.promise
        }
        return tailRepo.findById(id)
      },
    },
    alertQueue: tailQueue,
    auditWriter: createTestAuditWriter(),
  })
  await tailService.createAlert({
    id: 'ALT-1300',
    policyCode: 'R01',
    subjectId: 'PO-1300',
    title: 'Cabeça estável',
  })

  const stablePeekPromise = tailService.peekNextAlert()
  while (!tailFindDeferred) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  await tailService.createAlert({
    id: 'ALT-1301',
    policyCode: 'R03',
    subjectId: 'SUP-1301',
    title: 'Inserido na cauda durante peekNextAlert',
  })
  tailFindDeferred.resolve()
  const stablePeek = await stablePeekPromise
  assert(
    stablePeek?.id === 'ALT-1300' && tailFindCount === 1,
    'Concurrent createAlert on tail must not cause unnecessary retries in peekNextAlert',
  )

  // 22. Falha em alertQueue.enqueue após alertRepository.save propaga PERSISTENCE_ERROR com details
  const enqueueFailRepo = createInMemoryAlertRepository()
  const enqueueFailService = createAlertsService({
    alertRepository: enqueueFailRepo,
    alertQueue: {
      enqueue() {
        throw new Error('Queue memory limit')
      },
      peek: () => null,
      dequeue: () => null,
    },
    auditWriter: createTestAuditWriter(),
  })
  let enqueueFailureCaught = false
  try {
    await enqueueFailService.createAlert({
      id: 'ALT-1400',
      policyCode: 'R02',
      subjectId: 'PO-1400',
      title: 'Falha no enqueue',
    })
  } catch (error) {
    enqueueFailureCaught =
      error.code === 'PERSISTENCE_ERROR' &&
      error.details?.alertId === 'ALT-1400' &&
      error.details?.persisted === true
  }
  assert(
    enqueueFailureCaught,
    'enqueue failure after save must throw PERSISTENCE_ERROR with alertId and persisted=true',
  )

  // 23. Entradas inválidas respeitam VALIDATION_ERROR (zero TypeError cru) e evidenceIds: null funciona
  const invalidCalls = [
    () => createAlertsService(),
    () => createAlertsService(null),
    () =>
      createAlertsService({
        alertRepository: { save: async () => ({}) },
        alertQueue: createTestQueueStub(),
        auditWriter: createTestAuditWriter(),
      }),
  ]
  for (const call of invalidCalls) {
    let caughtValidation = false
    try {
      call()
    } catch (error) {
      caughtValidation = error.code === 'VALIDATION_ERROR'
    }
    assert(
      caughtValidation,
      'Invalid createAlertsService arguments must throw VALIDATION_ERROR',
    )
  }

  const asyncInvalidCalls = [
    () => alertsService.getAlert(),
    () => alertsService.getAlert(null),
    () => alertsService.listAlerts(null),
    () => alertsService.listAlerts({ filters: { unknownKey: 'x' } }),
    () => alertsService.listAlerts({ filters: { severity: 123 } }),
    () => repository.save({ id: '   ', evidenceIds: [] }),
    () => repository.save({ id: 'ALT-BAD', evidenceIds: 'not-array' }),
    () => repository.update('ALT-100', null),
    () => repository.update('ALT-100', { evidenceIds: [123] }),
  ]
  for (const call of asyncInvalidCalls) {
    let caughtValidation = false
    try {
      await call()
    } catch (error) {
      caughtValidation = error.code === 'VALIDATION_ERROR'
    }
    assert(
      caughtValidation,
      'Invalid service/repository calls must throw VALIDATION_ERROR without TypeError',
    )
  }

  const nullEvidenceAlert = await alertsService.createAlert({
    id: 'ALT-1500',
    policyCode: 'R01',
    subjectId: 'PO-1500',
    title: 'Alerta com evidenceIds null',
    evidenceIds: null,
  })
  assert(
    Array.isArray(nullEvidenceAlert.evidenceIds) &&
      nullEvidenceAlert.evidenceIds.length === 0 &&
      nullEvidenceAlert.evidenceAvailable === false,
    'evidenceIds: null must normalize to empty array',
  )

  // 24. listAlerts({ filters: { severity: 'CRITICAL' } }) normaliza e encontra critical
  const normalizedSeverityResults = await alertsService.listAlerts({
    filters: { severity: 'CRITICAL' },
  })
  assert(
    normalizedSeverityResults.some(
      (item) => item.id === 'ALT-100' && item.severity === 'critical',
    ),
    'listAlerts must normalize severity filter case-insensitively',
  )
}

await runAlertsCoreTests()
