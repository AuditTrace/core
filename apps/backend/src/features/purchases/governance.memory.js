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
        createdAt: new Date().toISOString(),
      }
      if (transaction) {
        transaction.stage({ commit: () => alerts.push(alert) })
      } else {
        alerts.push(alert)
      }
      return alert
    },
    async appendAuditEvent(input, { transaction } = {}) {
      const auditEvent = {
        id: randomUUID(),
        ...input,
        createdAt: new Date().toISOString(),
      }
      if (transaction) {
        transaction.stage({ commit: () => auditEvents.push(auditEvent) })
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
      for (const operation of staged) operation.prepare?.()
      for (const operation of staged) operation.commit()
      return result
    },
    async listAlerts({ filters } = {}) {
      return alerts.filter((alert) =>
        Object.entries(filters ?? {}).every(
          ([key, value]) => alert[key] === value,
        ),
      )
    },
    async listAuditEvents({ purchaseId } = {}) {
      return auditEvents.filter(
        (event) => !purchaseId || event.entityId === purchaseId,
      )
    },
  }
}
