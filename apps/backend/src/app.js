import express from 'express'
import { getSupabaseClient } from './config/supabase.js'
import {
  createAuditRouter,
  createAuditService,
  createSupabaseAuditRepository,
  createSupabaseEvidenceRepository,
} from './features/audit/index.js'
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

function createApp({ auditService = createDefaultAuditService() } = {}) {
  const app = express()

  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    sendSuccess(response, {
      status: 'ok',
      message: 'AuditTrace API is operational',
    })
  })

  app.use('/api/audit-events', createAuditRouter({ auditService }))
  app.use(apiNotFoundHandler)
  app.use(apiErrorHandler)

  return app
}

const app = createApp()

export { createApp }
export default app
