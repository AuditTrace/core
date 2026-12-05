import {
  ClipboardList,
  FilePenLine,
  ScrollText,
  ShoppingCart,
} from 'lucide-react'
import { Link } from 'react-router'
import { formatAlertDate } from '@/features/alerts/utils/alertPresentation'
import { demoActors } from '@/shared/mocks/demoActors'
import { EmptyState } from '@/shared/components/EmptyState'
import { DashboardIdentifiers } from './DashboardIdentifiers.jsx'

const iconProps = {
  'aria-hidden': true,
  className: 'size-3.5',
  strokeWidth: 1.8,
}
const eventTypes = new Map([
  [
    'purchase_approval_invalidated',
    { label: 'Aprovação invalidada', icon: <FilePenLine {...iconProps} /> },
  ],
  [
    'self_approval_blocked',
    {
      label: 'Autoaprovação bloqueada',
      icon: <ClipboardList {...iconProps} />,
    },
  ],
  [
    'purchase_rejected',
    { label: 'Compra rejeitada', icon: <ShoppingCart {...iconProps} /> },
  ],
  [
    'ALERT_REVIEWED',
    { label: 'Alerta revisado', icon: <ClipboardList {...iconProps} /> },
  ],
])

function AuditTimeline({ events, linked }) {
  if (!events.length) {
    return (
      <EmptyState
        title="Nenhum evento recente"
        description="Os últimos eventos registrados aparecerão aqui."
        className="min-h-40 border-0 bg-transparent"
      />
    )
  }

  return (
    <ol className="relative space-y-0 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-0.5 before:bg-primary/25">
      {events.map((event) => {
        const actor = demoActors.find(({ id }) => id === event.actorId)
        const { icon, label = event.eventType } =
          eventTypes.get(event.eventType) ?? {}

        return (
          <li key={event.id} className="relative min-w-0 py-1 pl-12">
            <span
              aria-hidden="true"
              className="absolute top-2 left-0 z-10 grid size-8 place-items-center rounded-full bg-primary-soft text-primary ring-4 ring-surface"
            >
              {icon ?? <ScrollText {...iconProps} />}
            </span>
            <article className="min-w-0 rounded-lg px-2 py-1 transition-colors hover:bg-surface-alt/60 motion-reduce:transition-none">
              <h3 className="text-sm leading-snug font-semibold text-text-primary">
                {linked ? (
                  <Link
                    className="rounded-sm hover:underline focus-visible:outline-2"
                    to={`/auditoria?fonte=api&busca=${encodeURIComponent(event.id)}`}
                  >
                    {label}
                  </Link>
                ) : (
                  label
                )}
              </h3>
              <div className="mt-1">
                <DashboardIdentifiers
                  items={[
                    ['Evento', event.id],
                    ['Registro', event.entityId],
                    ['Autor', actor ? null : event.actorId],
                  ]}
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-text-secondary">
                {actor && <span>Por {actor.name}</span>}
                <time
                  dateTime={event.createdAt ?? undefined}
                  className="tabular-nums"
                >
                  {formatAlertDate(event.createdAt)}
                </time>
              </div>
            </article>
          </li>
        )
      })}
    </ol>
  )
}

export { AuditTimeline }
