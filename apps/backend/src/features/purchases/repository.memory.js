export function createMemoryPurchaseStore() {
  const purchases = new Map()
  const approvalsByPurchaseId = new Map()

  function storeError(code, message) {
    return Object.assign(new Error(message), { code })
  }

  return {
    async insert(purchase) {
      if (purchases.has(purchase.id)) {
        throw storeError('CONFLICT', 'Já existe uma compra com esse ID.')
      }

      purchases.set(purchase.id, { ...purchase })
    },

    async get(id) {
      const purchase = purchases.get(id)
      return purchase ? { ...purchase } : null
    },

    async list() {
      return Array.from(purchases.values(), (purchase) => ({ ...purchase }))
    },

    async saveApproval(purchase, approval) {
      const currentPurchase = purchases.get(purchase.id)

      if (!currentPurchase) {
        throw storeError('NOT_FOUND', 'Compra não encontrada.')
      }

      if (
        currentPurchase.status !== 'pending_approval' ||
        currentPurchase.amountCents !== approval.approvedAmountCents ||
        purchase.amountCents !== approval.approvedAmountCents ||
        purchase.status !== 'approved' ||
        purchase.id !== approval.purchaseId ||
        approvalsByPurchaseId
          .get(purchase.id)
          ?.some((entry) => entry.status === 'valid')
      ) {
        throw storeError('CONFLICT', 'A compra mudou ou já tem aprovação.')
      }

      purchases.set(purchase.id, { ...purchase })
      const history = approvalsByPurchaseId.get(purchase.id) ?? []
      history.push({ ...approval })
      approvalsByPurchaseId.set(purchase.id, history)
    },

    async getValidApproval(purchaseId) {
      const approval = approvalsByPurchaseId
        .get(purchaseId)
        ?.find((entry) => entry.status === 'valid')
      return approval ? { ...approval } : null
    },

    async reject({ purchaseId }, { transaction } = {}) {
      const current = purchases.get(purchaseId)
      if (!current) throw storeError('NOT_FOUND', 'Compra não encontrada.')
      if (current.status !== 'pending_approval') {
        throw storeError('CONFLICT', 'A compra não está pendente.')
      }
      const purchase = { ...current, status: 'rejected' }
      const prepare = () => {
        if (purchases.get(purchaseId) !== current) {
          throw storeError(
            'CONFLICT',
            'A compra foi alterada por outra operação.',
          )
        }
      }
      const commit = () => purchases.set(purchaseId, { ...purchase })
      if (transaction) transaction.stage({ prepare, commit })
      else {
        prepare()
        commit()
      }
      return purchase
    },

    async listApprovals(purchaseId) {
      return (approvalsByPurchaseId.get(purchaseId) ?? []).map((entry) => ({
        ...entry,
      }))
    },

    async changeAmount(
      { purchaseId, expectedAmountCents, amountCents, invalidatedAt },
      { transaction } = {},
    ) {
      const currentPurchase = purchases.get(purchaseId)
      if (!currentPurchase) {
        throw storeError('NOT_FOUND', 'Compra não encontrada.')
      }
      if (currentPurchase.amountCents !== expectedAmountCents) {
        throw storeError(
          'CONFLICT',
          'A compra foi alterada por outra operação.',
        )
      }

      const history = approvalsByPurchaseId.get(purchaseId) ?? []
      const validApproval = history.find((entry) => entry.status === 'valid')
      if (currentPurchase.status === 'approved' && !validApproval) {
        throw storeError(
          'CONFLICT',
          'A compra aprovada não tem aprovação válida.',
        )
      }
      if (currentPurchase.status === 'pending_approval' && validApproval) {
        throw storeError('CONFLICT', 'A compra pendente tem aprovação válida.')
      }
      if (
        currentPurchase.status !== 'approved' &&
        currentPurchase.status !== 'pending_approval'
      ) {
        throw storeError(
          'CONFLICT',
          'A compra não pode ser alterada neste estado.',
        )
      }

      const purchase = {
        ...currentPurchase,
        amountCents,
        status: 'pending_approval',
      }
      const invalidatedApproval = validApproval
        ? { ...validApproval, status: 'invalidated', invalidatedAt }
        : null

      const prepare = () => {
        if (purchases.get(purchaseId) !== currentPurchase) {
          throw storeError(
            'CONFLICT',
            'A compra foi alterada por outra operação.',
          )
        }
      }
      const commit = () => {
        purchases.set(purchaseId, { ...purchase })
        if (validApproval) {
          const index = history.indexOf(validApproval)
          history[index] = { ...invalidatedApproval }
        }
      }

      if (transaction) {
        transaction.stage({ prepare, commit })
      } else {
        prepare()
        commit()
      }
      return { purchase, invalidatedApproval }
    },
  }
}
