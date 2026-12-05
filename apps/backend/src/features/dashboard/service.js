import { ALERT_STATUSES, SEVERITY_LEVELS } from '../alerts/index.js'

const severities = Object.values(SEVERITY_LEVELS).reverse()
const severityRank = new Map(
  severities.map((severity, rank) => [severity, rank]),
)
const recentLimit = 4

function severityCounts() {
  return Object.fromEntries(
    severities.map((severity) => [severity, { total: 0, open: 0 }]),
  )
}

function policyCounts(code, name = code) {
  return {
    code,
    name,
    total: 0,
    open: 0,
    bySeverity: severityCounts(),
    evidenceCoverage: { numerator: 0, denominator: 0, ratio: null },
  }
}

function latest(records, compareTie) {
  const window = []
  for (const record of records) {
    const parsed = Date.parse(record.createdAt)
    const time = Number.isNaN(parsed) ? -Infinity : parsed
    const index = window.findIndex(
      (item) =>
        time > item.time ||
        (time === item.time && compareTie(record, item.record) < 0),
    )
    if (index !== -1) window.splice(index, 0, { time, record })
    else if (window.length < recentLimit) window.push({ time, record })
    if (window.length > recentLimit) window.pop()
  }
  return window.map(({ record }) => record)
}

function auditEventsByAlert(alerts, auditEvents) {
  const byId = new Map(alerts.map((alert) => [alert.id, alert]))
  const relatedEventsByAlert = new Map()

  for (const event of auditEvents) {
    const alert = byId.get(event.evidenceData?.alertId)
    // R01/R02 attach structured trace details to their audit events.
    if (
      alert &&
      event.entityType === alert.subjectType &&
      event.entityId === alert.subjectId &&
      event.relatedPolicyCode === alert.policyCode
    ) {
      const events = relatedEventsByAlert.get(alert.id) ?? []
      events.push(event.id)
      relatedEventsByAlert.set(alert.id, events)
    }
  }
  return relatedEventsByAlert
}

function summarize({ purchases, suppliers, policies, alerts, auditEvents }) {
  const purchaseCounts = { pending_approval: 0, approved: 0, rejected: 0 }
  const supplierByPurchase = new Map()
  let pendingAmountCents = 0n
  for (const purchase of purchases) {
    purchaseCounts[purchase.status] += 1
    supplierByPurchase.set(purchase.id, purchase.supplierId)
    if (purchase.status === 'pending_approval') {
      pendingAmountCents += BigInt(purchase.amountCents)
    }
  }

  const suppliersById = new Map(
    suppliers.map((supplier) => [supplier.id, supplier]),
  )
  const byRiskLevel = { low: 0, medium: 0, high: 0, unassessed: 0 }
  let criticalSuppliers = 0
  for (const supplier of suppliers) {
    if (supplier.criticality === 'critical') criticalSuppliers += 1
    byRiskLevel[supplier.riskLevel] += 1
  }

  const bySeverity = severityCounts()
  const byPolicy = new Map(
    policies.map(({ code, name }) => [code, policyCounts(code, name)]),
  )
  const auditLinks = auditEventsByAlert(alerts, auditEvents)
  const affected = new Map()
  const openAlerts = []
  for (const alert of alerts) {
    const { policyCode, severity, status, subjectType, subjectId } = alert
    if (!byPolicy.has(policyCode))
      byPolicy.set(policyCode, policyCounts(policyCode))
    const policy = byPolicy.get(policyCode)
    policy.total += 1
    bySeverity[severity].total += 1
    policy.bySeverity[severity].total += 1
    if (alert.evidenceIds.length > 0) {
      policy.evidenceCoverage.numerator += 1
    }
    if (status !== ALERT_STATUSES.OPEN) continue

    openAlerts.push(alert)
    policy.open += 1
    bySeverity[severity].open += 1
    policy.bySeverity[severity].open += 1

    const supplierId =
      subjectType === 'supplier'
        ? subjectId
        : subjectType === 'purchase_order'
          ? supplierByPurchase.get(subjectId)
          : null
    const supplier = suppliersById.get(supplierId)
    if (!supplier) continue

    const row = affected.get(supplierId) ?? {
      id: supplier.id,
      name: supplier.name,
      alertCount: 0,
      highestSeverity: severity,
    }
    row.alertCount += 1
    if (severityRank.get(severity) > severityRank.get(row.highestSeverity)) {
      row.highestSeverity = severity
    }
    affected.set(supplierId, row)
  }

  for (const { total, evidenceCoverage } of byPolicy.values()) {
    evidenceCoverage.denominator = total
    if (total) evidenceCoverage.ratio = evidenceCoverage.numerator / total
  }

  function toOccurrence(alert) {
    const {
      id,
      policyCode,
      subjectId,
      subjectType,
      severity,
      status,
      title,
      createdAt,
    } = alert
    return {
      id,
      policyCode,
      subjectId,
      subjectType,
      severity,
      status,
      title,
      createdAt,
      evidence: { evidenceIds: alert.evidenceIds },
      relatedAuditEventIds: auditLinks.get(id) ?? [],
    }
  }

  const compareAlertId = (a, b) => a.id.localeCompare(b.id, 'en')
  return {
    source: 'memory-demo',
    purchases: {
      total: purchases.length,
      byStatus: purchaseCounts,
      pendingAmountCents: pendingAmountCents.toString(),
    },
    alerts: {
      total: alerts.length,
      open: openAlerts.length,
      critical: bySeverity.critical.total,
      openCritical: bySeverity.critical.open,
      bySeverity,
      byPolicy: [...byPolicy.values()],
    },
    suppliers: {
      total: suppliers.length,
      critical: criticalSuppliers,
      byRiskLevel,
      withOpenAlerts: [...affected.values()].sort(
        (a, b) =>
          severityRank.get(b.highestSeverity) -
            severityRank.get(a.highestSeverity) ||
          b.alertCount - a.alertCount ||
          a.id.localeCompare(b.id, 'en'),
      ),
    },
    recentOccurrences: latest(alerts, compareAlertId).map(toOccurrence),
    recentOpenAlerts: latest(openAlerts, compareAlertId).map(toOccurrence),
    recentAuditEvents: latest(
      auditEvents,
      (a, b) => b.sequenceNumber - a.sequenceNumber,
    ).map(({ id, eventType, entityType, entityId, actorId, createdAt }) => ({
      id,
      eventType,
      entityType,
      entityId,
      actorId,
      createdAt,
    })),
  }
}

// Composition serializes this operation once. These ports must be the
// underlying service methods so this read cannot reenter the shared queue.
// The alert read port projects evidenceIds from confirmed alertId links.
export function createDashboardService({
  purchaseService,
  supplierService,
  alertsService,
  auditService,
}) {
  return {
    async getDashboardSummary() {
      const purchases = await purchaseService.listPurchases()
      const suppliers = await supplierService.listSuppliers()
      const policies = await supplierService.listPolicies()
      const alerts = await alertsService.listAlerts()
      const auditEvents = await auditService.listAuditEvents()
      return summarize({
        purchases,
        suppliers,
        policies,
        alerts,
        auditEvents,
      })
    },
  }
}
