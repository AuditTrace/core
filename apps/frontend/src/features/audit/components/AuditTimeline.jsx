import { AuditRecordButton } from './AuditTable'
import { eventLabel, formatAuditDate } from '../logic/auditRecords'

function AuditTimeline({ events, actorName, onOpen }) {
  return (
    <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-3 before:left-1 before:w-px before:bg-primary/25">
      {events.map((event) => (
        <li key={event.id} className="relative min-w-0 pl-6">
          <span
            aria-hidden="true"
            className="absolute top-2 left-0 size-2.5 rounded-full bg-primary ring-2 ring-surface"
          />
          <AuditRecordButton kind="event" id={event.id} onOpen={onOpen}>
            {eventLabel(event)}
          </AuditRecordButton>
          <p className="mt-0.5 text-xs leading-relaxed break-words text-muted-foreground">
            <time dateTime={event.createdAt}>
              {formatAuditDate(event.createdAt)}
            </time>
            {' · '}
            {event.id}
            {' · '}
            {actorName(event.actorId)}
          </p>
        </li>
      ))}
    </ol>
  )
}

export { AuditTimeline }
