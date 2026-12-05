import { AlertCircle, FileSearch, RefreshCw, SearchX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState, LoadingState, PageHeader } from '@/shared/components'
import {
  Badge,
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/components/ui'
import { demoActors } from '@/shared/mocks/demoActors'
import { AuditDetailSheet } from '../components/AuditDetailSheet'
import { AuditFilters } from '../components/AuditFilters'
import { AuditEventTable, AuditEvidenceTable } from '../components/AuditTable'
import { AuditTimeline } from '../components/AuditTimeline'
import {
  entityText,
  eventsForEntity,
  filterAuditEvents,
  filterEvidence,
  indexAuditRecords,
  orderEvents,
  readAuditFilters,
  resolveEntityKey,
  selectionForSource,
} from '../logic/auditRecords'
import { getAuditData } from '../services/auditService'

const EVENT_FILTERS = [
  'busca',
  'entidade',
  'tipo',
  'ator',
  'de',
  'ate',
  'ordem',
]
const EVIDENCE_FILTERS = ['busca', 'entidade', 'alerta']
const EMPTY_DATA = { events: [], evidence: null }
const DEMO_ACTORS = new Map(demoActors.map(({ id, name }) => [id, name]))

function getErrorMessage(error) {
  if (error?.status === 404)
    return 'A consulta de auditoria ainda não está disponível na API deste ambiente.'
  if (error?.code === 'SUPABASE_UNAVAILABLE')
    return 'A persistência de auditoria não está configurada neste ambiente.'
  return 'Não foi possível carregar a trilha de auditoria.'
}

function useAuditData(source) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getAuditData({ source, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ source, version, data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ source, version, message: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [source, version])

  const refresh = () => setVersion((previous) => previous + 1)
  const isLoading = result?.source !== source || result.version !== version
  return {
    isLoading,
    refresh,
    data: (!isLoading && result.data) || EMPTY_DATA,
    errorMessage: !isLoading && result.message,
  }
}

function AuditListing({
  isEvidence,
  filters,
  data,
  index,
  actorName,
  onChange,
  onClear,
  onOpen,
}) {
  const evidence = data.evidence ?? []
  const descriptions = data.evidenceDescriptions ?? {}
  const records = isEvidence
    ? filterEvidence(evidence, filters, index.eventsById, descriptions)
    : filterAuditEvents(data.events, filters, actorName)
  const hasRecords = (isEvidence ? evidence : data.events).length > 0
  const invalidPeriod =
    !isEvidence && filters.de && filters.ate && filters.de > filters.ate
  const entityEvents =
    !isEvidence && filters.entidade
      ? orderEvents(eventsForEntity(data.events, filters.entidade))
      : []
  const resultLabel = isEvidence
    ? records.length === 1
      ? 'evidência'
      : 'evidências'
    : records.length === 1
      ? 'evento'
      : 'eventos'
  const evidenceEvents = isEvidence
    ? [...new Set(evidence.map((item) => item.auditEventId))]
        .map((id) => index.eventsById.get(id))
        .filter(Boolean)
    : []

  return (
    <>
      <section className="min-w-0 overflow-hidden rounded-xl border bg-surface shadow-xs">
        <AuditFilters
          isEvidence={isEvidence}
          filters={filters}
          events={isEvidence ? evidenceEvents : data.events}
          evidence={evidence}
          actorName={actorName}
          onChange={onChange}
          onClear={onClear}
        />
        {invalidPeriod ? (
          <p role="alert" className="p-4 text-sm font-medium text-destructive">
            A data inicial deve ser anterior ou igual à data final.
          </p>
        ) : (
          <>
            <p
              role="status"
              className="border-b px-4 py-3 text-sm text-muted-foreground lg:px-5"
            >
              <span className="font-semibold text-foreground">
                {records.length}
              </span>{' '}
              {resultLabel}
            </p>
            {records.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={SearchX}
                  title={
                    hasRecords
                      ? 'Nenhum resultado'
                      : isEvidence
                        ? 'Nenhuma evidência registrada'
                        : 'Nenhum evento registrado'
                  }
                  description={
                    hasRecords
                      ? 'Ajuste a busca ou os filtros para encontrar outros registros.'
                      : 'Os registros aparecerão aqui quando estiverem disponíveis.'
                  }
                  mascotVariant={hasRecords ? undefined : 'neutral'}
                />
              </div>
            ) : isEvidence ? (
              <AuditEvidenceTable
                evidence={records}
                eventsById={index.eventsById}
                descriptions={descriptions}
                onOpen={onOpen}
              />
            ) : (
              <AuditEventTable
                events={records}
                evidenceByEvent={index.evidenceByEvent}
                actorName={actorName}
                onOpen={onOpen}
              />
            )}
          </>
        )}
      </section>
      {!invalidPeriod && records.length > 0 && entityEvents.length > 1 && (
        <section className="mt-5 space-y-4 rounded-xl border bg-surface p-4 shadow-xs sm:p-5">
          <h2 className="font-heading font-semibold wrap-anywhere">
            Linha do tempo · {entityText(entityEvents[0])}
          </h2>
          <AuditTimeline
            events={entityEvents}
            actorName={actorName}
            onOpen={onOpen}
          />
        </section>
      )}
    </>
  )
}

