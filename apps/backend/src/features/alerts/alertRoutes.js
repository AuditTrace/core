import { Router } from 'express'

/**
 * Cria o roteador Express da feature `alerts` (`/api/alerts`).
 * A rota `/next` é registrada antes de `/:alertId` para evitar ambiguidade.
 *
 * @param {{
 *   alertController: {
 *     listAlerts: Function,
 *     getNextAlert: Function,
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
  router.get('/:alertId', alertController.getAlertById)
  router.post('/:alertId/reviews', alertController.reviewAlert)

  return router
}
