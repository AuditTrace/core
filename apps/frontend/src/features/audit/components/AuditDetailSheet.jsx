import { useLayoutEffect, useRef } from 'react'
import {
  Badge,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/ui'
import {
  entityKey,
  entityText,
  eventLabel,
  eventsForEntity,
  formatAuditDate,
  orderEvents,
} from '../logic/auditRecords'
import { AuditRecordButton } from './AuditTable'
import { AuditTimeline } from './AuditTimeline'

function DetailSection({ title, children }) {
  return (
    <section className="space-y-3 rounded-xl border bg-surface p-4 text-sm wrap-anywhere">
      <h3 className="font-heading text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function DetailFields({ fields }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function EventDetail({
  event,
  events,
  evidence,
  evidenceAvailable,
  actorName,
  onOpen,
}) {
  const related = orderEvents(
    eventsForEntity(events, entityKey(event)).filter(
      (item) => item.id !== event.id,
    ),
  )

  return (
    <>
      <DetailSection title="Registro do evento">
        {event.details && (
          <p className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {event.details}
          </p>
        )}
        <DetailFields
          fields={[
            ['Ator', actorName(event.actorId)],
            ['Entidade', entityText(event)],
            ['Política', event.relatedPolicyCode],
            ['Sequência do registro', event.sequenceNumber],
            ...(event.correlationId
              ? [['Correlação', event.correlationId]]
              : []),
          ]}
        />
      </DetailSection>
      <DetailSection title="Evidências">
        {evidence?.length > 0 && (
          <ul className="divide-y">
            {evidence.map((item) => (
              <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                <AuditRecordButton kind="evidence" id={item.id} onOpen={onOpen}>
                  {item.title}
                </AuditRecordButton>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {item.id}
                </p>
              </li>
            ))}
          </ul>
        )}
        {event.evidenceData != null && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Dados anexados ao evento
            </p>
            <pre className="min-w-0 rounded-md bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere">
              {JSON.stringify(event.evidenceData, null, 2)}
            </pre>
          </div>
        )}
        {!evidence?.length && event.evidenceData == null && (
          <p className="text-muted-foreground">
            {evidenceAvailable
              ? 'Nenhuma evidência vinculada ao evento.'
              : 'Nenhum dado de evidência anexado ao evento.'}
          </p>
        )}
      </DetailSection>
      <DetailSection title="Linha do tempo da entidade">
        {related.length > 0 ? (
          <AuditTimeline
            events={related}
            actorName={actorName}
            onOpen={onOpen}
          />
        ) : (
          <p className="text-muted-foreground">
            Nenhum outro evento disponível para esta entidade.
          </p>
        )}
      </DetailSection>
    </>
  )
}

function EvidenceDetail({ item, event, description, onOpen }) {
  return (
    <>
      <DetailSection title="Evidência registrada">
        {description && (
          <p className="leading-relaxed text-muted-foreground">{description}</p>
        )}
        <DetailFields
          fields={[
            ['Entidade', entityText(event)],
            ['Alerta associado', item.alertId],
            ...(item.externalReference
              ? [['Referência', item.externalReference]]
              : []),
          ]}
        />
      </DetailSection>
      <DetailSection title="Evento vinculado">
        {event ? (
          <>
            <AuditRecordButton kind="event" id={event.id} onOpen={onOpen}>
              {eventLabel(event)}
            </AuditRecordButton>
            <p className="font-mono text-xs text-muted-foreground">
              {event.id}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">
            {item.auditEventId ?? 'Nenhum evento vinculado.'}
          </p>
        )}
      </DetailSection>
    </>
  )
}

function AuditDetailSheet({
  selection,
  data,
  index,
  actorName,
  onOpen,
  onClose,
  returnFocus,
}) {
  const titleRef = useRef(null)
  const isEvent = selection?.kind === 'event'
  const record = isEvent
    ? index.eventsById.get(selection.id)
    : data.evidence?.find((item) => item.id === selection?.id)

  useLayoutEffect(() => {
    // Linked records replace the contents of the same sheet.
    titleRef.current?.focus()
  }, [record])

  return (
    <Sheet open={Boolean(record)} onOpenChange={(open) => !open && onClose()}>
      {record && (
        <SheetContent
          className="w-full gap-4 p-4 sm:w-[min(33rem,90vw)] sm:p-6"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            titleRef.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            returnFocus()
          }}
        >
          <SheetHeader className="pr-8">
            <Badge variant="outline">Somente consulta</Badge>
            <SheetTitle
              ref={titleRef}
              tabIndex={-1}
              className="text-xl wrap-anywhere outline-none"
            >
              {isEvent ? eventLabel(record) : record.title}
            </SheetTitle>
            <SheetDescription className="wrap-anywhere">
              <span className="font-mono">{record.id}</span>
              {' · '}
              <time dateTime={record.createdAt}>
                {formatAuditDate(record.createdAt)}
              </time>
            </SheetDescription>
          </SheetHeader>
          {isEvent ? (
            <EventDetail
              event={record}
              events={data.events}
              evidence={index.evidenceByEvent.get(record.id)}
              evidenceAvailable={data.evidence !== null}
              actorName={actorName}
              onOpen={onOpen}
            />
          ) : (
            <EvidenceDetail
              item={record}
              event={index.eventsById.get(record.auditEventId)}
              description={data.evidenceDescriptions?.[record.id]}
              onOpen={onOpen}
            />
          )}
        </SheetContent>
      )}
    </Sheet>
  )
}

export { AuditDetailSheet }
