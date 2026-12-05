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
import { createDashboardRouter } from './features/dashboard/index.js'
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
import { createCorsMiddleware } from './shared/http/cors.js'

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
  alertsService: [
    'listAlerts',
    'peekNextAlert',
    'getReviewQueueSnapshot',
    'getAlert',
    'reviewAlert',
  ],
  auditService: ['listAuditEvents', 'createEvidence', 'listEvidence'],
  dashboardService: ['getDashboardSummary'],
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

function createApp({
  demo = false,
  auditService,
  corsOrigins,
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
  app.use(createCorsMiddleware(corsOrigins))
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
    const { purchaseService, alertsService } = demoServices
    const alertController = createAlertController({ alertsService })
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

  app.use(
    '/api/dashboard',
    createDashboardRouter(demoServices?.dashboardService),
  )
  app.use('/api', createSupplierRoutes(resolvedSupplierService))
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  return app
}

const app = createApp()

export { createApp }
export default app
