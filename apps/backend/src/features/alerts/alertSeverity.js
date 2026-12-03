/**
 * Níveis de severidade suportados para classificação de alertas.
 */
export const SEVERITY_LEVELS = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
})

const VALID_SEVERITIES = new Set(Object.values(SEVERITY_LEVELS))

/**
 * Mapeamento provisório de severidade por regra para desenvolvimento paralelo.
 * Definição definitiva depende de alinhamento com a equipe.
 */
const DEFAULT_SEVERITY_BY_POLICY = Object.freeze({
  R01: SEVERITY_LEVELS.HIGH,
  R02: SEVERITY_LEVELS.CRITICAL,
  R03: SEVERITY_LEVELS.HIGH,
  R04: SEVERITY_LEVELS.MEDIUM,
})

/**
 * Cria um erro de validação simples com `code` estável conforme `module-contracts.md`.
 *
 * @param {string} code
 * @param {string} message
 * @returns {Error & { code: string }}
 */
export function createDomainError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/**
 * Classifica a severidade do alerta com base na política violada ou valida
 * uma severidade informada explicitamente em O(1).
 *
 * Complexidade Big O: O(1) tempo, O(1) espaço.
 *
 * @param {string} policyCode
 * @param {string} [explicitSeverity]
 * @returns {'critical' | 'high' | 'medium' | 'low'}
 */
export function classifyAlertSeverity(policyCode, explicitSeverity) {
  if (explicitSeverity !== undefined && explicitSeverity !== null) {
    if (typeof explicitSeverity !== 'string') {
      throw createDomainError(
        'VALIDATION_ERROR',
        'severity must be a valid string',
      )
    }

    const normalized = explicitSeverity.trim().toLowerCase()
    if (!VALID_SEVERITIES.has(normalized)) {
      throw createDomainError(
        'VALIDATION_ERROR',
        `Invalid alert severity: ${explicitSeverity}`,
      )
    }
    return normalized
  }

  return DEFAULT_SEVERITY_BY_POLICY[policyCode] ?? SEVERITY_LEVELS.LOW
}
