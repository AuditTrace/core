import { randomUUID } from 'node:crypto'
import {
  optionalDescription,
  purchaseError,
  requireAmountCents,
  requireOpaqueId,
} from './validation.js'

export function createPurchaseService({
  repository,
  createAlert,
  appendAuditEvent,
  runInTransaction,
  listAlerts,
  listAuditEvents,
  actorDirectory,
  getSupplier,
}) {
  async function getDemoActor(actorId) {
    if (!actorDirectory) return null
    const actor = await actorDirectory.getActor(actorId)
    if (!actor) {
      throw purchaseError(
        'ACTOR_NOT_FOUND',
        'Ator demonstrativo não encontrado.',
      )
    }
    return actor
  }

  function requireCapability(actor, capability) {
    if (actor && actor[capability] !== true) {
      throw purchaseError(
        'ACTOR_FORBIDDEN',
        'O ator demonstrativo não possui permissão para esta operação.',
      )
    }
  }

  async function getPurchase({ purchaseId }) {
    requireOpaqueId(purchaseId, 'purchaseId')
    const purchase = await repository.get(purchaseId)

    if (!purchase) {
      throw purchaseError('NOT_FOUND', 'Compra não encontrada.')
    }

    return purchase
  }

  return {
    async createPurchase({
      requesterId,
      supplierId,
      amountCents,
      description,
      businessJustification,
    }) {
      requireOpaqueId(requesterId, 'requesterId')
      requireOpaqueId(supplierId, 'supplierId')
      requireAmountCents(amountCents)
      requireCapability(await getDemoActor(requesterId), 'canRequest')
      if (getSupplier && !(await getSupplier(supplierId))) {
        throw purchaseError('SUPPLIER_NOT_FOUND', 'Fornecedor não encontrado.')
      }

      const purchase = {
        id: randomUUID(),
        requesterId,
        supplierId,
        amountCents,
        description: optionalDescription(description, 'description'),
        businessJustification: optionalDescription(
          businessJustification,
          'businessJustification',
        ),
        status: 'pending_approval',
        createdAt: new Date().toISOString(),
      }

      await repository.insert(purchase)
      return purchase
    },

    getPurchase,

    async listPurchases() {
      return repository.list()
    },

    async listDemoActors() {
      if (!actorDirectory) {
        throw purchaseError(
          'DEMO_CONTEXT_UNAVAILABLE',
          'Atores demonstrativos indisponíveis.',
        )
      }
      return actorDirectory.listActors()
    },

    async getPurchaseHistory({ purchaseId }) {
      await getPurchase({ purchaseId })
      return repository.listApprovals(purchaseId)
    },

    async getPurchaseTrace({ purchaseId }) {
      await getPurchase({ purchaseId })
      const [approvals, alerts, auditEvents] = await Promise.all([
        repository.listApprovals(purchaseId),
        listAlerts
          ? listAlerts({ filters: { subjectId: purchaseId } })
          : Promise.resolve(null),
        listAuditEvents
          ? listAuditEvents({ purchaseId })
          : Promise.resolve(null),
      ])
      return { approvals, alerts, auditEvents }
    },

    async changePurchaseAmount({ purchaseId, actorId, amountCents }) {
      requireOpaqueId(actorId, 'actorId')
      requireAmountCents(amountCents)
      const currentPurchase = await getPurchase({ purchaseId })
      const actor = await getDemoActor(actorId)
      requireCapability(actor, 'canEdit')
      if (actor && actorId !== currentPurchase.requesterId) {
        throw purchaseError(
          'ACTOR_FORBIDDEN',
          'Apenas o solicitante pode alterar esta compra.',
        )
      }

      if (currentPurchase.amountCents === amountCents) {
        return { purchase: currentPurchase }
      }

      if (currentPurchase.status !== 'approved') {
        const result = await repository.changeAmount({
          purchaseId,
          expectedAmountCents: currentPurchase.amountCents,
          amountCents,
        })
        return { purchase: result.purchase }
      }

      return runInTransaction(async (transaction) => {
        const result = await repository.changeAmount(
          {
            purchaseId,
            expectedAmountCents: currentPurchase.amountCents,
            amountCents,
            invalidatedAt: new Date().toISOString(),
          },
          { transaction },
        )
        const alert = await createAlert(
          {
            policyCode: 'R01',
            subjectId: purchaseId,
            subjectType: 'purchase_order',
            title: 'Aprovação invalidada após alteração de valor',
          },
          { transaction },
        )
        const auditEvent = await appendAuditEvent(
          {
            eventType: 'purchase_approval_invalidated',
            actorId,
            entityType: 'purchase_order',
            entityId: purchaseId,
            relatedPolicyCode: 'R01',
          },
          { transaction },
        )
        return { ...result, alert, auditEvent }
      })
    },

    async approvePurchase({ purchaseId, actorId }) {
      requireOpaqueId(actorId, 'actorId')

      const purchase = await getPurchase({ purchaseId })
      const actor = await getDemoActor(actorId)

      if (purchase.status !== 'pending_approval') {
        throw purchaseError(
          'CONFLICT',
          'A compra não está pendente de aprovação.',
        )
      }

      requireCapability(actor, 'canApprove')

      if (actorId === purchase.requesterId) {
        const details = await runInTransaction(async (transaction) => {
          const alert = await createAlert(
            {
              policyCode: 'R02',
              subjectId: purchaseId,
              subjectType: 'purchase_order',
              title: 'Tentativa de autoaprovação',
            },
            { transaction },
          )

          const auditEvent = await appendAuditEvent(
            {
              eventType: 'self_approval_blocked',
              actorId,
              entityType: 'purchase_order',
              entityId: purchaseId,
              relatedPolicyCode: 'R02',
            },
            { transaction },
          )

          return { alertId: alert.id, auditEventId: auditEvent.id }
        })

        throw purchaseError(
          'SELF_APPROVAL_FORBIDDEN',
          'O solicitante não pode aprovar a própria compra.',
          details,
        )
      }

      const approval = {
        id: randomUUID(),
        purchaseId,
        approverId: actorId,
        approvedAmountCents: purchase.amountCents,
        status: 'valid',
        createdAt: new Date().toISOString(),
      }
      const approvedPurchase = { ...purchase, status: 'approved' }

      await repository.saveApproval(approvedPurchase, approval)

      return { purchase: approvedPurchase, approval }
    },

    // Provisional rejection flow: no alert is created without an agreed rule.
    async rejectPurchase({ purchaseId, actorId, reason }) {
      requireOpaqueId(actorId, 'actorId')
      const purchase = await getPurchase({ purchaseId })
      const actor = await getDemoActor(actorId)
      requireCapability(actor, 'canApprove')
      if (actor && actorId === purchase.requesterId) {
        throw purchaseError(
          'ACTOR_FORBIDDEN',
          'Não é permitido rejeitar a própria solicitação.',
        )
      }
      if (purchase.status !== 'pending_approval') {
        throw purchaseError('CONFLICT', 'A compra não está pendente.')
      }
      const normalizedReason = optionalDescription(reason, 'reason')
      return runInTransaction(async (transaction) => {
        const rejected = await repository.reject(
          { purchaseId },
          { transaction },
        )
        const auditEvent = await appendAuditEvent(
          {
            eventType: 'purchase_rejected',
            actorId,
            entityType: 'purchase_order',
            entityId: purchaseId,
            details: normalizedReason,
          },
          { transaction },
        )
        return { purchase: rejected, decision: 'rejected', auditEvent }
      })
    },
  }
}
