import { randomUUID } from 'node:crypto'

// Mock explícito para a demonstração local. Não representa persistência real.
export function createMemoryGovernanceMock() {
  const alerts = []
  const auditEvents = []

  return {
    alerts,
    auditEvents,
    async createAlert(input, { transaction } = {}) {
      const alert = {
        id: randomUUID(),
        ...input,
      }
      if (transaction) {
        transaction.stage(() => alerts.push(alert))
      } else {
        alerts.push(alert)
      }
      return alert
    },
    async appendAuditEvent(input, { transaction } = {}) {
      const auditEvent = {
        id: randomUUID(),
        ...input,
      }
      if (transaction) {
        transaction.stage(() => auditEvents.push(auditEvent))
      } else {
        auditEvents.push(auditEvent)
      }
      return auditEvent
    },
    async runInTransaction(callback) {
      const staged = []
      const result = await callback({
        stage: (operation) => staged.push(operation),
      })
      for (const operation of staged) {
        operation()
      }
      return result
    },
  }
}
