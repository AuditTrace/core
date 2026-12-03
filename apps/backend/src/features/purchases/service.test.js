import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryPurchaseStore } from './repository.memory.js'
import { createMemoryGovernanceMock } from './governance.memory.js'
import { createPurchaseService } from './service.js'

const validInput = {
  requesterId: 'USR-018',
  supplierId: 'SUP-001',
  amountCents: 12500,
}

test('cadastra uma compra com ID e situação pendente', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })

  const purchase = await service.createPurchase(validInput)

  assert.ok(purchase.id)
  assert.equal(purchase.status, 'pending_approval')
  assert.deepEqual(await repository.get(purchase.id), purchase)
})

test('recusa valores inválidos sem guardar uma compra', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })

  for (const amountCents of ['12500', 12.5, -100]) {
    await assert.rejects(
      service.createPurchase({ ...validInput, amountCents }),
      { code: 'VALIDATION_ERROR' },
    )
  }

  assert.deepEqual(await repository.list(), [])
})

test('recusa cadastro sem fornecedor', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })

  await assert.rejects(
    service.createPurchase({ ...validInput, supplierId: undefined }),
    { code: 'VALIDATION_ERROR' },
  )

  assert.deepEqual(await repository.list(), [])
})

test('consulta uma compra pelo ID e avisa quando ela não existe', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })
  const purchase = await service.createPurchase(validInput)

  assert.deepEqual(
    await service.getPurchase({ purchaseId: purchase.id }),
    purchase,
  )

  await assert.rejects(service.getPurchase({ purchaseId: 'PO-INEXISTENTE' }), {
    code: 'NOT_FOUND',
  })
})

test('lista as compras cadastradas pelo serviço', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })

  assert.deepEqual(await service.listPurchases(), [])

  const purchase = await service.createPurchase(validInput)

  assert.deepEqual(await service.listPurchases(), [purchase])
})

function createGovernanceMocks() {
  const alerts = []
  const auditEvents = []

  return {
    alerts,
    auditEvents,
    createAlert: async (input, { transaction }) => {
      assert.equal(transaction, 'transaction-1')
      const alert = { id: 'ALT-001', ...input }
      alerts.push(alert)
      return alert
    },
    appendAuditEvent: async (input, { transaction }) => {
      assert.equal(transaction, 'transaction-1')
      const auditEvent = { id: 'EVT-001', ...input }
      auditEvents.push(auditEvent)
      return auditEvent
    },
    runInTransaction: async (callback) => callback('transaction-1'),
  }
}

test('bloqueia autoaprovação após persistir alerta e auditoria', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createGovernanceMocks()
  const service = createPurchaseService({ repository, ...governance })
  const purchase = await service.createPurchase(validInput)

  await assert.rejects(
    service.approvePurchase({ purchaseId: purchase.id, actorId: 'USR-018' }),
    (error) => {
      assert.equal(error.code, 'SELF_APPROVAL_FORBIDDEN')
      assert.deepEqual(error.details, {
        alertId: 'ALT-001',
        auditEventId: 'EVT-001',
      })
      return true
    },
  )

  assert.equal((await repository.get(purchase.id)).status, 'pending_approval')
  assert.equal(governance.alerts.length, 1)
  assert.equal(governance.auditEvents.length, 1)
  assert.equal(await repository.getValidApproval(purchase.id), null)
})

test('aprova uma compra quando o ator é diferente do solicitante', async () => {
  const repository = createMemoryPurchaseStore()
  const service = createPurchaseService({ repository })
  const purchase = await service.createPurchase(validInput)

  const result = await service.approvePurchase({
    purchaseId: purchase.id,
    actorId: 'USR-019',
  })

  assert.equal(result.purchase.status, 'approved')
  assert.equal(result.approval.approverId, 'USR-019')
  assert.deepEqual(
    await repository.getValidApproval(purchase.id),
    result.approval,
  )
  assert.equal((await repository.get(purchase.id)).status, 'approved')
})

