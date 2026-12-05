// The integrated demo derives the Alert HTTP projection from the same
// evidence records as the dashboard. An audit event alone is trace context.
export function createDemoAlertViews(alertsService, auditService) {
  async function indexEvidence(alertId) {
    const byAlert = new Map()
    for (const record of await auditService.listEvidence({ alertId })) {
      if (
        !record.alertId ||
        !record.id ||
        (alertId && record.alertId !== alertId)
      )
        continue
      const ids = byAlert.get(record.alertId) ?? new Set()
      ids.add(record.id)
      byAlert.set(record.alertId, ids)
    }
    return byAlert
  }

  function withEvidence(alert, byAlert) {
    const evidenceIds = [...(byAlert.get(alert.id) ?? [])]
    return { ...alert, evidenceIds, evidenceAvailable: evidenceIds.length > 0 }
  }

  return {
    async listAlerts(params) {
      const alerts = await alertsService.listAlerts(params)
      if (!alerts.length) return alerts
      const byAlert = await indexEvidence()
      return alerts.map((alert) => withEvidence(alert, byAlert))
    },
    async getAlert(params) {
      const alert = await alertsService.getAlert(params)
      return withEvidence(alert, await indexEvidence(alert.id))
    },
    async peekNextAlert() {
      const alert = await alertsService.peekNextAlert()
      return alert && withEvidence(alert, await indexEvidence(alert.id))
    },
    async getReviewQueueSnapshot() {
      const { count, head } = await alertsService.getReviewQueueSnapshot()
      return {
        count,
        head: head && withEvidence(head, await indexEvidence(head.id)),
      }
    },
    async reviewAlert(params) {
      const alertId =
        typeof params?.alertId === 'string' && params.alertId.trim()
      // The shared executor holds this read and the review together. Finish
      // the fallible lookup before review so it cannot turn a committed review
      // into an HTTP failure.
      const byAlert = alertId ? await indexEvidence(alertId) : new Map()
      const result = await alertsService.reviewAlert(params)
      return { ...result, alert: withEvidence(result.alert, byAlert) }
    },
  }
}
