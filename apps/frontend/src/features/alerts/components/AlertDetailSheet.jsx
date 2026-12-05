import { FileCheck2, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { RiskBadge, StatusBadge } from '@/shared/components'
import {
  Badge,
  Button,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/ui'
import {
  formatAlertDate,
  getDecisionLabel,
  getSeverityLabel,
  getSeverityTone,
  getStatusLabel,
  getStatusTone,
} from '../utils/alertPresentation'

function AlertDetailSheet({
  alert,
  isDemoMode,
  fifoPosition,
  open,
  onOpenChange,
  onStartReview,
  restoreFocusRef,
}) {
  if (!alert) {
    return null
  }

  const isReviewed = alert.status === 'Reviewed'
  const uniqueEvidenceIds = Array.from(new Set(alert.evidenceIds ?? []))

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          if (restoreFocusRef?.current) {
            event.preventDefault()
            restoreFocusRef.current.focus()
            restoreFocusRef.current = null
          }
        }}
      >
        <SheetHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {alert.id}
            </Badge>
            <Badge variant="secondary">{alert.policyCode}</Badge>
            <RiskBadge
              label={getSeverityLabel(alert.severity)}
              tone={getSeverityTone(alert.severity)}
            />
            <StatusBadge
              label={getStatusLabel(alert.status)}
              tone={getStatusTone(alert.status)}
            />
          </div>
          <SheetTitle className="mt-2 text-left text-lg">
            {alert.title}
          </SheetTitle>
          <SheetDescription className="text-left">
            {alert.subjectName
              ? `${alert.subjectName} (${alert.subjectId})`
              : alert.subjectId}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 px-4 py-5 text-sm">
          {fifoPosition !== null && (
            <div className="rounded-lg border bg-surface-subtle p-3 text-xs text-text-secondary">
              Posição na fila FIFO:{' '}
              <strong className="text-text-primary">
                #{fifoPosition}
                {fifoPosition === 1 ? ' (Cabeça da fila)' : ''}
              </strong>
            </div>
          )}

          <section className="space-y-1.5">
            <h3 className="font-heading text-xs font-semibold tracking-wide text-text-secondary uppercase">
              Descrição da ocorrência
            </h3>
            <p className="leading-relaxed text-text-primary">
              {alert.description || 'Nenhuma descrição adicional informada.'}
            </p>
            <p className="text-xs text-text-secondary">
              Registrado em {formatAlertDate(alert.createdAt)}
            </p>
          </section>

          {!isDemoMode && alert.subjectType === 'purchase_order' && (
            <Button variant="outline" size="sm" asChild>
              <Link
                to={'/compras?compra=' + encodeURIComponent(alert.subjectId)}
              >
                Ver compra {alert.subjectId}
              </Link>
            </Button>
          )}

          <Separator />

          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <FileCheck2
                aria-hidden="true"
                className="size-4 text-text-secondary"
              />
              <h3 className="font-heading text-xs font-semibold tracking-wide text-text-secondary uppercase">
                Evidências vinculadas ({uniqueEvidenceIds.length})
              </h3>
            </div>
            {uniqueEvidenceIds.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {uniqueEvidenceIds.map((evidenceId) => (
                  <li key={evidenceId}>
                    <Badge variant="outline" className="font-mono text-xs">
                      {evidenceId}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-secondary">
                Nenhuma evidência vinculada até o momento.
              </p>
            )}
            {!isDemoMode && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  to={
                    '/auditoria?fonte=api&busca=' + encodeURIComponent(alert.id)
                  }
                >
                  Ver registros relacionados na auditoria
                </Link>
              </Button>
            )}
          </section>

          {isReviewed && (
            <>
              <Separator />
              <section className="space-y-2 rounded-lg border bg-surface-subtle p-3.5">
                <div className="flex items-center gap-2">
                  <ShieldAlert
                    aria-hidden="true"
                    className="size-4 text-primary"
                  />
                  <h3 className="font-heading text-xs font-semibold tracking-wide text-text-primary uppercase">
                    Resultado da revisão
                  </h3>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-text-secondary">Decisão</dt>
                    <dd className="font-medium text-text-primary">
                      {getDecisionLabel(alert.decision)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-secondary">Revisor (simulado)</dt>
                    <dd className="font-mono text-text-primary">
                      {alert.reviewedBy || '—'}
                    </dd>
                  </div>
                </dl>
                <div className="text-xs">
                  <p className="text-text-secondary">Justificativa</p>
                  <p className="mt-1 text-text-primary">
                    {alert.decisionJustification || '—'}
                  </p>
                </div>
                {alert.reviewedAt && (
                  <p className="text-xs text-text-secondary">
                    Revisado em {formatAlertDate(alert.reviewedAt)}
                  </p>
                )}
              </section>
            </>
          )}
        </div>

        <SheetFooter className="border-t pt-4">
          {!isReviewed && (
            <Button
              type="button"
              onClick={() => {
                if (restoreFocusRef) {
                  restoreFocusRef.current = null
                }
                onOpenChange(false)
                onStartReview(alert)
              }}
            >
              Registrar revisão
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

export { AlertDetailSheet }
