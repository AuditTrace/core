/**
 * Superfície pública da feature `alerts` conforme `docs/module-contracts.md`.
 * Outros módulos devem importar apenas a partir deste arquivo.
 */
export { SEVERITY_LEVELS, classifyAlertSeverity } from './alertSeverity.js'
export {
  ALERT_STATUSES,
  REVIEW_DECISIONS,
  createAlertsService,
} from './alertService.js'
export { createInMemoryAlertRepository } from './inMemoryAlertRepository.js'
export { createSupabaseAlertRepository } from './supabaseAlertRepository.js'
export { createAlertQueue } from './alertQueue.js'
export { createAlertController } from './alertController.js'
export { createAlertRoutes } from './alertRoutes.js'
