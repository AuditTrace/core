import express from 'express'
import { getSupabaseClient } from './config/supabase.js'
import { createDemoServices } from './demoServices.js'
import {
  createAlertController,
  createAlertRoutes,
} from './features/alerts/index.js'
import {
  createAuditRouter,
  createAuditService,
  createSupabaseAuditRepository,
  createSupabaseEvidenceRepository,
} from './features/audit/index.js'
import { createPurchasesRouter } from './features/purchases/index.js'
import {
  createSupplierRepository,
  createSupplierRoutes,
  createSupplierService,
} from './features/suppliers/index.js'
import {
  apiErrorHandler,
  apiNotFoundHandler,
  sendSuccess,
} from './shared/http/apiResponses.js'

function createDefaultAuditService() {
  return createAuditService({
    auditRepository: createSupabaseAuditRepository({
      clientProvider: getSupabaseClient,
    }),
    evidenceRepository: createSupabaseEvidenceRepository({
      clientProvider: getSupabaseClient,
    }),
  })
}

function markMemoryDemo(_request, response, next) {
  response.setHeader('X-AuditTrace-Persistence', 'memory-demo')
  next()
}

const demoServiceMethods = {
  purchaseService: [
    'listPurchases',
    'listDemoActors',
    'getPurchase',
    'getPurchaseHistory',
    'getPurchaseTrace',
    'changePurchaseAmount',
    'approvePurchase',
    'rejectPurchase',
    'createPurchase',
  ],
  supplierService: [
    'listSuppliers',
    'createSupplier',
    'getSupplier',
    'updateSupplier',
    'deleteSupplier',
    'recordSecurityAssessment',
    'addDependency',
    'removeDependency',
    'analyzeSupplierDependencies',
    'runSupplierRiskChecks',
    'listPolicies',
  ],
  alertsService: ['listAlerts', 'peekNextAlert', 'getAlert', 'reviewAlert'],
  auditService: ['listAuditEvents', 'createEvidence', 'listEvidence'],
}

function validateDemoServices(services) {
  for (const [name, methods] of Object.entries(demoServiceMethods)) {
    if (
      !services?.[name] ||
      methods.some((method) => typeof services[name][method] !== 'function')
    ) {
      throw new TypeError(`Incomplete integrated demo composition: ${name}.`)
    }
  }
  return services
}

function createDemoAlertsView({ alertsService, auditService }) {
  function project(alert, evidenceByAlert) {
    if (!alert) return alert
    const evidenceIds = [...(evidenceByAlert.get(alert.id) ?? [])]
    return {
      ...alert,
      evidenceIds,
      evidenceAvailable: evidenceIds.length > 0,
    }
  }

  async function evidenceByAlert() {
    const evidence = await auditService.listEvidence()
    const byAlert = new Map()
    for (const item of evidence) {
      if (!item.alertId) continue
      const ids = byAlert.get(item.alertId) ?? new Set()
      ids.add(item.id)
      byAlert.set(item.alertId, ids)
    }
    return byAlert
  }

  return {
    ...alertsService,
    async listAlerts(...args) {
      const alerts = await alertsService.listAlerts(...args)
      const links = await evidenceByAlert()
      return alerts.map((alert) => project(alert, links))
    },
    async getAlert(...args) {
      const alert = await alertsService.getAlert(...args)
      return project(alert, await evidenceByAlert())
    },
    async peekNextAlert(...args) {
      const alert = await alertsService.peekNextAlert(...args)
      return project(alert, await evidenceByAlert())
    },
    async reviewAlert(...args) {
      const result = await alertsService.reviewAlert(...args)
      try {
        return {
          ...result,
          alert: project(result.alert, await evidenceByAlert()),
        }
      } catch {
        // The review and FIFO update already succeeded. Do not report a false
        // failure that could prompt a duplicate submission.
        console.warn('Demo alert review completed; evidence projection failed.')
        return result
      }
    },
  }
}

function createApp({
  demo = false,
  auditService,
  demoDependencies,
  preparedDemoServices,
  supplierService,
} = {}) {
  if (
    (demo && (auditService || supplierService)) ||
    (!demo && preparedDemoServices !== undefined)
  ) {
    throw new TypeError(
      'The integrated demo uses its own in-memory audit and supplier services.',
    )
  }

  const app = express()
  const demoServices = demo
    ? validateDemoServices(
        preparedDemoServices === undefined
          ? createDemoServices(demoDependencies)
          : preparedDemoServices,
      )
    : null
  const resolvedSupplierService =
    demoServices !== null
      ? demoServices.supplierService
      : (supplierService ?? createSupplierService(createSupplierRepository()))

  if (demoServices) {
    app.use('/api', markMemoryDemo)
  } else if (!supplierService) {
    app.use(['/api/suppliers', '/api/policies'], markMemoryDemo)
  }

  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    sendSuccess(response, {
      status: 'ok',
      message: demo
        ? 'AuditTrace demo API is operational (in-memory data)'
        : 'AuditTrace API is operational',
    })
  })

  if (demoServices) {
    const { purchaseService } = demoServices
    const alertController = createAlertController({
      alertsService: createDemoAlertsView(demoServices),
    })
    app.use('/api/purchases', createPurchasesRouter(purchaseService))
    app.use('/api/alerts', createAlertRoutes({ alertController }))
  }

  app.use(
    '/api/audit-events',
    createAuditRouter({
      auditService:
        demoServices !== null
          ? demoServices.auditService
          : (auditService ?? createDefaultAuditService()),
    }),
  )

  app.use('/api', createSupplierRoutes(resolvedSupplierService))
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  return app
}

const app = createApp()

export { createApp }
export default app
