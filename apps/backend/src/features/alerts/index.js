/**
 * Superfície pública da feature `alerts` conforme `docs/module-contracts.md`.
 * Outros módulos devem importar apenas a partir deste arquivo.
 */
export { SEVERITY_LEVELS, classifyAlertSeverity } from './alertSeverity.js'
export { createAlertsService } from './alertService.js'
export { createInMemoryAlertRepository } from './inMemoryAlertRepository.js'
export { createSupabaseAlertRepository } from './supabaseAlertRepository.js'
