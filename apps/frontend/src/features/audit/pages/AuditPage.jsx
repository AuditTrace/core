import { RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '@/shared/api/apiClient'
import { EmptyState } from '@/shared/components/EmptyState'
import { LoadingState } from '@/shared/components/LoadingState'
import { PageHeader } from '@/shared/components/PageHeader'

const ENTITY_LABELS = {
  purchase_order: 'Compra',
  supplier: 'Fornecedor',
  alert: 'Alerta',
  purchase_approval: 'Aprovação',
  security_assessment: 'Avaliação de segurança',
  policy: 'Política',
}

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Data indisponível'
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

function formatEventType(value) {
  return String(value ?? '').replaceAll('_', ' ')
}

function AuditPage() {
  const [events, setEvents] = useState([])
  const [search, setSearch] = useState('')
  const [entityType, setEntityType] = useState('')
  const [order, setOrder] = useState('desc')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    apiClient
      .get('/audit-events', {
        query: { order },
        signal: controller.signal,
      })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('Unexpected audit response')
        }
        setEvents(result)
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setErrorMessage(
            error?.code === 'SUPABASE_UNAVAILABLE'
              ? 'O serviço de persistência não está configurado neste ambiente.'
              : 'Não foi possível carregar o histórico de auditoria.',
          )
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [order, reloadVersion])

  function reloadEvents() {
    setIsLoading(true)
    setErrorMessage('')
    setReloadVersion((version) => version + 1)
  }

  function toggleOrder() {
    setIsLoading(true)
    setErrorMessage('')
    setOrder((currentOrder) => (currentOrder === 'desc' ? 'asc' : 'desc'))
  }

  const filteredEvents = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR')

    return events.filter((event) => {
      if (entityType && event.entityType !== entityType) {
        return false
      }

      if (!normalizedSearch) {
        return true
      }

      const searchableText = [
        event.eventType,
        event.entityType,
        ENTITY_LABELS[event.entityType],
        event.entityId,
        event.id,
        event.actorId,
        event.relatedPolicyCode,
        event.correlationId,
        event.details,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('pt-BR')

      return searchableText.includes(normalizedSearch)
    })
  }, [entityType, events, search])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditoria"
        description="Histórico cronológico de eventos persistidos e seus vínculos."
        actions={
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text-primary transition-colors hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            onClick={reloadEvents}
            disabled={isLoading}
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Atualizar
          </button>
        }
      />

      <section
        aria-label="Filtros do histórico"
        className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_16rem_auto]"
      >
        <label className="relative block">
          <span className="sr-only">Buscar eventos</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
          />
          <input
            className="min-h-10 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm text-text-primary placeholder:text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por evento, entidade ou ator"
          />
        </label>

        <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm text-text-secondary">
          <span>Entidade</span>
          <select
            className="min-h-10 min-w-0 rounded-lg border border-border bg-background px-3 text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            value={entityType}
            onChange={(event) => setEntityType(event.target.value)}
          >
            <option value="">Todas</option>
            {Object.entries(ENTITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="min-h-10 rounded-lg border border-border bg-background px-3 text-sm font-medium text-text-primary transition-colors hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={toggleOrder}
          aria-label="Alternar ordenação do histórico"
        >
          {order === 'desc'
            ? 'Mais recentes primeiro'
            : 'Mais antigos primeiro'}
        </button>
      </section>

      {errorMessage ? (
        <section
          role="alert"
          className="rounded-xl border border-risk-high/30 bg-risk-high-bg p-5 text-sm text-risk-high"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            className="mt-3 min-h-9 rounded-lg border border-current px-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            onClick={reloadEvents}
          >
            Tentar novamente
          </button>
        </section>
      ) : isLoading ? (
        <LoadingState label="Carregando histórico de auditoria" />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          title={
            events.length === 0
              ? 'Nenhum evento registrado'
              : 'Nenhum resultado'
          }
          description={
            events.length === 0
              ? 'Os eventos aparecerão aqui após serem persistidos pela aplicação.'
              : 'Ajuste a busca ou o filtro de entidade para ver outros eventos.'
          }
          className="border-border"
        />
      ) : (
        <ol
          aria-label="Eventos de auditoria"
          className="relative space-y-3 before:absolute before:top-5 before:bottom-5 before:left-[1.125rem] before:w-px before:bg-primary/25"
        >
          {filteredEvents.map((event) => (
            <li
              key={event.id}
              className="relative rounded-xl border border-border bg-surface p-4 pl-12 shadow-sm"
            >
              <span
                aria-hidden="true"
                className="absolute top-5 left-3 size-4 rounded-full border-4 border-surface bg-primary ring-1 ring-primary/30"
              />
              <article className="min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold text-text-primary">
                      {formatEventType(event.eventType)}
                    </h2>
                    <p className="mt-1 break-all text-xs text-text-secondary">
                      {ENTITY_LABELS[event.entityType] ?? event.entityType}:{' '}
                      <span className="font-medium text-text-primary">
                        {event.entityId}
                      </span>
                    </p>
                  </div>
                  <time
                    className="shrink-0 text-xs tabular-nums text-text-secondary"
                    dateTime={event.createdAt}
                  >
                    {formatDate(event.createdAt)}
                  </time>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
                  <span>
                    ID do evento:{' '}
                    <span className="font-medium text-text-primary">
                      {event.id}
                    </span>
                  </span>
                  {event.actorId && <span>Ator: {event.actorId}</span>}
                  <span>
                    Evento anterior:{' '}
                    <span className="font-medium text-text-primary">
                      {event.previousEventId ?? 'Raiz da cadeia'}
                    </span>
                  </span>
                  {event.relatedPolicyCode && (
                    <span>Política: {event.relatedPolicyCode}</span>
                  )}
                  {event.correlationId && (
                    <span>Correlação: {event.correlationId}</span>
                  )}
                  {event.sequenceNumber !== undefined && (
                    <span>Sequência: {event.sequenceNumber}</span>
                  )}
                </div>

                {(event.details ||
                  (event.evidenceData !== undefined &&
                    event.evidenceData !== null)) && (
                  <details className="mt-3 rounded-lg bg-surface-alt/60 px-3 py-2 text-sm">
                    <summary className="cursor-pointer font-medium text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                      Detalhes e evidências
                    </summary>
                    {event.details && (
                      <p className="mt-2 whitespace-pre-wrap break-words text-text-secondary">
                        {event.details}
                      </p>
                    )}
                    {event.evidenceData !== undefined &&
                      event.evidenceData !== null && (
                        <pre className="mt-2 overflow-x-auto rounded-md bg-background p-2 text-xs text-text-secondary">
                          {JSON.stringify(event.evidenceData, null, 2)}
                        </pre>
                      )}
                  </details>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export { AuditPage }
