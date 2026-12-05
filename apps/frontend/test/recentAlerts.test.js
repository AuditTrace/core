import assert from 'node:assert/strict'
import test from 'node:test'
import { selectRecentOpenAlerts } from '../src/features/alerts/utils/alertPresentation.js'

test('seleciona quatro abertos por data e ID sem reordenar a coleção da Central', () => {
  const alerts = [
    { id: 'missing-date', status: 'Open' },
    { id: 'reviewed', status: 'Reviewed', createdAt: '2026-12-05T12:00:00Z' },
    { id: 'B', status: 'Open', createdAt: '2026-12-05T08:00:00-03:00' },
    { id: 'A', status: 'Open', createdAt: '2026-12-05T11:00:00Z' },
    { id: 'newest', status: 'Open', createdAt: '2026-12-05T13:00:00Z' },
    { id: 'oldest', status: 'Open', createdAt: '2026-12-01T11:00:00Z' },
    {
      id: 'under-review',
      status: 'Under review',
      createdAt: '2026-12-05T14:00:00Z',
    },
  ]
  const originalOrder = alerts.map(({ id }) => id)
  assert.deepEqual(
    selectRecentOpenAlerts(alerts).map(({ id }) => id),
    ['newest', 'A', 'B', 'oldest'],
  )
  assert.deepEqual(
    alerts.map(({ id }) => id),
    originalOrder,
  )
  alerts[4] = { ...alerts[4], status: 'Reviewed' }
  assert.deepEqual(
    selectRecentOpenAlerts(alerts).map(({ id }) => id),
    ['A', 'B', 'oldest', 'missing-date'],
  )
})
