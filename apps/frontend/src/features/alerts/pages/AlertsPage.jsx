import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  ListFilter,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import { apiClient } from '@/shared/api/apiClient'
import {
  EmptyState,
  LoadingState,
  MetricCard,
  PageHeader,
  RiskBadge,
  StatusBadge,
} from '@/shared/components'
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/components/ui'
import { useIdentityStore } from '@/shared/stores/identityStore'
import { AlertDetailSheet } from '../components/AlertDetailSheet'
import { AlertReviewDialog } from '../components/AlertReviewDialog'
import { DEMO_ALERTS } from '../mocks/demoAlerts'
import { fetchAlerts, fetchNextAlert } from '../services/alertsApi'
import {
  EVIDENCE_FILTER_OPTIONS,
  SEVERITY_LABELS,
  SORT_OPTIONS,
  STATUS_LABELS,
  applyVisualAlertFilters,
  formatAlertDate,
  getDecisionLabel,
  getReviewQueueErrorMessage,
  getSeverityLabel,
  getSeverityTone,
  getStatusLabel,
  getStatusTone,
  isValidAlertListPayload,
  isValidAlertPayload,
} from '../utils/alertPresentation'

const VALID_TABS = new Set(['fila', 'todos', 'revisados'])
const VALID_SEVERITIES = new Set(['all', ...Object.keys(SEVERITY_LABELS)])
const POLICY_LABELS = new Map([
  ['R01', 'R01 — Valor pós-aprovação'],
  ['R02', 'R02 — Autoaprovação'],
  ['R03', 'R03 — Avaliação fornecedor'],
  ['R04', 'R04 — Cadeia de risco'],
])
const VALID_STATUSES = new Set(['all', ...Object.keys(STATUS_LABELS)])
const VALID_EVIDENCE_FILTERS = new Set(
  EVIDENCE_FILTER_OPTIONS.map((opt) => opt.value),
)
const VALID_SORT_OPTIONS = new Set(SORT_OPTIONS.map((opt) => opt.value))

function sanitizeParam(value, validSet, fallback) {
  return value && validSet.has(value) ? value : fallback
}

function cloneDemoAlerts() {
  return DEMO_ALERTS.map((item) => ({
    ...item,
    evidenceIds: Array.isArray(item.evidenceIds) ? [...item.evidenceIds] : [],
  }))
}

function translateApiError(error, fallbackMessage) {
  switch (error?.code) {
    case 'REQUEST_TIMEOUT':
      return 'A API não respondeu a tempo. Tente consultar os alertas novamente.'
    case 'NETWORK_ERROR':
      return 'Não foi possível conectar ao servidor da API.'
    case 'NOT_FOUND':
      return 'O recurso solicitado não foi encontrado no backend.'
    case 'CONFLICT':
      return 'Este alerta já foi revisado ou está em conflito de atualização.'
    case 'VALIDATION_ERROR':
      return 'Os dados enviados não atendem às validações da API.'
    case 'SUPABASE_UNAVAILABLE':
      return 'O serviço de persistência está temporariamente indisponível.'
    case 'PERSISTENCE_ERROR':
    case 'INTERNAL_ERROR':
      return 'Ocorreu um erro interno ao processar a solicitação.'
    case 'UNEXPECTED_RESPONSE':
      return 'A API retornou uma resposta em formato inesperado.'
    default:
      return fallbackMessage
  }
}

function AlertsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { reportAlertsQuery } = useOutletContext()
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)

  const activeTab = sanitizeParam(searchParams.get('aba'), VALID_TABS, 'fila')
  const severityFilter = sanitizeParam(
    searchParams.get('severidade'),
    VALID_SEVERITIES,
    'all',
  )
  const policyFilter = searchParams.get('politica')?.trim() || null
  const statusFilter = sanitizeParam(
    searchParams.get('status'),
    VALID_STATUSES,
    'all',
  )
  const evidenceFilter = sanitizeParam(
    searchParams.get('evidencia'),
    VALID_EVIDENCE_FILTERS,
    'all',
  )
  const searchFilter = searchParams.get('busca') || ''
  const sortOrder = sanitizeParam(
    searchParams.get('ordenacao'),
    VALID_SORT_OPTIONS,
    'fifo',
  )

  const isDemoSource = searchParams.get('fonte') === 'demo'

  const [alerts, setAlerts] = useState(() =>
    isDemoSource ? cloneDemoAlerts() : [],
  )
  const [apiHeadAlertId, setApiHeadAlertId] = useState(null)
  const [headLoading, setHeadLoading] = useState(false)
  const [headError, setHeadError] = useState('')
  const [loading, setLoading] = useState(!isDemoSource)
  const [errorMessage, setErrorMessage] = useState('')
  const [isDemoMode, setIsDemoMode] = useState(isDemoSource)

  const [detailAlertId, setDetailAlertId] = useState(null)
  const [reviewAlertTarget, setReviewAlertTarget] = useState(null)
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewFeedback, setReviewFeedback] = useState('')

  const listAbortRef = useRef(null)
  const listRequestIdRef = useRef(0)
  const nextHeadAbortRef = useRef(null)
  const nextHeadRequestIdRef = useRef(0)
  const modeVersionRef = useRef(0)
  const reviewSubmittingRef = useRef(false)
  const sheetTriggerRef = useRef(null)
  const reviewTriggerRef = useRef(null)

  // Discards every record, dialog and message tied to the previous source.
  const resetForSource = useCallback((demo) => {
    setIsDemoMode(demo)
    setAlerts(demo ? cloneDemoAlerts() : [])
    setLoading(!demo)
    setErrorMessage('')
    setApiHeadAlertId(null)
    setHeadLoading(false)
    setHeadError('')
    setDetailAlertId(null)
    setReviewAlertTarget(null)
    setReviewError('')
    setReviewFeedback('')
  }, [])

  // Apply the reset in the same render that observes the new ?fonte value, so
  // records from the previous source are never shown or reviewed under it.
  const [renderedDemoSource, setRenderedDemoSource] = useState(isDemoSource)
  if (renderedDemoSource !== isDemoSource) {
    setRenderedDemoSource(isDemoSource)
    resetForSource(isDemoSource)
  }

  const detailAlert = useMemo(
    () => alerts.find((item) => item.id === detailAlertId) ?? null,
    [alerts, detailAlertId],
  )

  const updateUrlParam = useCallback(
    (key, value, defaultValue, { replace = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (!value || value === defaultValue) {
            next.delete(key)
          } else {
            next.set(key, value)
          }
          return next
        },
        { replace },
      )
    },
    [setSearchParams],
  )

  const fetchFifoHead = useCallback(async (expectedModeVersion) => {
    nextHeadAbortRef.current?.abort()
    const controller = new AbortController()
    nextHeadAbortRef.current = controller
    nextHeadRequestIdRef.current += 1
    const currentHeadRequestId = nextHeadRequestIdRef.current

    setHeadLoading(true)
    setHeadError('')
    setApiHeadAlertId(null)

    try {
      const nextHead = await fetchNextAlert({
        signal: controller.signal,
      })

      if (
        currentHeadRequestId !== nextHeadRequestIdRef.current ||
        expectedModeVersion !== modeVersionRef.current
      ) {
        return
      }

      setApiHeadAlertId(nextHead?.id ?? null)
    } catch (nextError) {
      if (
        currentHeadRequestId !== nextHeadRequestIdRef.current ||
        expectedModeVersion !== modeVersionRef.current
      ) {
        return
      }

      if (nextError?.code === 'REQUEST_ABORTED') {
        return
      }

      setHeadError(getReviewQueueErrorMessage(nextError))
    } finally {
      if (
        currentHeadRequestId === nextHeadRequestIdRef.current &&
        expectedModeVersion === modeVersionRef.current
      ) {
        setHeadLoading(false)
      }
    }
  }, [])

  const fetchAlertsList = useCallback(
    async (requestId, modeVersion, signal, { silent = false } = {}) => {
      try {
        const listData = await fetchAlerts({ signal })

        if (
          requestId !== listRequestIdRef.current ||
          modeVersion !== modeVersionRef.current
        ) {
          return
        }

        if (!isValidAlertListPayload(listData)) {
          if (!silent) {
            setAlerts([])
            setApiHeadAlertId(null)
            setErrorMessage(
              'A API retornou registros de alerta inválidos ou incompletos.',
            )
            setLoading(false)
          }
          return
        }

        setAlerts(listData)
        setErrorMessage('')
        setIsDemoMode(false)
        if (!silent) {
          setLoading(false)
        }
      } catch (error) {
        if (
          requestId !== listRequestIdRef.current ||
          modeVersion !== modeVersionRef.current ||
          error?.code === 'REQUEST_ABORTED'
        ) {
          return
        }
        if (!silent) {
          setAlerts([])
          setApiHeadAlertId(null)
          setErrorMessage(
            translateApiError(
              error,
              'Não foi possível consultar os alertas no backend Express.',
            ),
          )
          setLoading(false)
        }
      }
    },
    [],
  )

  // Aborts and invalidates every pending list/head request of the current mode.
  const invalidatePendingRequests = useCallback(() => {
    listAbortRef.current?.abort()
    nextHeadAbortRef.current?.abort()
    listAbortRef.current = null
    nextHeadAbortRef.current = null
    listRequestIdRef.current += 1
    nextHeadRequestIdRef.current += 1
    modeVersionRef.current += 1
  }, [])

  const requestApiAlerts = useCallback(() => {
    invalidatePendingRequests()
    const controller = new AbortController()
    listAbortRef.current = controller
    fetchAlertsList(
      listRequestIdRef.current,
      modeVersionRef.current,
      controller.signal,
    )
    fetchFifoHead(modeVersionRef.current)
  }, [fetchAlertsList, fetchFifoHead, invalidatePendingRequests])

  // Refresh within the API source: keeps the current records until replaced.
  const loadFromApi = useCallback(() => {
    setLoading(true)
    setErrorMessage('')
    setHeadError('')
    setIsDemoMode(false)
    setDetailAlertId(null)
    setReviewAlertTarget(null)
    setReviewError('')
    setReviewFeedback('')
    requestApiAlerts()
  }, [requestApiAlerts])

  // Effective source changes discard everything from the previous source.
  const switchToApiSource = useCallback(() => {
    resetForSource(false)
    requestApiAlerts()
  }, [requestApiAlerts, resetForSource])

  const activateDemoMode = useCallback(() => {
    invalidatePendingRequests()
    resetForSource(true)
  }, [invalidatePendingRequests, resetForSource])

  useEffect(() => () => reportAlertsQuery(null), [reportAlertsQuery])

  useEffect(() => {
    const status = loading ? 'loading' : errorMessage ? 'error' : 'success'
    reportAlertsQuery({
      source: isDemoMode ? 'fixture' : 'api',
      status,
      data: status === 'success' ? alerts : undefined,
      errorMessage,
      refresh: loadFromApi,
    })
  }, [
    alerts,
    errorMessage,
    isDemoMode,
    loadFromApi,
    loading,
    reportAlertsQuery,
  ])

  useEffect(() => {
    let active = true
    // Strict Mode can clean up the first effect before the switch starts.
    queueMicrotask(() => {
      if (!active) return
      if (isDemoSource) activateDemoMode()
      else switchToApiSource()
    })

    return () => {
      active = false
      invalidatePendingRequests()
    }
  }, [
    activateDemoMode,
    invalidatePendingRequests,
    isDemoSource,
    switchToApiSource,
  ])

  // No modo demonstração a lista segue a ordem FIFO; no modo API, exibe apenas
  // a cabeça confirmada por GET /api/alerts/next e ainda não revisada.
  const fifoPositionMap = useMemo(() => {
    const map = new Map()
    if (isDemoMode) {
      let position = 0
      for (const alert of alerts) {
        if (alert.status !== 'Reviewed') {
          position += 1
          map.set(alert.id, position)
        }
      }
      return map
    }

    if (
      apiHeadAlertId &&
      alerts.some(
        (item) => item.id === apiHeadAlertId && item.status !== 'Reviewed',
      )
    ) {
      map.set(apiHeadAlertId, 1)
    }
    return map
  }, [alerts, isDemoMode, apiHeadAlertId])

  const summary = useMemo(() => {
    let pending = 0
    let criticalPending = 0
    let reviewed = 0

    for (const alert of alerts) {
      if (alert.status === 'Reviewed') {
        reviewed += 1
      } else {
        pending += 1
        if (alert.severity === 'critical') {
          criticalPending += 1
        }
      }
    }

    return {
      pending,
      criticalPending,
      reviewed,
      total: alerts.length,
    }
  }, [alerts])

  const visibleAlerts = useMemo(
    () =>
      applyVisualAlertFilters(alerts, {
        tab: activeTab,
        severity: severityFilter,
        policy: policyFilter,
        status: statusFilter,
        evidence: evidenceFilter,
        search: searchFilter,
        sort: sortOrder,
      }),
    [
      alerts,
      activeTab,
      severityFilter,
      policyFilter,
      statusFilter,
      evidenceFilter,
      searchFilter,
      sortOrder,
    ],
  )
  const fifoFromApi = activeTab === 'fila' && !isDemoMode
  const queueEmpty = fifoFromApi && !apiHeadAlertId && summary.pending === 0

  async function handleSubmitReview({
    alertId,
    actorId,
    decision,
    justification,
  }) {
    if (reviewSubmittingRef.current) {
      return
    }

    reviewSubmittingRef.current = true
    setReviewSubmitting(true)
    setReviewError('')

    const startingModeVersion = modeVersionRef.current

    try {
      if (isDemoMode) {
        setAlerts((prev) =>
          prev.map((item) =>
            item.id === alertId
              ? {
                  ...item,
                  status: 'Reviewed',
                  decision,
                  decisionJustification: justification,
                  reviewedBy: actorId,
                  reviewedAt: new Date().toISOString(),
                }
              : item,
          ),
        )
        setReviewAlertTarget(null)
        setReviewFeedback(
          `Revisão do alerta ${alertId} registrada em modo demonstração.`,
        )
        return
      }

      const result = await apiClient.post(
        `/alerts/${encodeURIComponent(alertId)}/reviews`,
        { actorId, decision, justification },
      )

      if (modeVersionRef.current !== startingModeVersion) {
        return
      }

      const updatedAlert =
        result && typeof result === 'object' && 'alert' in result
          ? result.alert
          : result

      if (!isValidAlertPayload(updatedAlert) || updatedAlert.id !== alertId) {
        throw new Error(
          'A API retornou uma resposta incompatível ao registrar a revisão.',
        )
      }

      // Invalida leituras de listagem anteriores ao POST para evitar sobrescrita obsoleta
      listAbortRef.current?.abort()
      const refreshListController = new AbortController()
      listAbortRef.current = refreshListController
      listRequestIdRef.current += 1
      const refreshListId = listRequestIdRef.current

      setAlerts((prev) =>
        prev.map((item) => (item.id === alertId ? updatedAlert : item)),
      )
      setApiHeadAlertId((prev) => (prev === alertId ? null : prev))
      setReviewAlertTarget(null)

      const auditEventId = result?.auditEvent?.id
      setReviewFeedback(
        auditEventId
          ? `Revisão do alerta ${alertId} registrada com evento de auditoria ${auditEventId}.`
          : `Revisão do alerta ${alertId} registrada com sucesso.`,
      )

      // Reconsulta listagem e cabeça FIFO de forma independente sem bloquear ações
      fetchAlertsList(
        refreshListId,
        startingModeVersion,
        refreshListController.signal,
        { silent: true },
      )
      fetchFifoHead(startingModeVersion)
    } catch (error) {
      if (modeVersionRef.current !== startingModeVersion) {
        return
      }
      setReviewError(
        translateApiError(
          error,
          error?.message || 'Não foi possível registrar a revisão do alerta.',
        ),
      )
    } finally {
      reviewSubmittingRef.current = false
      setReviewSubmitting(false)
    }
  }

  function clearFilters() {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('severidade')
        next.delete('politica')
        next.delete('status')
        next.delete('evidencia')
        next.delete('busca')
        next.delete('ordenacao')
        return next
      },
      { replace: false },
    )
  }

  function handleRefreshFromApi() {
    if (isDemoSource) {
      updateUrlParam('fonte', '', '')
      return
    }
    if (isDemoMode) {
      switchToApiSource()
      return
    }
    loadFromApi()
  }

  const hasActiveFilters =
    severityFilter !== 'all' ||
    policyFilter !== null ||
    statusFilter !== 'all' ||
    evidenceFilter !== 'all' ||
    searchFilter.trim() !== '' ||
    sortOrder !== 'fifo'

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Central de Alertas e Revisão"
        description="Acompanhe a fila FIFO de ocorrências geradas pelas políticas R01–R04, filtre visualmente por severidade e registre revisões justificadas."
        actions={
          <>
            {isDemoMode && (
              <Badge variant="outline">
                Modo demonstração (dados em memória)
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshFromApi}
            >
              <RefreshCw aria-hidden="true" />
              Atualizar da API
            </Button>
            {!isDemoMode && (
              <Button
                type="button"
                variant="secondary"
                onClick={activateDemoMode}
              >
                Modo demonstração
              </Button>
            )}
          </>
        }
      />

      {reviewFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-soft px-4 py-2.5 text-sm text-text-primary"
        >
          <span>{reviewFeedback}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setReviewFeedback('')}
          >
            Dispensar
          </Button>
        </div>
      )}

      <section
        aria-label="Resumo dos alertas"
        className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label="Na fila FIFO"
          value={summary.pending}
          icon={ShieldAlert}
        />
        <MetricCard
          label="Críticos pendentes"
          value={summary.criticalPending}
          icon={AlertTriangle}
          tone="danger"
        />
        <MetricCard
          label="Revisados"
          value={summary.reviewed}
          icon={CheckCircle2}
          tone="success"
        />
        <MetricCard
          label="Total de alertas"
          value={summary.total}
          icon={ListFilter}
        />
      </section>

      <Card>
        <CardContent className="space-y-5 px-4 pt-0 sm:px-6">
          <Tabs
            value={activeTab}
            onValueChange={(value) => updateUrlParam('aba', value, 'fila')}
            className="space-y-5"
          >
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <TabsList className="h-auto max-w-full flex-wrap justify-start">
                <TabsTrigger value="fila">
                  Fila de revisão ({summary.pending})
                </TabsTrigger>
                <TabsTrigger value="todos">
                  Todos os alertas ({summary.total})
                </TabsTrigger>
                <TabsTrigger value="revisados">
                  Revisados ({summary.reviewed})
                </TabsTrigger>
              </TabsList>

              <p className="text-xs text-text-secondary">
                Filtros e ordenação na tela são visuais e não alteram a
                sequência FIFO.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 [&_[data-slot=select-trigger]]:text-left">
              <Input
                aria-label="Buscar alertas"
                placeholder="ID, título ou assunto..."
                value={searchFilter}
                onChange={(event) =>
                  updateUrlParam('busca', event.target.value, '', {
                    replace: true,
                  })
                }
                className="sm:col-span-2 xl:col-span-1"
              />

              <Select
                value={severityFilter}
                onValueChange={(value) =>
                  updateUrlParam('severidade', value, 'all')
                }
              >
                <SelectTrigger aria-label="Filtrar por severidade">
                  <SelectValue placeholder="Severidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as severidades</SelectItem>
                  {Object.entries(SEVERITY_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={policyFilter === null ? 'all' : `policy:${policyFilter}`}
                onValueChange={(value) =>
                  updateUrlParam(
                    'politica',
                    value === 'all' ? null : value.slice('policy:'.length),
                  )
                }
              >
                <SelectTrigger aria-label="Filtrar por política">
                  <SelectValue placeholder="Política" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as políticas</SelectItem>
                  {[...POLICY_LABELS].map(([code, label]) => (
                    <SelectItem key={code} value={`policy:${code}`}>
                      {label}
                    </SelectItem>
                  ))}
                  {policyFilter && !POLICY_LABELS.has(policyFilter) && (
                    <SelectItem value={`policy:${policyFilter}`}>
                      {policyFilter}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  updateUrlParam('status', value, 'all')
                }
              >
                <SelectTrigger aria-label="Filtrar por status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={evidenceFilter}
                onValueChange={(value) =>
                  updateUrlParam('evidencia', value, 'all')
                }
              >
                <SelectTrigger aria-label="Filtrar por evidência">
                  <SelectValue placeholder="Evidência" />
                </SelectTrigger>
                <SelectContent>
                  {EVIDENCE_FILTER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full sm:w-64">
                <Select
                  value={sortOrder}
                  onValueChange={(value) =>
                    updateUrlParam('ordenacao', value, 'fifo')
                  }
                >
                  <SelectTrigger aria-label="Ordenação visual">
                    <SelectValue placeholder="Ordenação" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                >
                  Limpar filtros
                </Button>
              )}
            </div>

            {['fila', 'todos', 'revisados']
              .filter((tab) => tab !== activeTab)
              .map((inactiveTab) => (
                <TabsContent
                  key={inactiveTab}
                  value={inactiveTab}
                  forceMount
                  className="hidden"
                />
              ))}

            <TabsContent value={activeTab} className="mt-0 space-y-4">
              {!isDemoMode && !loading && !errorMessage && headLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-lg border bg-surface-subtle px-3 py-2 text-xs text-text-secondary"
                >
                  Consultando cabeça da fila FIFO...
                </div>
              )}

              {!isDemoMode && !loading && !errorMessage && headError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  <span>{headError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fetchFifoHead(modeVersionRef.current)}
                  >
                    Tentar cabeça novamente
                  </Button>
                </div>
              )}

              {loading && <LoadingState label="Carregando alertas" rows={3} />}

              {!loading && errorMessage && (
                <EmptyState
                  icon={AlertTriangle}
                  title="Não foi possível carregar os alertas da API"
                  description={`${errorMessage} Você pode tentar novamente ou carregar os dados demonstrativos em memória para visualizar o fluxo.`}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={loadFromApi}
                      >
                        Tentar novamente
                      </Button>
                      <Button type="button" onClick={activateDemoMode}>
                        Carregar dados de demonstração
                      </Button>
                    </div>
                  }
                />
              )}

              {!loading &&
                !errorMessage &&
                visibleAlerts.length === 0 &&
                (!fifoFromApi || (!headLoading && !headError)) && (
                  <EmptyState
                    title={
                      queueEmpty
                        ? 'Nenhuma ocorrência na fila'
                        : 'Nenhum alerta encontrado para esta consulta'
                    }
                    description={
                      queueEmpty
                        ? 'Novos alertas pendentes aparecerão aqui.'
                        : hasActiveFilters
                          ? 'Nenhum item corresponde aos filtros selecionados nesta aba.'
                          : 'Não há alertas disponíveis nesta aba no momento.'
                    }
                    action={
                      !queueEmpty &&
                      hasActiveFilters && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={clearFilters}
                        >
                          Limpar filtros
                        </Button>
                      )
                    }
                  />
                )}

              {!loading && !errorMessage && visibleAlerts.length > 0 && (
                <ul className="space-y-3">
                  {visibleAlerts.map((alert) => {
                    const fifoPos = fifoPositionMap.get(alert.id) ?? null
                    const isHead = fifoPos === 1
                    const isReviewed = alert.status === 'Reviewed'
                    const evidenceCount = new Set(alert.evidenceIds ?? []).size

                    return (
                      <li
                        key={alert.id}
                        className="flex flex-col justify-between gap-4 rounded-xl border bg-surface p-4 transition-colors hover:bg-surface-subtle/60 md:flex-row md:items-center"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {fifoPos !== null && (
                              <Badge
                                variant={isHead ? 'default' : 'outline'}
                                className="font-mono text-xs"
                              >
                                {isHead
                                  ? 'FIFO #1 (Próximo)'
                                  : `FIFO #${fifoPos}`}
                              </Badge>
                            )}
                            <Badge
                              variant="outline"
                              className="font-mono text-xs"
                            >
                              {alert.id}
                            </Badge>
                            <Badge variant="secondary">
                              {alert.policyCode}
                            </Badge>
                            <RiskBadge
                              label={getSeverityLabel(alert.severity)}
                              tone={getSeverityTone(alert.severity)}
                            />
                            <StatusBadge
                              label={getStatusLabel(alert.status)}
                              tone={getStatusTone(alert.status)}
                            />
                          </div>

                          <h2 className="font-heading text-base font-semibold text-text-primary">
                            {alert.title}
                          </h2>

                          <p className="text-xs text-text-secondary">
                            Assunto:{' '}
                            <span className="font-medium text-text-primary">
                              {alert.subjectName
                                ? `${alert.subjectName} (${alert.subjectId})`
                                : alert.subjectId}
                            </span>{' '}
                            · Evidências: {evidenceCount} ·{' '}
                            {formatAlertDate(alert.createdAt)}
                          </p>

                          {isReviewed &&
                            (alert.decision || alert.decisionJustification) && (
                              <p className="text-xs text-text-secondary">
                                Decisão:{' '}
                                <strong className="text-text-primary">
                                  {getDecisionLabel(alert.decision)}
                                </strong>
                                {alert.decisionJustification
                                  ? ` — ${alert.decisionJustification}`
                                  : ''}
                              </p>
                            )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(event) => {
                              sheetTriggerRef.current = event.currentTarget
                              setDetailAlertId(alert.id)
                            }}
                          >
                            <Eye aria-hidden="true" className="mr-1.5 size-4" />
                            Detalhes
                          </Button>
                          {!isReviewed && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={reviewSubmitting}
                              onClick={(event) => {
                                reviewTriggerRef.current = event.currentTarget
                                setReviewError('')
                                setReviewAlertTarget(alert)
                              }}
                            >
                              Revisar
                            </Button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <AlertDetailSheet
        alert={detailAlert}
        isDemoMode={isDemoMode}
        fifoPosition={
          detailAlert ? (fifoPositionMap.get(detailAlert.id) ?? null) : null
        }
        open={Boolean(detailAlert)}
        restoreFocusRef={sheetTriggerRef}
        onOpenChange={(open) => {
          if (!open) setDetailAlertId(null)
        }}
        onStartReview={(target) => {
          setReviewError('')
          setReviewAlertTarget(target)
        }}
      />

      <AlertReviewDialog
        key={reviewAlertTarget?.id ?? 'closed'}
        alert={reviewAlertTarget}
        actorId={selectedActorId}
        open={Boolean(reviewAlertTarget)}
        submitting={reviewSubmitting}
        errorMessage={reviewError}
        restoreFocusRef={reviewTriggerRef}
        onOpenChange={(open) => {
          if (!open) {
            setReviewError('')
            setReviewAlertTarget(null)
          }
        }}
        onSubmitReview={handleSubmitReview}
      />
    </div>
  )
}

export { AlertsPage }
