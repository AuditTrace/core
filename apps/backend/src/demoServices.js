import {
  createAlertQueue,
  createAlertsService,
  createInMemoryAlertRepository,
} from './features/alerts/index.js'
import {
  createAuditService,
  createInMemoryAuditRepository,
  createInMemoryEvidenceRepository,
} from './features/audit/index.js'
import {
  createDemoActorDirectory,
  createMemoryPurchaseStore,
  createPurchaseService,
} from './features/purchases/index.js'

export function createDemoServices({
  createAlertRepository = createInMemoryAlertRepository,
  auditRepository = createInMemoryAuditRepository(),
  alertQueue = createAlertQueue(),
} = {}) {
  const repository = createMemoryPurchaseStore()
  let alertRepository = createAlertRepository()
  const actorDirectory = createDemoActorDirectory()
  const auditService = createAuditService({
    auditRepository,
    evidenceRepository: createInMemoryEvidenceRepository(),
  })
  let activeTransaction

  const alertsService = createAlertsService({
    alertRepository: {
      async save(alert) {
        // Stage alert writes in a private repository so a failed audit write
        // can discard the draft without touching confirmed data or the FIFO.
        const draft = createAlertRepository()
        for (const confirmedAlert of await alertRepository.findAll()) {
          await draft.save(confirmedAlert)
        }
        const savedAlert = await draft.save(alert)
        activeTransaction.alertRepository = draft
        activeTransaction.alert = savedAlert
        return savedAlert
      },
      update: (alertId, updates) => alertRepository.update(alertId, updates),
      findById: (alertId) => alertRepository.findById(alertId),
      findAll: (params) => alertRepository.findAll(params),
      has: (alertId) => alertRepository.has(alertId),
    },
    alertQueue: {
      ...alertQueue,
      enqueue(alertId) {
        activeTransaction.pendingAlertId = alertId
        return alertQueue.size() + 1
      },
    },
    auditWriter: auditService,
  })

  const purchaseService = createPurchaseService({
    repository: {
      ...repository,
      async changeAmount(input, options) {
        const result = await repository.changeAmount(input, options)
        if (options?.transaction) {
          options.transaction.approvalChange = {
            invalidatedApprovalId: result.invalidatedApproval.id,
            approvedAmountCents: result.invalidatedApproval.approvedAmountCents,
            newAmountCents: result.purchase.amountCents,
          }
        }
        return result
      },
    },
    actorDirectory,
    createAlert: alertsService.createAlert,
    async appendAuditEvent(input, { transaction }) {
      for (const operation of transaction.operations) operation.prepare?.()

      const { alert, approvalChange } = transaction
      const evidenceData = alert
        ? { alertId: alert.id, purchaseId: input.entityId, ...approvalChange }
        : input.evidenceData
      return auditService.appendAuditEvent({ ...input, evidenceData })
    },
    listAlerts: alertsService.listAlerts,
    listAuditEvents: auditService.listAuditEvents,
    async runInTransaction(callback) {
      const operations = []
      const transaction = {
        operations,
        stage(operation) {
          operations.push(operation)
        },
      }
      activeTransaction = transaction

      try {
        const result = await callback(transaction)
        // Audit is the final fallible write. Purchase changes are prepared,
        // and only synchronous publication remains while callers wait.
        for (const operation of operations) operation.commit()
        if (transaction.alertRepository) {
          alertQueue.enqueue(transaction.pendingAlertId)
          alertRepository = transaction.alertRepository
        }
        return result
      } finally {
        activeTransaction = undefined
      }
    },
  })

  async function reviewAlert(params) {
    const actorId = typeof params?.actorId === 'string' && params.actorId.trim()
    if (actorId && !(await actorDirectory.getActor(actorId))) {
      throw Object.assign(new Error('Demo actor not found.'), {
        code: 'NOT_FOUND',
      })
    }
    return alertsService.reviewAlert(params)
  }

  // Serialize the demo's public calls so no request can observe a staged
  // purchase, alert or FIFO change while another request is completing it.
  let tail = Promise.resolve()
  function serialize(service) {
    return Object.fromEntries(
      Object.entries(service).map(([name, method]) => [
        name,
        (...args) => {
          const result = tail.then(() => method(...args))
          tail = result.catch(() => {})
          return result
        },
      ]),
    )
  }

  return {
    purchaseService: serialize(purchaseService),
    alertsService: serialize({ ...alertsService, reviewAlert }),
    auditService: serialize(auditService),
  }
}
