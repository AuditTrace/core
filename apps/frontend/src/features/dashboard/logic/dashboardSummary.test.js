import assert from 'node:assert/strict'
import test from 'node:test'
import { dashboardDemoData } from '../data/dashboardDemoData.js'
import { summarizeDashboard } from './dashboardSummary.js'

function check(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(message)
  }
}

test('aggregates dashboard indicators and distributions from the same records', () => {
  const summary = summarizeDashboard(dashboardDemoData)

  assert.equal(summary.purchaseCount, 5)
  assert.equal(summary.pendingApprovals, 3)
  check(
    summary.openAlerts.length === 7,
    'Open alert count should match fixtures',
  )
  assert.equal(summary.criticalSupplierCount, 3)
  assert.deepEqual(
    summary.severityCounts.map(({ count }) => count),
    [1, 2, 2, 2],
  )
  assert.deepEqual(
    summary.ruleCounts.map(({ count }) => count),
    [2, 1, 2, 2],
  )
  assert.equal(
    summary.severityCounts.reduce((total, item) => total + item.count, 0),
    summary.openAlerts.length,
  )
})

test('supplier risk summary includes only suppliers with open alerts', () => {
  const summary = summarizeDashboard(dashboardDemoData)

  assert.deepEqual(
    summary.suppliersAtRisk.map(({ id, alertCount, highestSeverity }) => ({
      id,
      alertCount,
      highestSeverity,
    })),
    [
      { id: 'SUP-001', alertCount: 2, highestSeverity: 'Crítico' },
      { id: 'SUP-004', alertCount: 1, highestSeverity: 'Crítico' },
      { id: 'SUP-002', alertCount: 1, highestSeverity: 'Moderado' },
    ],
  )
})

test('empty data produces zeroed distributions and no risky suppliers', () => {
  const summary = summarizeDashboard({
    purchases: [],
    suppliers: [],
    alerts: [],
    auditEvents: [],
  })

  assert.equal(summary.openAlerts.length, 0)
  assert.deepEqual(
    summary.severityCounts.map(({ count }) => count),
    [0, 0, 0, 0],
  )
  assert.deepEqual(summary.suppliersAtRisk, [])
})
