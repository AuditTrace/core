import { randomUUID } from 'node:crypto'

function purchaseError(code, message, details) {
  return Object.assign(new Error(message), { code, details })
}

export function createPurchaseService({
  repository,
  createAlert,
  appendAuditEvent,
  runInTransaction,
}) {
  async function getPurchase({ purchaseId }) {
    const purchase = await repository.get(purchaseId)

    if (!purchase) {
      throw purchaseError('NOT_FOUND', 'Compra não encontrada.')
    }

    return purchase
  }

  function validateAmount(amountCents) {
    if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
      throw purchaseError(
        'VALIDATION_ERROR',
        'Informe um valor em centavos, inteiro e não negativo.',
      )
    }
  }

  return {
    async createPurchase({ requesterId, supplierId, amountCents }) {
      if (
        typeof requesterId !== 'string' ||
        requesterId.trim() === '' ||
        typeof supplierId !== 'string' ||
        supplierId.trim() === ''
      ) {
        throw purchaseError(
          'VALIDATION_ERROR',
          'Informe o solicitante e o fornecedor.',
        )
      }

      validateAmount(amountCents)

      const purchase = {
        id: randomUUID(),
        requesterId,
        supplierId,
        amountCents,
        status: 'pending_approval',
      }

      await repository.insert(purchase)
      return purchase
    },

    getPurchase,

    async listPurchases() {
      return repository.list()
    },

    async changePurchaseAmount({ purchaseId, actorId, amountCents }) {
      if (typeof actorId !== 'string' || actorId.trim() === '') {
        throw purchaseError('VALIDATION_ERROR', 'Informe quem está alterando.')
      }
      validateAmount(amountCents)
      const currentPurchase = await getPurchase({ purchaseId })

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
            subjectType: 'purchase',
            title: 'Aprovação invalidada após alteração de valor',
          },
          { transaction },
        )
        const auditEvent = await appendAuditEvent(
          {
            eventType: 'purchase_approval_invalidated',
            actorId,
            entityType: 'purchase',
            entityId: purchaseId,
            relatedPolicyCode: 'R01',
          },
          { transaction },
        )
        return { ...result, alert, auditEvent }
      })
    },

    async approvePurchase({ purchaseId, actorId }) {
      if (typeof actorId !== 'string' || actorId.trim() === '') {
        throw purchaseError('VALIDATION_ERROR', 'Informe quem está aprovando.')
      }

      const purchase = await getPurchase({ purchaseId })

      if (purchase.status !== 'pending_approval') {
        throw purchaseError(
          'CONFLICT',
          'A compra não está pendente de aprovação.',
        )
      }

      if (actorId === purchase.requesterId) {
        const details = await runInTransaction(async (transaction) => {
          const alert = await createAlert(
            {
              policyCode: 'R02',
              subjectId: purchaseId,
              subjectType: 'purchase',
              title: 'Tentativa de autoaprovação',
            },
            { transaction },
          )

          const auditEvent = await appendAuditEvent(
            {
              eventType: 'self_approval_blocked',
              actorId,
              entityType: 'purchase',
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
  }
}
