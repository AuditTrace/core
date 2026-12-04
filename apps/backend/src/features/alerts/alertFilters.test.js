import {
  DEFAULT_SORT_CRITERIA,
  filterAlerts,
  queryAlerts,
  sortAlerts,
} from './alertFilters.js'
import { createAlertQueue } from './alertQueue.js'

/**
 * Executa `console.assert` e lança erro caso a asserção falhe,
 * garantindo código de saída diferente de zero em caso de falha.
 *
 * @param {boolean} condition
 * @param {string} message
 */
function assert(condition, message) {
  console.assert(condition, message)
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

/**
 * Executa testes silenciosos com `console.assert` para filtros,
 * busca textual, ordenação multicritério e preservação da fila FIFO.
 */
function runAlertFiltersTests() {
  const sampleAlerts = [
    {
      id: 'ALT-003',
      policyCode: 'R04',
      subjectId: 'SUP-002',
      subjectName: 'CloudSec Ltda',
      title: 'Risco indireto na cadeia',
      description: 'Dependência crítica detectada via DFS.',
      severity: 'medium',
      status: 'Open',
      evidenceAvailable: true,
      createdAt: '2026-12-03T10:00:00.000Z',
    },
    {
      id: 'ALT-001',
      policyCode: 'R02',
      subjectId: 'PO-1042',
      subjectName: 'Compra de Licenças',
      title: 'Tentativa de autoaprovação',
      description: 'Solicitante tentou aprovar o próprio pedido.',
      severity: 'critical',
      status: 'Open',
      evidenceAvailable: true,
      createdAt: '2026-12-03T09:00:00.000Z',
    },
    {
      id: 'ALT-002',
      policyCode: 'R01',
      subjectId: 'PO-1043',
      subjectName: 'Compra de Hardware',
      title: 'Valor alterado após aprovação',
      description: 'Valor modificado sem nova aprovação.',
      severity: 'high',
      status: 'Reviewed',
      evidenceAvailable: false,
      createdAt: '2026-12-03T08:00:00.000Z',
    },
    {
      id: 'ALT-004',
      policyCode: 'R03',
      subjectId: 'SUP-001',
      subjectName: 'DataCore SA',
      title: 'Fornecedor crítico sem avaliação',
      description: 'Avaliação de segurança vencida.',
      severity: 'high',
      status: 'Open',
      evidenceAvailable: false,
      createdAt: '2026-12-03T07:30:00.000Z',
    },
  ]

  // 1. Lista vazia e cópia sem mutação
  assert(filterAlerts([]).length === 0, 'Empty array must return empty array')
  assert(
    sortAlerts([]).length === 0,
    'Empty array sort must return empty array',
  )

  // 2. Filtros individuais e combinados
  assert(
    filterAlerts(sampleAlerts, { policyCode: 'R02' }).length === 1,
    'policyCode filter must return matching alert',
  )
  assert(
    filterAlerts(sampleAlerts, { policyCode: ['R01', 'R03'] }).length === 2,
    'Array policyCode filter must match any listed policy',
  )
  assert(
    filterAlerts(sampleAlerts, {
      severity: 'HIGH',
      status: 'Open',
    }).length === 1,
    'Combined severity (case-insensitive) and status filters must narrow results',
  )
  assert(
    filterAlerts(sampleAlerts, { evidenceAvailable: false }).length === 2,
    'evidenceAvailable filter must match boolean value',
  )

  // 3. Busca textual (case-insensitive)
  const searchMatches = filterAlerts(sampleAlerts, { search: 'dfs' })
  assert(
    searchMatches.length === 1 && searchMatches[0].id === 'ALT-003',
    'search filter must match description case-insensitively',
  )

  // 4. Ordenação multicritério padrão (severity desc -> createdAt asc -> id asc)
  const sortedDefault = sortAlerts(sampleAlerts, DEFAULT_SORT_CRITERIA)
  assert(
    JSON.stringify(sortedDefault.map((item) => item.id)) ===
      JSON.stringify(['ALT-001', 'ALT-004', 'ALT-002', 'ALT-003']),
    'Default multi-criteria sort must order critical -> high(oldest) -> high(newer) -> medium',
  )

  // 5. Ordenação multicritério customizada (status asc -> severity desc)
  const sortedCustom = queryAlerts(sampleAlerts, {
    filters: { evidenceAvailable: true },
    sort: [
      { field: 'severity', direction: 'asc' },
      { field: 'id', direction: 'desc' },
    ],
  })
  assert(
    JSON.stringify(sortedCustom.map((item) => item.id)) ===
      JSON.stringify(['ALT-003', 'ALT-001']),
    'queryAlerts must combine filters and custom multi-criteria sort',
  )

  // 6. Preservação da ordem do array original e da fila FIFO
  const fifoQueue = createAlertQueue()
  fifoQueue.enqueue('ALT-003')
  fifoQueue.enqueue('ALT-001')
  fifoQueue.enqueue('ALT-002')
  const beforeFifo = fifoQueue.toArray()
  const originalOrder = sampleAlerts.map((item) => item.id)

  queryAlerts(sampleAlerts, {
    filters: { status: 'Open' },
    sort: [{ field: 'severity', direction: 'desc' }],
  })

  assert(
    JSON.stringify(sampleAlerts.map((item) => item.id)) ===
      JSON.stringify(originalOrder),
    'filter/sort must never mutate original alerts array',
  )
  assert(
    JSON.stringify(fifoQueue.toArray()) === JSON.stringify(beforeFifo),
    'Visual filtering/sorting must never alter FIFO queue order',
  )

  // 7. Validações de entrada inválida
  let invalidEvidenceFilter = false
  try {
    filterAlerts(sampleAlerts, { evidenceAvailable: 'yes' })
  } catch (error) {
    invalidEvidenceFilter = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidEvidenceFilter,
    'Non-boolean evidenceAvailable must throw VALIDATION_ERROR',
  )

  let invalidSortField = false
  try {
    sortAlerts(sampleAlerts, [{ field: 'unknownField', direction: 'asc' }])
  } catch (error) {
    invalidSortField = error.code === 'VALIDATION_ERROR'
  }
  assert(invalidSortField, 'Unknown sort field must throw VALIDATION_ERROR')

  let invalidSortDirection = false
  try {
    sortAlerts(sampleAlerts, [{ field: 'severity', direction: 'up' }])
  } catch (error) {
    invalidSortDirection = error.code === 'VALIDATION_ERROR'
  }
  assert(
    invalidSortDirection,
    'Invalid sort direction must throw VALIDATION_ERROR',
  )

  let nullFiltersRejected = false
  try {
    filterAlerts(sampleAlerts, null)
  } catch (error) {
    nullFiltersRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(nullFiltersRejected, 'Null filters must throw VALIDATION_ERROR')

  let nullQueryOptionsRejected = false
  try {
    queryAlerts(sampleAlerts, null)
  } catch (error) {
    nullQueryOptionsRejected = error.code === 'VALIDATION_ERROR'
  }
  assert(
    nullQueryOptionsRejected,
    'Null query options must throw VALIDATION_ERROR',
  )

  // 8. Desempate determinístico por ID quando severidade e data são iguais
  const tiedAlerts = [
    {
      id: 'ALT-020',
      severity: 'high',
      createdAt: '2026-12-03T10:00:00.000Z',
    },
    {
      id: 'ALT-010',
      severity: 'high',
      createdAt: '2026-12-03T10:00:00.000Z',
    },
  ]
  const sortedTied = sortAlerts(tiedAlerts, DEFAULT_SORT_CRITERIA)
  assert(
    JSON.stringify(sortedTied.map((item) => item.id)) ===
      JSON.stringify(['ALT-010', 'ALT-020']),
    'Tie in severity and createdAt must break deterministically by id asc',
  )
}

runAlertFiltersTests()
