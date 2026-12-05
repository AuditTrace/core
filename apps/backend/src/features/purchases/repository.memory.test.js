import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryPurchaseStore } from './repository.memory.js'

test('guarda e consulta uma compra pelo ID', async () => {
  const repository = createMemoryPurchaseStore()
  const purchase = { id: 'PO-001', amountCents: 12500 }

  await repository.insert(purchase)
  const foundPurchase = await repository.get('PO-001')

  console.assert(foundPurchase?.id === 'PO-001', 'A compra deve ser encontrada')
  assert.deepEqual(foundPurchase, purchase)
})

test('lista as compras na ordem em que foram inseridas', async () => {
  const repository = createMemoryPurchaseStore()

  assert.deepEqual(await repository.list(), [])

  await repository.insert({ id: 'PO-001', amountCents: 12500 })
  await repository.insert({ id: 'PO-002', amountCents: 20000 })

  const purchases = await repository.list()
  assert.deepEqual(
    purchases.map((purchase) => purchase.id),
    ['PO-001', 'PO-002'],
  )
})

test('recusa um ID duplicado e preserva a primeira compra', async () => {
  const repository = createMemoryPurchaseStore()

  await repository.insert({ id: 'PO-001', amountCents: 12500 })

  await assert.rejects(
    repository.insert({ id: 'PO-001', amountCents: 20000 }),
    { code: 'CONFLICT' },
  )

  const purchase = await repository.get('PO-001')
  assert.equal(purchase.amountCents, 12500)
})

test('rejeição não permite que o retorno altere o registro armazenado', async () => {
  const repository = createMemoryPurchaseStore()
  await repository.insert({
    id: 'PO-001',
    amountCents: 12500,
    status: 'pending_approval',
  })

  const rejected = await repository.reject({ purchaseId: 'PO-001' })
  rejected.status = 'approved'
  rejected.amountCents = 1

  assert.deepEqual(await repository.get('PO-001'), {
    id: 'PO-001',
    amountCents: 12500,
    status: 'rejected',
  })
})
