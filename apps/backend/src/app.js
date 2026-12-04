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

function createApp({ demo = false, auditService, demoDependencies } = {}) {
  if (demo && auditService) {
    throw new TypeError(
      'The integrated demo uses its own in-memory audit service.',
    )
  }

  const app = express()
  const demoServices = demo ? createDemoServices(demoDependencies) : null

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
        demoServices?.auditService ??
        auditService ??
        createDefaultAuditService(),
    }),
  )
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  return app
}

const app = createApp()

export { createApp }
export default app
