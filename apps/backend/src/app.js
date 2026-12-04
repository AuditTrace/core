import express from 'express'
import { getSupabaseClient } from './config/supabase.js'
import {
  createAuditRouter,
  createAuditService,
  createSupabaseAuditRepository,
  createSupabaseEvidenceRepository,
} from './features/audit/index.js'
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

function createApp({
  auditService = createDefaultAuditService(),
  supplierService,
} = {}) {
  const app = express()
  const resolvedSupplierService =
    supplierService ?? createSupplierService(createSupplierRepository())

  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    sendSuccess(response, {
      status: 'ok',
      message: 'AuditTrace API is operational',
    })
  })

  app.use('/api/audit-events', createAuditRouter({ auditService }))
  app.use(
    '/api',
    (request, response, next) => {
      if (
        !supplierService &&
        (request.path === '/policies' || request.path.startsWith('/suppliers'))
      ) {
        response.setHeader('X-AuditTrace-Persistence', 'memory-demo')
      }
      next()
    },
    createSupplierRoutes(resolvedSupplierService),
  )
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  return app
}

const app = createApp()

export { createApp }
export default app
