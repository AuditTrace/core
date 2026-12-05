/**
 * Cria um nó da fila armazenando o valor e o ponteiro para o próximo nó.
 *
 * @template T
 * @param {T} value
 * @returns {{ value: T, next: object | null }}
 */
function createQueueNode(value) {
  return { value, next: null }
}

/**
 * Cria uma fila FIFO usando nós ligados (`{ value, next }`) e referências
 * `front`/`rear`, implementada com funções e objetos simples (sem classes).
 *
 * Complexidade Big O:
 * - enqueue: O(1) tempo, O(1) espaço
 * - dequeue: O(1) tempo, O(1) espaço
 * - peek:    O(1) tempo, O(1) espaço
 * - size:    O(1) tempo, O(1) espaço
 * - isEmpty: O(1) tempo, O(1) espaço
 * - toArray: O(n) tempo, O(n) espaço
 *
 * @template T
 */
export function createAlertQueue() {
  /** @type {{ value: T, next: object | null } | null} */
  let front = null
  /** @type {{ value: T, next: object | null } | null} */
  let rear = null
  let length = 0

  /**
   * Adiciona um valor no final da fila em O(1).
   * Rejeita `null` e `undefined` para evitar ambiguidade com fila vazia.
   *
   * @param {T} value
   * @returns {number} Tamanho atualizado da fila.
   */
  function enqueue(value) {
    if (value === null || value === undefined) {
      throw new TypeError('Queue value cannot be null or undefined')
    }

    const node = createQueueNode(value)

    if (rear === null) {
      front = node
      rear = node
    } else {
      rear.next = node
      rear = node
    }

    length += 1
    return length
  }

  /**
   * Remove e retorna o valor do início da fila em O(1).
   * Retorna `null` quando a fila está vazia.
   *
   * @returns {T | null}
   */
  function dequeue() {
    if (front === null) {
      return null
    }

    const removedNode = front
    front = front.next

    // Mantém rear sincronizado para que o próximo enqueue reinicialize os ponteiros.
    if (front === null) {
      rear = null
    }

    removedNode.next = null
    length -= 1
    return removedNode.value
  }

  /**
   * Retorna o valor do início da fila sem removê-lo em O(1).
   * Retorna `null` quando a fila está vazia.
   *
   * @returns {T | null}
   */
  function peek() {
    return front === null ? null : front.value
  }

  /**
   * Retorna a quantidade atual de itens na fila em O(1).
   *
   * @returns {number}
   */
  function size() {
    return length
  }

  /**
   * Verifica se a fila está vazia em O(1).
   *
   * @returns {boolean}
   */
  function isEmpty() {
    return length === 0
  }

  /**
   * Retorna um array com os itens na ordem FIFO sem alterar a fila em O(n).
   *
   * @returns {T[]}
   */
  function toArray() {
    const items = []
    let current = front

    while (current !== null) {
      items.push(current.value)
      current = current.next
    }

    return items
  }

  /**
   * Remove todos os itens da fila em O(1).
   */
  function clear() {
    front = null
    rear = null
    length = 0
  }

  return {
    enqueue,
    dequeue,
    peek,
    size,
    isEmpty,
    toArray,
    clear,
  }
}
