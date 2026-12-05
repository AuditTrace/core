import { ArrowRight, Bell } from 'lucide-react'
import { Link } from 'react-router'
import {
  formatAlertDate,
  getSeverityLabel,
  getSeverityTone,
  getStatusLabel,
} from '@/features/alerts/utils/alertPresentation'
import { EmptyState } from '@/shared/components/EmptyState'
import { RiskBadge } from '@/shared/components/RiskBadge'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/shared/components/ui/card'
import { alertResultsUrl } from '../services/dashboardPresentation.js'

export function DashboardOccurrence({
  alert,
  linked,
  showStatus = false,
  policyName,
}) {
  const content = (
    <>
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"
      >
        <Bell className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-semibold break-words text-text-primary">
          {alert.title}
        </span>
        <span className="mt-1 block text-xs break-words text-text-secondary">
          {alert.id} · {alert.policyCode}
          {policyName ? ` ${policyName}` : ''}
          <span className="hidden sm:inline"> · {alert.subjectId}</span> ·{' '}
          <time dateTime={alert.createdAt ?? undefined}>
            {formatAlertDate(alert.createdAt)}
          </time>
          {showStatus && <> · {getStatusLabel(alert.status)}</>}
        </span>
      </span>
      <RiskBadge
        label={getSeverityLabel(alert.severity)}
        tone={getSeverityTone(alert.severity)}
        className="shrink-0"
      />
    </>
  )
  const rowClass = 'flex min-w-0 items-start gap-2.5 px-2 py-2.5'
  return linked ? (
    <Link
      to={`/alertas?aba=todos&busca=${encodeURIComponent(alert.id)}`}
      className={`${rowClass} rounded-md hover:bg-canvas focus-visible:outline-2`}
    >
      {content}
    </Link>
  ) : (
    <article className={rowClass}>{content}</article>
  )
}

export function DashboardOccurrences({
  alerts,
  linked,
  policyNames,
  compact = false,
}) {
  return (
    <Card className="min-w-0 gap-3 py-5">
      <CardHeader className="flex flex-wrap items-start justify-between gap-2 px-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {compact ? 'Atenção necessária' : 'Ocorrências recentes'}
          </h2>
          <CardDescription className="mt-1">
            {compact
              ? 'Alertas abertos mais recentes'
              : 'Últimos alertas registrados, em qualquer estado'}
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to={alertResultsUrl({ scope: compact ? 'open' : 'total' })}>
            Ver alertas <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        {alerts.length ? (
          <ul className="divide-y">
            {alerts.map((alert) => (
              <li key={alert.id}>
                <DashboardOccurrence
                  alert={alert}
                  linked={linked}
                  showStatus={!compact}
                  policyName={policyNames.get(alert.policyCode)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={
              compact ? 'Nenhum alerta aberto' : 'Nenhuma ocorrência recente'
            }
            className="min-h-28 border-0 bg-transparent py-4"
          />
        )}
      </CardContent>
    </Card>
  )
}
