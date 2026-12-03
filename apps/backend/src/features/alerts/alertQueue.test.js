import { createAlertQueue } from './alertQueue.js'

/**
 * Executa testes silenciosos com `console.assert` para a fila FIFO de alertas.
 * Não produz saída no terminal quando todas as asserções passam.
 */
function runAlertQueueTests() {
  // 1. Comportamento da fila vazia
  const queue = createAlertQueue()
  console.assert(queue.isEmpty() === true, 'New queue must start empty')
  console.assert(queue.size() === 0, 'New queue must have size 0')
  console.assert(queue.peek() === null, 'peek on empty queue must return null')
  console.assert(
    queue.dequeue() === null,
    'dequeue on empty queue must return null',
  )
  console.assert(
    queue.toArray().length === 0,
    'toArray on empty queue must be empty',
  )

  // 2. Ordem FIFO em enqueue, peek e dequeue
  console.assert(
    queue.enqueue('ALT-001') === 1,
    'enqueue must return updated size 1',
  )
  console.assert(
    queue.enqueue('ALT-002') === 2,
    'enqueue must return updated size 2',
  )
  console.assert(
    queue.enqueue('ALT-003') === 3,
    'enqueue must return updated size 3',
  )

  console.assert(
    queue.isEmpty() === false,
    'Queue with items must not be empty',
  )
  console.assert(queue.size() === 3, 'Queue size must be 3')
  console.assert(
    queue.peek() === 'ALT-001',
    'peek must return the first enqueued item',
  )
  console.assert(
    JSON.stringify(queue.toArray()) ===
      JSON.stringify(['ALT-001', 'ALT-002', 'ALT-003']),
    'toArray must preserve FIFO order without mutating the queue',
  )

  console.assert(
    queue.dequeue() === 'ALT-001',
    'First dequeue must return ALT-001',
  )
  console.assert(
    queue.peek() === 'ALT-002',
    'peek after first dequeue must return ALT-002',
  )
  console.assert(queue.size() === 2, 'Size after first dequeue must be 2')

  console.assert(
    queue.dequeue() === 'ALT-002',
    'Second dequeue must return ALT-002',
  )
  console.assert(
    queue.dequeue() === 'ALT-003',
    'Third dequeue must return ALT-003',
  )

  // 3. Reset dos ponteiros após esvaziar e reinserir itens
  console.assert(queue.isEmpty() === true, 'Drained queue must be empty')
  console.assert(queue.size() === 0, 'Drained queue must have size 0')
  console.assert(
    queue.peek() === null,
    'peek on drained queue must return null',
  )
  console.assert(
    queue.dequeue() === null,
    'dequeue on drained queue must return null',
  )

  queue.enqueue({ id: 'ALT-004', severity: 'critical' })
  queue.enqueue({ id: 'ALT-005', severity: 'high' })
  console.assert(
    queue.size() === 2,
    'Re-populated queue must track size accurately',
  )
  console.assert(
    queue.dequeue()?.id === 'ALT-004',
    'Re-populated queue must preserve FIFO order',
  )
  console.assert(
    queue.peek()?.id === 'ALT-005',
    'Remaining item must be ALT-005',
  )

  // 4. clear limpa a fila completamente
  queue.clear()
  console.assert(queue.isEmpty() === true, 'clear must empty the queue')
  console.assert(queue.size() === 0, 'clear must reset size to 0')
  console.assert(
    queue.dequeue() === null,
    'dequeue after clear must return null',
  )
}

runAlertQueueTests()
