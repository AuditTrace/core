import assert from 'node:assert/strict'
import test from 'node:test'
import { compareSuppliers } from './supplier-sort.js'

test('ordena riscos por gravidade, com desempate determinístico', () => {
  const suppliers = [
    { id: '2', name: 'Beta', riskLevel: 'low' },
    { id: '3', name: 'Gamma', riskLevel: 'unassessed' },
    { id: '1', name: 'Alpha', riskLevel: 'high' },
    { id: '4', name: 'Alpha', riskLevel: 'high' },
    { id: '5', name: 'Delta', riskLevel: 'medium' },
  ]
  assert.deepEqual(
    suppliers
      .sort((a, b) => compareSuppliers(a, b, 'risk'))
      .map((item) => item.id),
    ['1', '4', '5', '2', '3'],
  )
})
