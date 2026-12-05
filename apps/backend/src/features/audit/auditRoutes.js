import { Router } from 'express'
import { createAuditController } from './auditController.js'

/**
 * Monta os endpoints públicos da feature `audit`.
 *
 * @param {{ auditService: object }} dependencies
 */
export function createAuditRouter({ auditService }) {
  const router = Router()
  const controller = createAuditController({ auditService })

  router.get('/', controller.listAuditEvents)
  return router
}
