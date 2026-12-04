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
 * Executa testes silenciosos com `console.assert` para a fila FIFO de alertas.
 * Não produz saída no terminal quando todas as asserções passam.
 */
function runAlertQueueTests() {
  // 1. Comportamento da fila vazia
  const queue = createAlertQueue()
  assert(queue.isEmpty() === true, 'New queue must start empty')
  assert(queue.size() === 0, 'New queue must have size 0')
  assert(queue.peek() === null, 'peek on empty queue must return null')
  assert(queue.dequeue() === null, 'dequeue on empty queue must return null')
  assert(queue.toArray().length === 0, 'toArray on empty queue must be empty')

  // 2. Rejeição de null e undefined na inserção
  let nullRejected = false
  try {
    queue.enqueue(null)
  } catch (error) {
    nullRejected = error instanceof TypeError
  }
  assert(nullRejected, 'enqueue(null) must throw TypeError')

  let undefinedRejected = false
  try {
    queue.enqueue(undefined)
  } catch (error) {
    undefinedRejected = error instanceof TypeError
  }
  assert(undefinedRejected, 'enqueue(undefined) must throw TypeError')
  assert(
    queue.isEmpty() === true,
    'Rejected enqueues must keep queue unchanged',
  )

  // 3. Ordem FIFO em enqueue, peek e dequeue
  assert(queue.enqueue('ALT-001') === 1, 'enqueue must return updated size 1')
  assert(queue.enqueue('ALT-002') === 2, 'enqueue must return updated size 2')
  assert(queue.enqueue('ALT-003') === 3, 'enqueue must return updated size 3')

  assert(queue.isEmpty() === false, 'Queue with items must not be empty')
  assert(queue.size() === 3, 'Queue size must be 3')
  assert(queue.peek() === 'ALT-001', 'peek must return the first enqueued item')
  assert(
    JSON.stringify(queue.toArray()) ===
      JSON.stringify(['ALT-001', 'ALT-002', 'ALT-003']),
    'toArray must preserve FIFO order without mutating the queue',
  )

  assert(queue.dequeue() === 'ALT-001', 'First dequeue must return ALT-001')
  assert(
    queue.peek() === 'ALT-002',
    'peek after first dequeue must return ALT-002',
  )
  assert(queue.size() === 2, 'Size after first dequeue must be 2')

  assert(queue.dequeue() === 'ALT-002', 'Second dequeue must return ALT-002')
  assert(queue.dequeue() === 'ALT-003', 'Third dequeue must return ALT-003')

  // 4. Reset dos ponteiros após esvaziar e reinserir itens
  assert(queue.isEmpty() === true, 'Drained queue must be empty')
  assert(queue.size() === 0, 'Drained queue must have size 0')
  assert(queue.peek() === null, 'peek on drained queue must return null')
  assert(queue.dequeue() === null, 'dequeue on drained queue must return null')

  queue.enqueue({ id: 'ALT-004', severity: 'critical' })
  queue.enqueue({ id: 'ALT-005', severity: 'high' })
  assert(queue.size() === 2, 'Re-populated queue must track size accurately')
  assert(
    queue.dequeue()?.id === 'ALT-004',
    'Re-populated queue must preserve FIFO order',
  )
  assert(queue.peek()?.id === 'ALT-005', 'Remaining item must be ALT-005')

  // 5. clear limpa a fila completamente
  queue.clear()
  assert(queue.isEmpty() === true, 'clear must empty the queue')
  assert(queue.size() === 0, 'clear must reset size to 0')
  assert(queue.dequeue() === null, 'dequeue after clear must return null')
}

runAlertQueueTests()
