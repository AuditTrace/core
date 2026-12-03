import { createDomainError } from './alertSeverity.js'

/**
 * Cria uma cópia rasa do alerta para evitar mutação externa do registro armazenado.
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
 * Repositório em memória (mock descartável) para a feature `alerts`.
 * Utiliza `Map` para indexação e busca por ID em O(1) médio.
 *
 * Complexidade Big O:
 * - save:     O(1) médio em tempo e espaço
 * - findById: O(1) médio em tempo, O(1) espaço
 * - has:      O(1) médio em tempo, O(1) espaço
 * - findAll:  O(n) tempo e espaço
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
   * Busca um alerta pelo ID em O(1) médio.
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
   * Lista todos os alertas armazenados em O(n).
   *
   * @returns {Promise<object[]>}
   */
  async function findAll() {
    return Array.from(alertsById.values(), cloneAlert)
  }

  return {
    save,
    findById,
    has,
    findAll,
  }
}
