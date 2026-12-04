import {
  ClipboardList,
  FilePenLine,
  GitBranch,
  ScrollText,
  ShoppingCart,
} from 'lucide-react'
import { demoActors } from '@/shared/mocks/demoActors'
import { EmptyState } from '@/shared/components/EmptyState'

function AuditEventIcon({ title }) {
  const props = {
    'aria-hidden': true,
    className: 'size-3.5',
    strokeWidth: 1.8,
  }

  if (title.includes('dependência')) return <GitBranch {...props} />
  if (title.includes('aprovação')) return <ClipboardList {...props} />
  if (title.includes('valor')) return <FilePenLine {...props} />
  if (title.includes('Pedido')) return <ShoppingCart {...props} />
  return <ScrollText {...props} />
}

function getMarkerStyle(title) {
  if (title.includes('aprovação')) {
    return 'bg-informative-bg text-informative'
  }
  if (title.includes('Pedido')) return 'bg-risk-low-bg text-risk-low'
  return 'bg-primary-soft text-primary'
}

function AuditTimeline({ events }) {
  if (!events.length) {
    return (
      <EmptyState
        title="Nenhum evento recente"
        description="Não há eventos neste recorte demonstrativo."
        className="min-h-40 border-0 bg-transparent"
      />
    )
  }

  return (
    <ol className="relative space-y-0 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-0.5 before:bg-primary/25">
      {events.map((event) => {
        const actor = demoActors.find(({ id }) => id === event.actorId)
        const markerStyle = getMarkerStyle(event.title)

        return (
          <li key={event.id} className="relative min-w-0 py-1 pl-12">
            <span
              aria-hidden="true"
              className={`absolute top-2 left-0 z-10 grid size-8 place-items-center rounded-full ring-4 ring-surface ${markerStyle}`}
            >
              <AuditEventIcon title={event.title} />
            </span>
            <article className="min-w-0 rounded-lg px-2 py-1 transition-colors hover:bg-surface-alt/60 motion-reduce:transition-none">
              <h3 className="text-sm leading-snug font-semibold text-text-primary">
                {event.title}
              </h3>
              <p className="mt-1 truncate text-xs text-text-secondary">
                <span className="font-medium text-text-primary">
                  {event.id}
                </span>{' '}
                · relacionado a {event.entityId}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-text-secondary">
                {actor && <span>Por {actor.name}</span>}
                <time className="tabular-nums">{event.time}</time>
              </div>
            </article>
          </li>
        )
      })}
    </ol>
  )
}

export { AuditTimeline }
