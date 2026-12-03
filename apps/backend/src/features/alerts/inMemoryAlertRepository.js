import { createDomainError } from './alertSeverity.js'

/**
 * Cria uma cópia rasa do alerta e do array `evidenceIds` para evitar mutação
 * externa do registro armazenado. Custo O(1 + k), onde k = `evidenceIds.length`.
 *
 * @param {object} alert
 * @returns {object}
 */
function cloneAlert(alert) {
  return {
    ...alert,
    evidenceIds: [...alert.evidenceIds],
  }
}

/**
 * Verifica se um alerta atende aos filtros simples informados.
 *
 * @param {object} alert
 * @param {object} [filters]
 * @returns {boolean}
 */
function matchesFilters(alert, filters = {}) {
  if (filters.policyCode && alert.policyCode !== filters.policyCode) {
    return false
  }
  if (filters.severity && alert.severity !== filters.severity) {
    return false
  }
  if (filters.status && alert.status !== filters.status) {
    return false
  }
  if (filters.subjectId && alert.subjectId !== filters.subjectId) {
    return false
  }
  return true
}

/**
 * Repositório em memória (mock descartável) para a feature `alerts`.
 * Utiliza `Map` para indexação e busca por ID em O(1) médio.
 *
 * Complexidade Big O (considerando k = quantidade de evidências por alerta):
 * - save:     O(1 + k) médio em tempo e espaço (devido à cópia de `evidenceIds`)
 * - update:   O(1 + k) médio em tempo e espaço (devido à cópia de `evidenceIds`)
 * - findById: O(1 + k) médio em tempo e espaço (devido à cópia de `evidenceIds`)
 * - has:      O(1) médio em tempo e espaço (não realiza cópia)
 * - findAll:  O(n + E) em tempo e espaço, onde n = total de alertas e E = total de evidências copiadas
 */
export function createInMemoryAlertRepository() {
  /** @type {Map<string, object>} */
  const alertsById = new Map()

  /**
   * Persiste um novo alerta em memória, rejeitando IDs duplicados.
   *
   * @param {object} alert
   * @returns {Promise<object>}
   */
  async function save(alert) {
    if (!alert?.id) {
      throw createDomainError('VALIDATION_ERROR', 'Alert id is required')
    }

    if (alertsById.has(alert.id)) {
      throw createDomainError(
        'CONFLICT',
        `Alert id already exists: ${alert.id}`,
      )
    }

    const stored = cloneAlert(alert)
    alertsById.set(stored.id, stored)
    return cloneAlert(stored)
  }

  /**
   * Busca um alerta pelo ID em O(1 + k) médio.
   *
   * @param {string} alertId
   * @returns {Promise<object | null>}
   */
  async function findById(alertId) {
    const found = alertsById.get(alertId)
    return found ? cloneAlert(found) : null
  }

  /**
   * Verifica se um ID já existe no repositório em O(1) médio.
   *
   * @param {string} alertId
   * @returns {boolean}
   */
  function has(alertId) {
    return alertsById.has(alertId)
  }

  /**
   * Lista os alertas armazenados aplicando filtros opcionais em O(n + E).
   *
   * @param {{ filters?: object }} [params]
   * @returns {Promise<object[]>}
   */
  async function findAll({ filters } = {}) {
    const result = []
    for (const alert of alertsById.values()) {
      if (matchesFilters(alert, filters)) {
        result.push(cloneAlert(alert))
      }
    }
    return result
  }

  /**
   * Atualiza um alerta existente pelo ID em O(1 + k) médio.
   *
   * @param {string} alertId
   * @param {object} updates
   * @returns {Promise<object>}
   */
  async function update(alertId, updates) {
    const existing = alertsById.get(alertId)
    if (!existing) {
      throw createDomainError('NOT_FOUND', `Alert not found: ${alertId}`)
    }

    const updated = cloneAlert({
      ...existing,
      ...updates,
      id: existing.id,
    })

    alertsById.set(alertId, updated)
    return cloneAlert(updated)
  }

  return {
    save,
    update,
    findById,
    has,
    findAll,
  }
}
