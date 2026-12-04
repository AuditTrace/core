import { ArrowRight } from 'lucide-react'
import { Badge, Button } from '@/shared/components/ui'
import { entityText, eventLabel, formatAuditDate } from '../logic/auditRecords'

function AuditTable({ name, columns, children }) {
  return (
    <div
      role="region"
      aria-label={name}
      tabIndex={0}
      className="relative min-w-0 overflow-x-auto overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <table className="w-full min-w-[45rem] table-fixed text-left text-sm">
        <caption className="sr-only">{name}</caption>
        <thead className="border-b bg-surface-alt/70 text-xs text-muted-foreground">
          <tr>
            {columns.map(([label, width]) => (
              <th
                key={label}
                scope="col"
                className="px-3 py-3 font-semibold first:pl-5"
                style={{ width }}
              >
                {label || <span className="sr-only">Detalhes</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y [&_td]:px-3 [&_td]:py-3.5 [&_td]:align-top [&_td]:wrap-anywhere [&_td:first-child]:pl-5 [&_td:last-child]:px-1.5">
          {children}
        </tbody>
      </table>
    </div>
  )
}

function AuditRecordButton({ children, kind, id, onOpen, className }) {
  return (
    <Button
      type="button"
      variant="link"
      className={`h-auto min-w-0 max-w-full justify-start p-0 text-left whitespace-normal wrap-anywhere ${className ?? ''}`}
      aria-haspopup="dialog"
      onClick={(event) => onOpen(kind, id, event.currentTarget)}
    >
      {children}
    </Button>
  )
}

function AuditTableAction({ kind, id, onOpen }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={`Abrir detalhes de ${id}`}
      aria-haspopup="dialog"
      onClick={(event) => onOpen(kind, id, event.currentTarget)}
    >
      <ArrowRight aria-hidden="true" />
    </Button>
  )
}

function AuditEventTable({ events, evidenceByEvent, actorName, onOpen }) {
  return (
    <AuditTable
      name="Eventos de auditoria"
      columns={[
        ['Evento', '20%'],
        ['Data e hora', '13%'],
        ['Ator', '12%'],
        ['Entidade', '13%'],
        ['Descrição', '25%'],
        ['Evidências', '11%'],
        ['', '6%'],
      ]}
    >
      {events.map((event) => (
        <tr
          key={event.id}
          className="transition-colors hover:bg-surface-alt/60"
        >
          <td>
            <AuditRecordButton id={event.id} kind="event" onOpen={onOpen}>
              {eventLabel(event)}
            </AuditRecordButton>
            <span className="mt-1 block font-mono text-xs text-muted-foreground">
              {event.id}
            </span>
          </td>
          <td>
            <time
              dateTime={event.createdAt}
              className="text-xs leading-relaxed tabular-nums"
            >
              {formatAuditDate(event.createdAt)
                .split(', ')
                .map((part) => (
                  <span key={part} className="block whitespace-nowrap">
                    {part}
                  </span>
                ))}
            </time>
          </td>
          <td className="text-xs leading-relaxed">
            {actorName(event.actorId)}
          </td>
          <td className="text-xs leading-relaxed">{entityText(event)}</td>
          <td className="text-xs leading-relaxed text-muted-foreground">
            <span className="line-clamp-3 whitespace-pre-wrap">
              {event.details || '—'}
            </span>
          </td>
          <td>
            <div className="flex flex-col items-start gap-1">
              {evidenceByEvent.get(event.id)?.map((item) => (
                <AuditRecordButton
                  key={item.id}
                  id={item.id}
                  kind="evidence"
                  onOpen={onOpen}
                  className="font-mono text-xs"
                >
                  {item.id}
                </AuditRecordButton>
              )) ??
                (event.evidenceData == null && (
                  <span className="text-muted-foreground">—</span>
                ))}
              {event.evidenceData != null && (
                <Badge variant="secondary">Anexo</Badge>
              )}
            </div>
          </td>
          <td>
            <AuditTableAction id={event.id} kind="event" onOpen={onOpen} />
          </td>
        </tr>
      ))}
    </AuditTable>
  )
}

function AuditEvidenceTable({ evidence, eventsById, descriptions, onOpen }) {
  return (
    <AuditTable
      name="Evidências de auditoria"
      columns={[
        ['Evidência', '30%'],
        ['Entidade', '20%'],
        ['Alerta', '14%'],
        ['Descrição', '29%'],
        ['', '7%'],
      ]}
    >
      {evidence.map((item) => (
        <tr key={item.id} className="transition-colors hover:bg-surface-alt/60">
          <td>
            <AuditRecordButton id={item.id} kind="evidence" onOpen={onOpen}>
              {item.title}
            </AuditRecordButton>
            <span className="mt-1 block font-mono text-xs text-muted-foreground">
              {item.id}
            </span>
          </td>
          <td className="text-xs leading-relaxed">
            {entityText(eventsById.get(item.auditEventId))}
          </td>
          <td className="font-mono text-xs leading-relaxed">
            {item.alertId || '—'}
          </td>
          <td className="text-xs leading-relaxed text-muted-foreground">
            {descriptions[item.id] || '—'}
          </td>
          <td>
            <AuditTableAction id={item.id} kind="evidence" onOpen={onOpen} />
          </td>
        </tr>
      ))}
    </AuditTable>
  )
}

export { AuditEvidenceTable, AuditEventTable, AuditRecordButton }
