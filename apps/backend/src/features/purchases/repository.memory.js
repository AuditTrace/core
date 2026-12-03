export function createMemoryPurchaseStore() {
  const purchases = new Map()

  return {
    async insert(purchase) {
      purchases.set(purchase.id, { ...purchase })
    },

    async get(id) {
      const purchase = purchases.get(id)
      return purchase ? { ...purchase } : null
    },

    async list() {
      return Array.from(purchases.values(), (purchase) => ({ ...purchase }))
    },
  }
}