import {
  createAuditLinkedList,
  createAuditService,
  createInMemoryAuditRepository,
  createInMemoryEvidenceRepository,
} from './index.js'

/**
 * Usa `console.assert` e lança erro para que falhas retornem código não zero.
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

function expectCode(operation, code, message) {
  return operation()
    .then(() => assert(false, message))
    .catch((error) => assert(error.code === code, message))
}

function createTestService() {
  return createAuditService({
    auditRepository: createInMemoryAuditRepository(),
    evidenceRepository: createInMemoryEvidenceRepository(),
  })
}

async function runAuditTests() {
  const list = createAuditLinkedList()
  assert(list.isEmpty(), 'A new audit list must be empty')
  assert(list.size() === 0, 'A new audit list must have size 0')
  assert(list.getLast() === null, 'An empty audit list must have no tail')
  assert(list.findById('missing') === null, 'Missing IDs must return null')
  assert(list.toArray().length === 0, 'An empty list must convert to []')

  const first = { id: 'EVT-001', eventType: 'created' }
  const second = { id: 'EVT-002', eventType: 'updated' }
  assert(list.append(first) === 1, 'append must return the new size')
  assert(list.append(second) === 2, 'append must preserve the tail pointer')
  assert(list.getLast() === second, 'getLast must return the latest event')
  assert(list.findById('EVT-001') === first, 'findById must find the event')
  assert(
    list.findById(' EVT-001 ') === first,
    'findById must trim surrounding whitespace',
  )
  assert(
    JSON.stringify(list.toArray()) === JSON.stringify([first, second]),
    'toArray must preserve insertion order',
  )

  let duplicateRejected = false
  try {
    list.append(first)
  } catch {
    duplicateRejected = true
  }
  assert(duplicateRejected, 'The linked list must reject duplicate IDs')
  assert(list.size() === 2, 'Rejected appends must not change the list')

  list.clear()
  assert(list.isEmpty(), 'clear must reset the list')
  assert(list.getLast() === null, 'clear must reset the tail')
  assert(list.findById('EVT-001') === null, 'clear must reset the ID index')

  let invalidNodeRejected = false
  try {
    list.append({ eventType: 'missing id' })
  } catch (error) {
    invalidNodeRejected = error instanceof TypeError
  }
  assert(invalidNodeRejected, 'The linked list must require an event ID')
  assert(
    list.append({ id: 'EVT-003' }) === 1,
    'The list must accept new events after clear',
  )

  const service = createTestService()
  const firstPersisted = await service.appendAuditEvent({
    eventType: 'purchase_created',
    entityType: 'purchase_order',
    entityId: 'PO-1042',
    actorId: 'USR-018',
    details: 'Compra criada.',
    evidenceData: { source: 'test' },
  })
  const secondPersisted = await service.appendAuditEvent({
    eventType: 'supplier_reviewed',
    entityType: 'supplier',
    entityId: 'SUP-001',
  })

  assert(firstPersisted.previousEventId === null, 'The first event is the root')
  assert(
    secondPersisted.previousEventId === firstPersisted.id,
    'New events must link to the persisted tail',
  )
  assert(
    secondPersisted.sequenceNumber > firstPersisted.sequenceNumber,
    'Persisted sequence numbers must increase',
  )
  assert(
    secondPersisted.evidenceData === null,
    'Missing evidenceData must be normalized to null',
  )
  let savedEvent
  const normalizationService = createAuditService({
    auditRepository: {
      async save(event) {
        savedEvent = event
        return { ...event }
      },
      async findById() {
        return null
      },
      async findLast() {
        return null
      },
      async findAll() {
        return []
      },
    },
    evidenceRepository: createInMemoryEvidenceRepository(),
  })
  await normalizationService.appendAuditEvent({
    eventType: 'evidence_omitted',
    entityType: 'purchase_order',
    entityId: 'PO-1042',
  })
  assert(
    savedEvent.evidenceData === null,
    'appendAuditEvent must persist null for omitted evidenceData',
  )

  const purchaseEvents = await service.listAuditEvents({
    purchaseId: 'PO-1042',
  })
  assert(
    purchaseEvents.length === 1 && purchaseEvents[0].id === firstPersisted.id,
    'purchaseId must filter events for that purchase',
  )

  const descendingEvents = await service.listAuditEvents({ order: 'desc' })
  assert(
    descendingEvents[0].id === secondPersisted.id,
    'Descending order must reverse the persistent sequence',
  )

  const copiedEvent = descendingEvents[1]
  copiedEvent.evidenceData.source = 'changed'
  const refreshedEvents = await service.listAuditEvents({
    purchaseId: 'PO-1042',
  })
  assert(
    refreshedEvents[0].evidenceData.source === 'test',
    'Returned JSON must not mutate persisted audit history',
  )

  await expectCode(
    () =>
      service.listAuditEvents({
        purchaseId: 'PO-1042',
        supplierId: 'SUP-001',
      }),
    'VALIDATION_ERROR',
    'purchaseId and supplierId cannot be combined',
  )
  await expectCode(
    () => service.listAuditEvents({ order: null }),
    'VALIDATION_ERROR',
    'A null order must be rejected',
  )
  await expectCode(
    () =>
      service.appendAuditEvent({
        eventType: 'invalid_entity',
        entityType: 'unknown',
        entityId: 'X-001',
      }),
    'VALIDATION_ERROR',
    'Unsupported entity types must be rejected',
  )

  const concurrentService = createTestService()
  const [concurrentFirst, concurrentSecond] = await Promise.all([
    concurrentService.appendAuditEvent({
      eventType: 'first',
      entityType: 'purchase_order',
      entityId: 'PO-1042',
    }),
    concurrentService.appendAuditEvent({
      eventType: 'second',
      entityType: 'purchase_order',
      entityId: 'PO-1042',
    }),
  ])
  assert(
    concurrentSecond.previousEventId === concurrentFirst.id,
    'Concurrent appends in one service must be serialized into one chain',
  )
  const nullOptionsEvent = await concurrentService.appendAuditEvent(
    {
      eventType: 'third',
      entityType: 'purchase_order',
      entityId: 'PO-1042',
    },
    null,
  )
  assert(
    nullOptionsEvent.previousEventId === concurrentSecond.id,
    'appendAuditEvent must accept null options',
  )

  const danglingRepository = createInMemoryAuditRepository()
  await expectCode(
    () =>
      danglingRepository.save({
        id: 'EVT-DANGLING',
        previousEventId: 'EVT-MISSING',
      }),
    'NOT_FOUND',
    'An unknown predecessor must return NOT_FOUND',
  )
  const conflictRepository = createInMemoryAuditRepository()
  await conflictRepository.save({ id: 'EVT-ROOT', previousEventId: null })
  await expectCode(
    () =>
      conflictRepository.save({ id: 'EVT-SECOND-ROOT', previousEventId: null }),
    'CONFLICT',
    'A duplicate root must return CONFLICT',
  )
  await conflictRepository.save({
    id: 'EVT-CHILD',
    previousEventId: 'EVT-ROOT',
  })
  await expectCode(
    () =>
      conflictRepository.save({
        id: 'EVT-SECOND-CHILD',
        previousEventId: 'EVT-ROOT',
      }),
    'CONFLICT',
    'A duplicate successor must return CONFLICT',
  )
  await expectCode(
    () => conflictRepository.save({ id: 'EVT-ROOT', previousEventId: null }),
    'CONFLICT',
    'A duplicate event ID must return CONFLICT',
  )

  const failingService = createAuditService({
    auditRepository: {
      async findAll() {
        return []
      },
      async findLast() {
        return null
      },
      async findById() {
        return null
      },
      async save() {
        const error = new Error('test persistence failure')
        error.code = 'PERSISTENCE_ERROR'
        throw error
      },
    },
    evidenceRepository: createInMemoryEvidenceRepository(),
  })
  await expectCode(
    () =>
      failingService.appendAuditEvent({
        eventType: 'must_not_appear',
        entityType: 'purchase_order',
        entityId: 'PO-1042',
      }),
    'PERSISTENCE_ERROR',
    'Persistence failure must reject the append',
  )
  assert(
    (await failingService.listAuditEvents()).length === 0,
    'A failed insert must not update the linked-list projection',
  )

  const inconsistentService = createAuditService({
    auditRepository: {
      async findAll() {
        return [null]
      },
      async findLast() {
        return null
      },
      async findById() {
        return null
      },
      async save() {
        throw new Error('Not used in this test')
      },
    },
    evidenceRepository: createInMemoryEvidenceRepository(),
  })
  await expectCode(
    () => inconsistentService.listAuditEvents(),
    'PERSISTENCE_ERROR',
    'The service must reject null rows in persisted audit history',
  )

  const evidence = await service.createEvidence(
    {
      auditEventId: firstPersisted.id,
      title: 'Registro da compra',
      externalReference: 'DOC-01',
    },
    null,
  )
  assert(
    evidence.auditEventId === firstPersisted.id,
    'Evidence must retain its audit event reference',
  )
  assert(
    (await service.listEvidence({ auditEventId: firstPersisted.id })).length ===
      1,
    'Evidence must be filterable by audit event',
  )
  await expectCode(
    () => service.createEvidence({ title: 'Sem vínculo' }),
    'VALIDATION_ERROR',
    'Evidence must have at least one parent reference',
  )
  await expectCode(
    () =>
      service.createEvidence({
        auditEventId: 'EVT-MISSING',
        title: 'Vínculo inexistente',
      }),
    'NOT_FOUND',
    'Evidence cannot reference an unknown audit event',
  )

  let auditLookupCount = 0
  const validationBeforeIoService = createAuditService({
    auditRepository: {
      async save() {
        throw new Error('Not used in this test')
      },
      async findById() {
        auditLookupCount += 1
        return null
      },
      async findLast() {
        return null
      },
      async findAll() {
        return []
      },
    },
    evidenceRepository: {
      async save() {
        throw new Error('Not used in this test')
      },
      async findAll() {
        return []
      },
    },
  })
  await expectCode(
    () =>
      validationBeforeIoService.createEvidence({
        auditEventId: 'EVT-001',
        title: ' ',
      }),
    'VALIDATION_ERROR',
    'Evidence title must be validated before audit repository I/O',
  )
  await expectCode(
    () =>
      validationBeforeIoService.createEvidence({
        auditEventId: 'EVT-001',
        title: 'Documento',
        externalReference: ' ',
      }),
    'VALIDATION_ERROR',
    'Evidence externalReference must be validated before audit repository I/O',
  )
  assert(
    auditLookupCount === 0,
    'Invalid evidence must not query the audit repository',
  )

  const savedEvidence = { id: 'EVD-SAVED', title: 'Documento' }
  const evidenceCopyService = createAuditService({
    auditRepository: createInMemoryAuditRepository(),
    evidenceRepository: {
      async save() {
        return savedEvidence
      },
      async findAll() {
        return []
      },
    },
  })
  const returnedEvidence = await evidenceCopyService.createEvidence(
    { alertId: 'ALR-001', title: 'Documento' },
    null,
  )
  assert(
    returnedEvidence !== savedEvidence,
    'createEvidence must return a shallow copy of the saved record',
  )

  const invalidSavedEvidenceService = createAuditService({
    auditRepository: createInMemoryAuditRepository(),
    evidenceRepository: {
      async save() {
        return null
      },
      async findAll() {
        return []
      },
    },
  })
  await expectCode(
    () =>
      invalidSavedEvidenceService.createEvidence({
        alertId: 'ALR-001',
        title: 'Documento',
      }),
    'PERSISTENCE_ERROR',
    'The service must reject an invalid saved evidence record',
  )

  const nullEvidenceService = createAuditService({
    auditRepository: createInMemoryAuditRepository(),
    evidenceRepository: {
      async save() {
        throw new Error('Not used in this test')
      },
      async findAll() {
        return [null]
      },
    },
  })
  await expectCode(
    () => nullEvidenceService.listEvidence(),
    'PERSISTENCE_ERROR',
    'The service must reject null evidence records',
  )
}

await runAuditTests()
