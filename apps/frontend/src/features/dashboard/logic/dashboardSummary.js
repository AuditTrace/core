const severities = ['Baixo', 'Moderado', 'Alto', 'Crítico']

const ruleCatalog = [
  { code: 'R01', name: 'Integridade da aprovação' },
  { code: 'R02', name: 'Segregação de funções' },
  { code: 'R03', name: 'Segurança de fornecedores' },
  { code: 'R04', name: 'Riscos indiretos na cadeia' },
]

const severityRank = new Map(
  severities.map((severity, index) => [severity, index]),
)

function getOpenAlerts(alerts) {
  return alerts.filter((alert) => alert.status === 'Aberto')
}

/**
 * Builds presentation counts from one dashboard snapshot.
 * Time: O(P + A * (S + R) + S log S + E log E), where P, A, S, R, and E
 * are purchase, alert, supplier, rule, and audit-event counts. Space:
 * O(A + S + R + E).
 */
function summarizeDashboard(data) {
  const openAlerts = getOpenAlerts(data.alerts)
  const severityCounts = severities.map((severity) => ({
    severity,
    count: openAlerts.filter((alert) => alert.severity === severity).length,
  }))
  const ruleCounts = ruleCatalog.map((rule) => ({
    ...rule,
    count: openAlerts.filter((alert) => alert.ruleCode === rule.code).length,
  }))
  const suppliersAtRisk = data.suppliers
    .map((supplier) => {
      const alerts = openAlerts.filter(
        (alert) =>
          alert.entityType === 'supplier' && alert.entityId === supplier.id,
      )

      return {
        ...supplier,
        alerts,
        alertCount: alerts.length,
        highestSeverity: alerts.reduce(
          (highest, alert) =>
            severityRank.get(alert.severity) > severityRank.get(highest)
              ? alert.severity
              : highest,
          'Baixo',
        ),
      }
    })
    .filter((supplier) => supplier.alertCount > 0)
    .sort(
      (first, second) =>
        severityRank.get(second.highestSeverity) -
          severityRank.get(first.highestSeverity) ||
        second.alertCount - first.alertCount,
    )

  return {
    purchaseCount: data.purchases.length,
    pendingApprovals: data.purchases.filter(
      (purchase) => purchase.status === 'Pendente',
    ).length,
    openAlerts,
    criticalSupplierCount: data.suppliers.filter(
      (supplier) => supplier.critical,
    ).length,
    severityCounts,
    ruleCounts,
    suppliersAtRisk,
    recentAlerts: [...openAlerts].reverse().slice(0, 4),
    recentAuditEvents: [...data.auditEvents]
      .sort((first, second) => second.time.localeCompare(first.time, 'pt-BR'))
      .slice(0, 4),
  }
}

export { getOpenAlerts, ruleCatalog, severities, summarizeDashboard }