test('R01 invalida aprovação, registra efeitos e permite nova aprovação', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({ repository, ...governance })
  const created = await service.createPurchase(validInput)
  const first = await service.approvePurchase({
    purchaseId: created.id,
    actorId: 'USR-019',
  })

  const changed = await service.changePurchaseAmount({
    purchaseId: created.id,
    actorId: 'USR-020',
    amountCents: 15000,
  })

  console.assert(
    changed.purchase.status === 'pending_approval',
    'R01 exige nova aprovação',
  )
  assert.equal(changed.purchase.amountCents, 15000)
  assert.equal(changed.purchase.status, 'pending_approval')
  assert.equal(changed.invalidatedApproval.id, first.approval.id)
  assert.equal(changed.invalidatedApproval.status, 'invalidated')
  assert.equal(await repository.getValidApproval(created.id), null)
  assert.equal(governance.alerts.length, 1)
  assert.equal(governance.alerts[0].policyCode, 'R01')
  assert.equal(governance.auditEvents.length, 1)
  assert.equal(governance.auditEvents[0].relatedPolicyCode, 'R01')

  const second = await service.approvePurchase({
    purchaseId: created.id,
    actorId: 'USR-021',
  })
  assert.equal(second.approval.approvedAmountCents, 15000)
  assert.equal((await repository.listApprovals(created.id)).length, 2)
  assert.equal(
    (await repository.listApprovals(created.id))[0].status,
    'invalidated',
  )
  assert.equal(
    (await repository.getValidApproval(created.id)).id,
    second.approval.id,
  )
})

test('valor igual não invalida a aprovação nem gera alerta', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({ repository, ...governance })
  const created = await service.createPurchase(validInput)
  const approved = await service.approvePurchase({
    purchaseId: created.id,
    actorId: 'USR-019',
  })

  const result = await service.changePurchaseAmount({
    purchaseId: created.id,
    actorId: 'USR-020',
    amountCents: 12500,
  })

  assert.equal(result.purchase.status, 'approved')
  assert.equal(
    (await repository.getValidApproval(created.id)).id,
    approved.approval.id,
  )
  assert.deepEqual(governance.alerts, [])
  assert.deepEqual(governance.auditEvents, [])
})

test('falha na auditoria descarta alteração, invalidação e alerta', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({
    repository,
    ...governance,
    appendAuditEvent: async () => {
      throw Object.assign(new Error('Falha simulada'), {
        code: 'PERSISTENCE_ERROR',
      })
    },
  })
  const created = await service.createPurchase(validInput)
  const approved = await service.approvePurchase({
    purchaseId: created.id,
    actorId: 'USR-019',
  })

  await assert.rejects(
    service.changePurchaseAmount({
      purchaseId: created.id,
      actorId: 'USR-020',
      amountCents: 15000,
    }),
    { code: 'PERSISTENCE_ERROR' },
  )

  assert.equal((await repository.get(created.id)).amountCents, 12500)
  assert.equal((await repository.get(created.id)).status, 'approved')
  assert.equal(
    (await repository.getValidApproval(created.id)).id,
    approved.approval.id,
  )
  assert.deepEqual(governance.alerts, [])
})

test('falha na auditoria da R02 não deixa alerta parcial nem aprovação', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({
    repository,
    ...governance,
    appendAuditEvent: async () => {
      throw Object.assign(new Error('Falha simulada'), {
        code: 'PERSISTENCE_ERROR',
      })
    },
  })
  const created = await service.createPurchase(validInput)

  await assert.rejects(
    service.approvePurchase({ purchaseId: created.id, actorId: 'USR-018' }),
    { code: 'PERSISTENCE_ERROR' },
  )

  assert.equal((await repository.get(created.id)).status, 'pending_approval')
  assert.equal(await repository.getValidApproval(created.id), null)
  assert.deepEqual(governance.alerts, [])
})

test('editar compra pendente não dispara R01', async () => {
  const repository = createMemoryPurchaseStore()
  const governance = createMemoryGovernanceMock()
  const service = createPurchaseService({ repository, ...governance })
  const created = await service.createPurchase(validInput)

  const changed = await service.changePurchaseAmount({
    purchaseId: created.id,
    actorId: 'USR-018',
    amountCents: 15000,
  })

  assert.equal(changed.purchase.amountCents, 15000)
  assert.equal(changed.invalidatedApproval, undefined)
  assert.deepEqual(governance.alerts, [])
  assert.deepEqual(governance.auditEvents, [])
})
