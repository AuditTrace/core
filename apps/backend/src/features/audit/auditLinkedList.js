/**
 * Cria uma lista ligada própria para eventos de auditoria.
 *
 * Complexidades:
 * - append: O(1) médio em tempo e O(1) espaço; o índice Map usa espaço O(n).
 * - findById: O(1) médio em tempo e O(1) espaço adicional.
 * - getLast: O(1) em tempo e espaço.
 * - size: O(1) em tempo e espaço.
 * - isEmpty: O(1) em tempo e espaço.
 * - toArray: O(n) em tempo e espaço, incluindo a acumuladora e a pilha recursiva.
 * - clear: O(n) em tempo para limpar o índice e O(1) espaço adicional.
 *
 * @returns {{
 *   append: (value: object) => number,
 *   findById: (id: string) => object | null,
 *   getLast: () => object | null,
 *   size: () => number,
 *   isEmpty: () => boolean,
 *   toArray: () => object[],
 *   clear: () => void
 * }}
 */
export function createAuditLinkedList() {
  /** @type {{ value: object, next: object | null } | null} */
  let head = null
  /** @type {{ value: object, next: object | null } | null} */
  let tail = null
  /** @type {Map<string, { value: object, next: object | null }>} */
  const nodesById = new Map()
  let length = 0

  /**
   * Adiciona um evento ao fim sem percorrer a lista.
   *
   * @param {object} value Evento com `id` textual único.
   * @returns {number} Tamanho atualizado.
   */
  function append(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError('Audit event must be an object')
    }

    if (typeof value.id !== 'string' || value.id.trim().length === 0) {
      throw new TypeError('Audit event id must be a non-empty string')
    }

    const id = value.id.trim()
    if (nodesById.has(id)) {
      throw new Error(`Audit event id already exists: ${id}`)
    }

    const node = { value, next: null }
    if (tail === null) {
      head = node
      tail = node
    } else {
      tail.next = node
      tail = node
    }

    nodesById.set(id, node)
    length += 1
    return length
  }

  /**
   * Busca um evento pelo ID usando o índice Map em O(1) médio.
   *
   * @param {string} id
   * @returns {object | null}
   */
  function findById(id) {
    if (typeof id !== 'string') {
      return null
    }

    const node = nodesById.get(id.trim())
    return node ? node.value : null
  }

  /**
   * Retorna o último evento sem alterar a lista em O(1).
   *
   * @returns {object | null}
   */
  function getLast() {
    return tail ? tail.value : null
  }

  /**
   * Retorna a quantidade de eventos em O(1).
   *
   * @returns {number}
   */
  function size() {
    return length
  }

  /**
   * Verifica se a lista está vazia em O(1).
   *
   * @returns {boolean}
   */
  function isEmpty() {
    return length === 0
  }

  /**
   * Copia recursivamente as referências dos eventos em O(n), usando uma
   * acumuladora para preservar a ordem de inserção.
   *
   * @returns {object[]}
   */
  function toArray() {
    function collect(current, accumulator) {
      if (current === null) {
        return accumulator
      }

      accumulator.push(current.value)
      return collect(current.next, accumulator)
    }

    return collect(head, [])
  }

  /**
   * Remove todos os eventos e entradas do índice em O(n).
   */
  function clear() {
    head = null
    tail = null
    length = 0
    nodesById.clear()
  }

  return {
    append,
    findById,
    getLast,
    size,
    isEmpty,
    toArray,
    clear,
  }
}