function AuditPage() {
  const [params, setParams] = useSearchParams()
  const isEvidence = params.get('aba') === 'evidencias'
  const activeTab = isEvidence ? 'evidencias' : 'trilha'
  const source = params.get('fonte') === 'api' ? 'api' : 'demo'
  const filterKeys = isEvidence ? EVIDENCE_FILTERS : EVENT_FILTERS
  const { data, isLoading, errorMessage, refresh } = useAuditData(source)
  const urlFilters = readAuditFilters(params, filterKeys)
  const filters = {
    ...urlFilters,
    entidade: resolveEntityKey(urlFilters.entidade, data.events),
  }
  const index = useMemo(
    () => indexAuditRecords(data.events, data.evidence ?? []),
    [data],
  )
  const [selection, setSelection] = useState(null)
  const openingButtonRef = useRef(null)
  const headerRef = useRef(null)
  const activeSelection = selectionForSource(selection, source)
  if (activeSelection !== selection) {
    // Discard the old selection, including when the source changes via history.
    setSelection(activeSelection)
  }

  function actorName(id) {
    if (!id) return 'Ator não informado'
    return (source === 'demo' && DEMO_ACTORS.get(id)) || id
  }

  function updateParam(key, value, replace = false) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace, preventScrollReset: true })
  }

  function clearFilters() {
    const next = new URLSearchParams(params)
    for (const key of filterKeys) next.delete(key)
    setParams(next, { preventScrollReset: true })
  }

  function openRecord(kind, id, trigger) {
    if (!activeSelection) openingButtonRef.current = trigger
    setSelection({ kind, id, source })
  }

  function restoreFocus() {
    const trigger = openingButtonRef.current
    if (trigger?.isConnected) trigger.focus()
    else headerRef.current?.focus()
    openingButtonRef.current = null
  }

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div ref={headerRef} tabIndex={-1} className="outline-none">
        <PageHeader
          title="Auditoria"
          description="Reconstrua acontecimentos e consulte os registros que sustentam cada decisão."
          actions={
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                updateParam('fonte', source === 'demo' ? 'api' : '')
              }
            >
              {source === 'demo' ? 'Consultar API' : 'Abrir demonstração'}
            </Button>
          }
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(tab) =>
          updateParam('aba', tab === 'evidencias' ? tab : '')
        }
        className="gap-4"
      >
        <TabsList
          aria-label="Consultas de auditoria"
          className="max-w-full self-start"
        >
          <TabsTrigger value="trilha">Trilha de auditoria</TabsTrigger>
          <TabsTrigger value="evidencias">Evidências</TabsTrigger>
        </TabsList>

        {['trilha', 'evidencias'].map((tab) => (
          <TabsContent key={tab} value={tab} className="space-y-4">
            {activeTab === tab && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-primary/15 bg-primary-soft/60 px-3 py-2.5 text-sm text-primary-deep sm:px-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Badge
                      variant="outline"
                      className="border-primary/20 bg-surface text-primary-deep"
                    >
                      {source === 'demo'
                        ? 'Dados demonstrativos'
                        : 'Consulta à API'}
                    </Badge>
                    <span className="text-xs">
                      Somente consulta
                      {isEvidence ? '' : ' · Horário de Brasília'}
                    </span>
                  </div>
                  {source === 'api' && !isEvidence && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={refresh}
                      disabled={isLoading}
                    >
                      <RefreshCw aria-hidden="true" />
                      Atualizar
                    </Button>
                  )}
                </div>

                {isEvidence && source === 'api' ? (
                  <EmptyState
                    icon={FileSearch}
                    title="Consulta de evidências indisponível"
                    description="A API disponibiliza apenas os dados de evidência anexados aos eventos. Consulte esses dados no detalhe da trilha."
                  />
                ) : errorMessage ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/20 bg-risk-critical-bg p-4 text-sm text-destructive"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    <p className="flex-1">{errorMessage}</p>
                    <Button type="button" variant="outline" onClick={refresh}>
                      Tentar novamente
                    </Button>
                  </div>
                ) : isLoading ? (
                  <LoadingState
                    label={
                      isEvidence
                        ? 'Carregando evidências'
                        : 'Carregando histórico de auditoria'
                    }
                  />
                ) : (
                  <AuditListing
                    isEvidence={isEvidence}
                    filters={filters}
                    data={data}
                    index={index}
                    actorName={actorName}
                    onChange={(key, value) =>
                      updateParam(key, value, key === 'busca')
                    }
                    onClear={clearFilters}
                    onOpen={openRecord}
                  />
                )}
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <AuditDetailSheet
        selection={activeSelection}
        data={data}
        index={index}
        actorName={actorName}
        onOpen={openRecord}
        onClose={() => setSelection(null)}
        returnFocus={restoreFocus}
      />
    </div>
  )
}

export { AuditPage }
