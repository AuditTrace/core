import { useMemo, useState } from 'react'
import { Bell, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import {
  formatAlertDate,
  getSeverityLabel,
  getSeverityTone,
  selectRecentOpenAlerts,
} from '@/features/alerts/utils/alertPresentation'
import { fetchOpenAlerts } from '@/features/alerts/services/alertsApi'
import { useApiQuery } from '@/shared/api/useApiQuery'
import { EmptyState } from '@/shared/components/EmptyState'
import { RiskBadge } from '@/shared/components/RiskBadge'
import { TraceMascot } from '@/shared/components/TraceMascot'
import { Button } from '@/shared/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/components/ui/popover'

function NotificationsPopover({
  sharedQuery,
  apiReady = true,
  apiChecking = false,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const ownQuery = useApiQuery(
    isOpen && apiReady && !sharedQuery ? fetchOpenAlerts : null,
  )
  const { data, status, refresh, error, errorMessage } = sharedQuery ?? ownQuery
  const alerts = useMemo(
    () => (isOpen && data ? selectRecentOpenAlerts(data) : []),
    [data, isOpen],
  )
  const alertCount = alerts.length

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notificações"
          className="relative"
        >
          <Bell aria-hidden="true" className="size-[18px]" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        sideOffset={10}
        aria-labelledby="notifications-title"
        className="flex max-h-(--radix-popover-content-available-height) w-[min(24rem,calc(100vw-2rem))] origin-[var(--radix-popover-content-transform-origin)] flex-col overflow-hidden p-0 transition-[opacity,transform] duration-150 data-[state=closed]:scale-95 data-[state=closed]:opacity-0 data-[state=open]:scale-100 data-[state=open]:opacity-100 motion-reduce:transition-none"
      >
        <div className="flex shrink-0 items-center justify-between border-b px-4 py-3.5">
          <h2
            id="notifications-title"
            className="font-heading text-sm font-bold text-text-primary"
          >
            Notificações
          </h2>
          <span className="text-xs text-text-secondary">Recentes</span>
        </div>

        <div className="min-h-0 max-h-[min(60vh,24rem)] overflow-y-auto overscroll-contain">
          {!sharedQuery && !apiReady ? (
            <p role="status" className="p-4 text-sm text-text-secondary">
              {apiChecking
                ? 'Aguardando inicialização da API de demonstração…'
                : 'Notificações da API indisponíveis neste modo.'}
            </p>
          ) : status === 'loading' ? (
            <p role="status" className="p-4 text-sm text-text-secondary">
              Carregando notificações…
            </p>
          ) : status === 'error' ? (
            <div className="space-y-2 p-4">
              <p role="alert" className="text-sm">
                {errorMessage ||
                  (error?.code === 'REQUEST_TIMEOUT'
                    ? 'A API não respondeu a tempo. Tente consultar os alertas novamente.'
                    : 'Não foi possível consultar os alertas abertos.')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={refresh}
              >
                Tentar novamente
              </Button>
            </div>
          ) : alertCount > 0 ? (
            <>
              <div className="relative isolate mx-3 mt-3 mb-1 flex items-center gap-1 overflow-hidden rounded-lg bg-linear-to-br from-[#E8F5D9] to-[#CDEFF4] px-2 py-1 sm:gap-1.5 sm:px-3">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10"
                >
                  <span className="absolute -top-12 -right-5 size-36 rounded-full border-[0.875rem] border-white/45" />
                  <span className="absolute -right-12 -bottom-24 size-48 rounded-full border border-primary/10" />
                </div>
                <TraceMascot
                  variant="happyWave"
                  size="clamp(5.5rem, 24vw, 6rem)"
                  className="-my-1"
                />
                <div className="min-w-0">
                  <p className="font-heading text-base leading-snug font-bold text-primary-deep">
                    Olá, eu sou a Trace!
                  </p>
                  <p className="mt-1 text-sm leading-snug text-text-primary">
                    {alertCount === 1
                      ? 'Separei 1 alerta recente para você acompanhar.'
                      : `Separei ${alertCount} alertas recentes para você acompanhar.`}
                  </p>
                </div>
              </div>
              <ul aria-label="Alertas recentes" className="divide-y">
                {alerts.map((alert) => (
                  <li key={alert.id}>
                    <Link
                      className="block space-y-1.5 px-4 py-3 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2"
                      to={`/alertas?aba=todos&busca=${encodeURIComponent(alert.id)}`}
                      onClick={() => setIsOpen(false)}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-[11px] font-semibold tracking-wide text-text-secondary">
                          {alert.id} <span aria-hidden="true">·</span>{' '}
                          {alert.policyCode}
                        </span>
                        <time
                          dateTime={alert.createdAt ?? undefined}
                          className="shrink-0 text-[11px] text-text-secondary"
                        >
                          {formatAlertDate(alert.createdAt)}
                        </time>
                      </div>
                      <p className="text-sm leading-snug font-medium text-text-primary">
                        {alert.title}
                      </p>
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-xs break-words text-text-secondary">
                          Ocorrência {alert.subjectId}
                        </span>
                        <RiskBadge
                          label={getSeverityLabel(alert.severity)}
                          tone={getSeverityTone(alert.severity)}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState
              mascotVariant="happyWave"
              title="Nenhuma notificação"
              description="Os alertas em aberto mais recentes aparecerão aqui."
              className="min-h-0 rounded-none border-0 py-8"
            />
          )}
        </div>

        <div className="shrink-0 border-t p-2">
          <Link
            to="/alertas"
            onClick={() => setIsOpen(false)}
            className="flex min-h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none"
          >
            Ver todos os alertas
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { NotificationsPopover }
