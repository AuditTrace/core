import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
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
  PageHeader,
  RiskBadge,
  StatusBadge,
} from '@/shared/components'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import {
  DECISION_LABELS,
  EVIDENCE_FILTER_OPTIONS,
  SEVERITY_LABELS,
  SORT_OPTIONS,
  STATUS_LABELS,
  applyVisualAlertFilters,
  formatAlertDate,
  isValidAlertListPayload,
  isValidAlertPayload,
} from '../utils/alertPresentation'

const VALID_TABS = new Set(['fila', 'todos', 'revisados'])

function AlertsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)

  const rawTab = searchParams.get('aba')
  const activeTab = VALID_TABS.has(rawTab) ? rawTab : 'fila'
  const severityFilter = searchParams.get('severidade') || 'all'
  const policyFilter = searchParams.get('politica') || 'all'
  const statusFilter = searchParams.get('status') || 'all'
  const evidenceFilter = searchParams.get('evidencia') || 'all'
  const searchFilter = searchParams.get('busca') || ''
  const sortOrder = searchParams.get('ordenacao') || 'fifo'

  const [alerts, setAlerts] = useState([])
  const [apiHeadAlertId, setApiHeadAlertId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [isDemoMode, setIsDemoMode] = useState(false)

  const [detailAlert, setDetailAlert] = useState(null)
  const [reviewAlertTarget, setReviewAlertTarget] = useState(null)
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')

  const requestAbortRef = useRef(null)
  const requestIdRef = useRef(0)
  const sheetTriggerRef = useRef(null)

  const updateUrlParam = useCallback(
    (key, value, defaultValue) => {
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
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const fetchAlertsData = useCallback(async (requestId, signal) => {
    const [listResult, nextResult] = await Promise.allSettled([
      apiClient.get('/alerts', { signal }),
      apiClient.get('/alerts/next', { signal }),
    ])

    if (requestId !== requestIdRef.current) {
      return
    }

    if (listResult.status === 'rejected') {
      const error = listResult.reason
      if (error?.code === 'REQUEST_ABORTED') {
        return
      }
      setAlerts([])
      setApiHeadAlertId(null)
      setErrorMessage(
        error?.message ||
          'Não foi possível consultar os alertas no backend Express.',
      )
      setLoading(false)
      return
    }

    const listData = listResult.value
    if (!isValidAlertListPayload(listData)) {
      setAlerts([])
      setApiHeadAlertId(null)
      setErrorMessage(
        'A API retornou registros de alerta inválidos ou incompletos.',
      )
      setLoading(false)
      return
    }

    let resolvedHeadId = null
    if (
      nextResult.status === 'fulfilled' &&
      isValidAlertPayload(nextResult.value)
    ) {
      resolvedHeadId = nextResult.value.id
    }

    setAlerts(listData)
    setApiHeadAlertId(resolvedHeadId)
    setErrorMessage('')
    setIsDemoMode(false)
    setLoading(false)
  }, [])

  const loadFromApi = useCallback(() => {
    requestAbortRef.current?.abort()
    const controller = new AbortController()
    requestAbortRef.current = controller
    requestIdRef.current += 1
    const currentId = requestIdRef.current

    setLoading(true)
    setErrorMessage('')
    setIsDemoMode(false)
    fetchAlertsData(currentId, controller.signal)
  }, [fetchAlertsData])

  useEffect(() => {
    const controller = new AbortController()
    requestAbortRef.current = controller
    requestIdRef.current += 1
    const currentId = requestIdRef.current

    fetchAlertsData(currentId, controller.signal)

    return () => {
      controller.abort()
    }
  }, [fetchAlertsData])

  function activateDemoMode() {
    requestAbortRef.current?.abort()
    requestAbortRef.current = null
    requestIdRef.current += 1

    setIsDemoMode(true)
    setErrorMessage('')
    setLoading(false)
    setApiHeadAlertId(null)
    setAlerts(DEMO_ALERTS.map((item) => ({ ...item })))
  }

  // No modo demonstração a lista segue a ordem FIFO; no modo API, exibe apenas
  // a cabeça confirmada por GET /api/alerts/next para não inferir posição incorreta.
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

    if (apiHeadAlertId) {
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

  async function handleSubmitReview({
    alertId,
    actorId,
    decision,
    justification,
  }) {
    setReviewSubmitting(true)
    setReviewError('')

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
        return
      }

      const result = await apiClient.post(
        `/alerts/${encodeURIComponent(alertId)}/reviews`,
        { actorId, decision, justification },
      )

      const updatedAlert =
        result && typeof result === 'object' && 'alert' in result
          ? result.alert
          : result

      if (!isValidAlertPayload(updatedAlert) || updatedAlert.id !== alertId) {
        throw new Error(
          'A API retornou uma resposta incompatível ao registrar a revisão.',
        )
      }

      setAlerts((prev) =>
        prev.map((item) => (item.id === alertId ? updatedAlert : item)),
      )
      setReviewAlertTarget(null)

      requestAbortRef.current?.abort()
      const nextController = new AbortController()
      requestAbortRef.current = nextController
      requestIdRef.current += 1
      const currentNextRequestId = requestIdRef.current

      try {
        const nextHead = await apiClient.get('/alerts/next', {
          signal: nextController.signal,
        })
        if (currentNextRequestId !== requestIdRef.current) {
          return
        }
        setApiHeadAlertId(isValidAlertPayload(nextHead) ? nextHead.id : null)
      } catch (nextError) {
        if (
          currentNextRequestId !== requestIdRef.current ||
          nextError?.code === 'REQUEST_ABORTED'
        ) {
          return
        }
        setApiHeadAlertId(null)
      }
    } catch (error) {
      setReviewError(
        error?.message || 'Não foi possível registrar a revisão do alerta.',
      )
    } finally {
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
      { replace: true },
    )
  }

  const hasActiveFilters =
    severityFilter !== 'all' ||
    policyFilter !== 'all' ||
    statusFilter !== 'all' ||
    evidenceFilter !== 'all' ||
    searchFilter.trim() !== '' ||
    sortOrder !== 'fifo'

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governança e Riscos"
        title="Central de Alertas e Revisão"
        description="Acompanhe a fila FIFO de ocorrências geradas pelas políticas R01–R04, filtre visualmente por severidade e registre revisões justificadas."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDemoMode && (
              <Badge variant="outline">
                Modo demonstração (dados em memória)
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadFromApi}
            >
              <RefreshCw aria-hidden="true" className="mr-1.5 size-4" />
              Atualizar da API
            </Button>
            {!isDemoMode && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={activateDemoMode}
              >
                Modo demonstração
              </Button>
            )}
          </div>
        }
      />

      <section
        aria-label="Resumo dos alertas"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-text-secondary">
              Na fila FIFO
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="font-heading text-2xl font-bold text-text-primary">
              {summary.pending}
            </span>
            <ShieldAlert
              aria-hidden="true"
              className="size-4 text-text-secondary"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-text-secondary">
              Críticos pendentes
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="font-heading text-2xl font-bold text-text-primary">
              {summary.criticalPending}
            </span>
            <AlertTriangle
              aria-hidden="true"
              className="size-4 text-destructive"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-text-secondary">
              Revisados
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="font-heading text-2xl font-bold text-text-primary">
              {summary.reviewed}
            </span>
            <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-text-secondary">
              Total de alertas
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <span className="font-heading text-2xl font-bold text-text-primary">
              {summary.total}
            </span>
            <ListFilter
              aria-hidden="true"
              className="size-4 text-text-secondary"
            />
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardContent className="space-y-5 pt-6">
          <Tabs
            value={activeTab}
            onValueChange={(value) => updateUrlParam('aba', value, 'fila')}
            className="space-y-5"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <TabsList>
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

            <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
              <Input
                aria-label="Buscar alertas"
                placeholder="Buscar por ID, título ou assunto..."
                value={searchFilter}
                onChange={(event) =>
                  updateUrlParam('busca', event.target.value, '')
                }
                className="md:col-span-3 lg:col-span-2"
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
                value={policyFilter}
                onValueChange={(value) =>
                  updateUrlParam('politica', value, 'all')
                }
              >
                <SelectTrigger aria-label="Filtrar por política">
                  <SelectValue placeholder="Política" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as políticas</SelectItem>
                  <SelectItem value="R01">R01 — Valor pós-aprovação</SelectItem>
                  <SelectItem value="R02">R02 — Autoaprovação</SelectItem>
                  <SelectItem value="R03">
                    R03 — Avaliação fornecedor
                  </SelectItem>
                  <SelectItem value="R04">R04 — Cadeia de risco</SelectItem>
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

              {!loading && !errorMessage && visibleAlerts.length === 0 && (
                <EmptyState
                  title="Nenhum alerta encontrado para esta consulta"
                  description={
                    hasActiveFilters
                      ? 'Nenhum item corresponde aos filtros selecionados nesta aba.'
                      : 'Não há alertas disponíveis nesta aba no momento.'
                  }
                  action={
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
                              label={
                                SEVERITY_LABELS[alert.severity] ??
                                alert.severity
                              }
                              tone={alert.severity}
                            />
                            <StatusBadge
                              label={
                                STATUS_LABELS[alert.status] ?? alert.status
                              }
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
                            · Evidências: {alert.evidenceIds?.length ?? 0} ·{' '}
                            {formatAlertDate(alert.createdAt)}
                          </p>

                          {isReviewed && alert.decisionJustification && (
                            <p className="text-xs text-text-secondary">
                              Decisão:{' '}
                              <strong className="text-text-primary">
                                {DECISION_LABELS[alert.decision] ??
                                  alert.decision}
                              </strong>{' '}
                              — {alert.decisionJustification}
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
                              setDetailAlert(alert)
                            }}
                          >
                            <Eye aria-hidden="true" className="mr-1.5 size-4" />
                            Detalhes
                          </Button>
                          {!isReviewed && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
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
        fifoPosition={
          detailAlert ? (fifoPositionMap.get(detailAlert.id) ?? null) : null
        }
        open={Boolean(detailAlert)}
        restoreFocusRef={sheetTriggerRef}
        onOpenChange={(open) => {
          if (!open) setDetailAlert(null)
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
