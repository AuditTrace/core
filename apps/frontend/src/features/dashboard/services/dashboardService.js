import {
  isValidAlertListPayload,
  SEVERITY_LABELS,
} from '@/features/alerts/utils/alertPresentation'
import {
  API_READ_TIMEOUT_MS,
  ApiError,
  apiClient,
} from '@/shared/api/apiClient'

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isDistribution(counts) {
  return Object.keys(SEVERITY_LABELS).every(
    (severity) =>
      isCount(counts?.[severity]?.open) && isCount(counts[severity].total),
  )
}

function isPolicy(policy) {
  const coverage = policy?.evidenceCoverage
  return (
    typeof policy?.code === 'string' &&
    policy.code.length > 0 &&
    typeof policy.name === 'string' &&
    isCount(policy.open) &&
    isCount(policy.total) &&
    isDistribution(policy.bySeverity) &&
    isCount(coverage?.numerator) &&
    isCount(coverage?.denominator) &&
    coverage.numerator <= coverage.denominator &&
    (coverage.denominator === 0
      ? coverage.ratio === null
      : Number.isFinite(coverage.ratio) &&
        coverage.ratio >= 0 &&
        coverage.ratio <= 1)
  )
}

function hasDashboardData(data) {
  if (data?.source !== 'memory-demo') return false
  const {
    purchases,
    alerts,
    suppliers,
    recentOpenAlerts,
    recentOccurrences,
    recentAuditEvents,
  } = data

  return (
    isCount(purchases?.total) &&
    isCount(purchases?.byStatus?.pending_approval) &&
    typeof purchases.pendingAmountCents === 'string' &&
    /^\d+$/.test(purchases.pendingAmountCents) &&
    isCount(alerts?.open) &&
    isCount(alerts.openCritical) &&
    isDistribution(alerts.bySeverity) &&
    Array.isArray(alerts.byPolicy) &&
    alerts.byPolicy.every(isPolicy) &&
    isCount(suppliers?.critical) &&
    Array.isArray(suppliers.withOpenAlerts) &&
    suppliers.withOpenAlerts.every(
      (supplier) =>
        typeof supplier?.id === 'string' &&
        typeof supplier.name === 'string' &&
        isCount(supplier.alertCount) &&
        Object.hasOwn(SEVERITY_LABELS, supplier.highestSeverity),
    ) &&
    isValidAlertListPayload(recentOpenAlerts) &&
    isValidAlertListPayload(recentOccurrences) &&
    Array.isArray(recentAuditEvents) &&
    recentAuditEvents.every(
      (event) =>
        typeof event?.id === 'string' &&
        typeof event.eventType === 'string' &&
        typeof event.entityId === 'string' &&
        (event.actorId == null || typeof event.actorId === 'string'),
    )
  )
}

async function getDashboardSummary({ source = 'api', signal } = {}) {
  if (source === 'fixture') {
    const { dashboardDemoData } = await import('../data/dashboardDemoData.js')
    return dashboardDemoData
  }

  const data = await apiClient.get('/dashboard/summary', {
    signal,
    timeoutMs: API_READ_TIMEOUT_MS,
  })
  if (!hasDashboardData(data)) {
    throw new ApiError({
      code: 'UNEXPECTED_RESPONSE',
      message: 'Invalid dashboard summary.',
    })
  }
  return data
}

export { getDashboardSummary }
