import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { getReviewQueueErrorMessage } from '@/features/alerts/utils/alertPresentation'
import { EmptyState } from '@/shared/components/EmptyState'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/shared/components/ui/card'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { AuditTimeline } from './AuditTimeline.jsx'
import {
  DashboardOccurrence,
  DashboardOccurrences,
} from './DashboardOccurrences.jsx'

export function DashboardActivity({
  summary,
  linked,
  policyNames,
  reviewQueue,
}) {
  const { count, head } = reviewQueue.data ?? {}
  return (
    <>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <DashboardOccurrences
          alerts={summary.recentOccurrences}
          linked={linked}
          policyNames={policyNames}
        />
        <Card className="min-w-0 gap-3 py-5">
          <CardHeader className="flex flex-wrap items-start justify-between gap-2 px-4 sm:px-6">
            <div>
              <h2 className="text-base font-semibold">Fila de revisão FIFO</h2>
              <CardDescription className="mt-1">
                Primeiro a entrar, primeiro a sair.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/alertas?aba=fila">
                Abrir fila <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {!linked ? (
              <EmptyState
                title="Fila operacional na Central de Alertas"
                description="Esta prévia exibe dados ilustrativos. Use Abrir fila para consultar a fila da API."
                className="min-h-0 border-0 bg-transparent py-4"
              />
            ) : reviewQueue.status === 'loading' ? (
              <div role="status" aria-label="Consultando a fila de revisão">
                <Skeleton className="h-16 w-full" />
              </div>
            ) : reviewQueue.status === 'success' ? (
              <>
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b pb-3 text-sm text-text-secondary">
                  <strong className="font-heading text-3xl leading-none font-bold tracking-tight text-primary tabular-nums">
                    {count}
                  </strong>{' '}
                  <span>
                    {count === 1 ? 'ocorrência' : 'ocorrências'} aguardando
                    revisão
                  </span>
                </p>
                {head ? (
                  <>
                    <h3 className="pt-3 text-xs font-semibold text-primary">
                      Próxima ocorrência para revisão
                    </h3>
                    <DashboardOccurrence
                      alert={head}
                      linked
                      policyName={policyNames.get(head.policyCode)}
                    />
                  </>
                ) : (
                  <p className="pt-3 text-sm text-text-secondary">
                    Novos alertas pendentes aparecerão aqui.
                  </p>
                )}
              </>
            ) : null}
            {reviewQueue.status === 'error' && (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-2 text-sm text-text-secondary"
              >
                <p>{getReviewQueueErrorMessage(reviewQueue.error)}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={reviewQueue.refresh}
                >
                  Tentar novamente
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0 gap-3 py-5">
        <CardHeader className="flex flex-wrap items-start justify-between gap-2 px-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold">Timeline de auditoria</h2>
            <CardDescription className="mt-1">
              Eventos mais recentes da trilha
            </CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auditoria?fonte=api">
              Ver trilha <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <AuditTimeline events={summary.recentAuditEvents} linked={linked} />
        </CardContent>
      </Card>
    </>
  )
}
