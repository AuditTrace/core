import { Router } from 'express'

/**
 * Cria o roteador Express da feature `alerts` (`/api/alerts`).
 * As rotas fixas da fila são registradas antes de `/:alertId`.
 *
 * @param {{
 *   alertController: {
 *     listAlerts: Function,
 *     getNextAlert: Function,
 *     getReviewQueueSnapshot: Function,
 *     getAlertById: Function,
 *     reviewAlert: Function
 *   }
 * }} dependencies
 * @returns {import('express').Router}
 */
export function createAlertRoutes({ alertController }) {
  if (!alertController) {
    throw new Error('alertController dependency is required')
  }

  const router = Router()

  router.get('/', alertController.listAlerts)
  router.get('/next', alertController.getNextAlert)
  router.get('/queue/snapshot', alertController.getReviewQueueSnapshot)
  router.get('/:alertId', alertController.getAlertById)
  router.post('/:alertId/reviews', alertController.reviewAlert)

  return router
}
