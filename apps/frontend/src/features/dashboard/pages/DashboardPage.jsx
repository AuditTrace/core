import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCheck,
  ClipboardCheck,
  FileSearch,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { AuditTimeline } from '@/features/dashboard/components/AuditTimeline'
import { MetricCard } from '@/features/dashboard/components/MetricCard'
import { SeverityDonut } from '@/features/dashboard/components/SeverityDonut'
import { summarizeDashboard } from '@/features/dashboard/logic/dashboardSummary'
import { getDashboardSummary } from '@/features/dashboard/services/dashboardService'
import { demoActors } from '@/shared/mocks/demoActors'
import { useIdentityStore } from '@/shared/stores/identityStore'
import './dashboard.css'
import { EmptyState } from '@/shared/components/EmptyState'
import { PageHeader } from '@/shared/components/PageHeader'
import { RiskBadge } from '@/shared/components/RiskBadge'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/components/ui/tabs'

const tabValues = new Set(['panorama', 'riscos'])
const alertIconStyles = {
  Baixo: 'bg-risk-low-bg text-risk-low',
  Moderado: 'bg-risk-moderate-bg text-risk-moderate',
  Alto: 'bg-risk-high-bg text-risk-high',
  Crítico: 'bg-risk-critical-bg text-risk-critical',
}

function getShortcuts(role) {
  if (role === 'Solicitante') {
    return {
      title: 'Acompanhe suas solicitações',
      description:
        'Consulte compras e acompanhe o andamento das solicitações na área de compras.',
      actions: [{ label: 'Acompanhar solicitações', to: '/compras' }],
    }
  }

  if (role === 'Aprovador') {
    return {
      title: 'Acompanhe as aprovações',
      description:
        'Acesse compras para consultar os pedidos que aguardam aprovação.',
      actions: [{ label: 'Ver aprovações pendentes', to: '/compras' }],
    }
  }

  return {
    title: 'Acompanhe riscos e evidências',
    description:
      'Consulte alertas recentes e eventos registrados na trilha de auditoria.',
    actions: [
      { label: 'Consultar alertas', to: '/alertas' },
      { label: 'Abrir auditoria', to: '/auditoria' },
    ],
  }
}

function markTabPointerFocus(event) {
  event.currentTarget.dataset.pointerFocus = 'true'
}

function clearTabPointerFocus(event) {
  delete event.currentTarget.dataset.pointerFocus
}

function DashboardError({ onRetry }) {
  return (
    <div role="alert">
      <EmptyState
        icon={FileSearch}
        title="Não foi possível carregar o panorama"
        description="Tente carregar os dados do Dashboard novamente."
        action={
          <Button type="button" variant="outline" onClick={onRetry}>
            Tentar novamente
          </Button>
        }
      />
    </div>
  )
}

function AlertRow({ alert }) {
  const iconStyle =
    alertIconStyles[alert.severity] ?? 'bg-primary-soft text-primary'

  return (
    <article className="flex min-w-0 items-center gap-3 px-2 py-2.5">
      <span
        aria-hidden="true"
        className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconStyle}`}
      >
        <Bell className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-text-primary">
          {alert.title}
        </span>
        <span className="mt-1 block truncate text-xs text-text-secondary">
          {alert.id} · {alert.ruleCode} {alert.ruleName} · {alert.entityId} ·{' '}
          {alert.time}
        </span>
      </span>
      <RiskBadge
        label={alert.severity}
        tone={alert.severity}
        className="shrink-0"
      />
    </article>
  )
}

function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = tabValues.has(searchParams.get('aba'))
    ? searchParams.get('aba')
    : 'panorama'
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)
  const actor =
    demoActors.find(({ id }) => id === selectedActorId) ?? demoActors[0]
  const shortcuts = getShortcuts(actor.role)
  const [dashboardRequest, setDashboardRequest] = useState({
    status: 'loading',
  })
  const { status, data: dashboardData } = dashboardRequest
  const summary = useMemo(
    () => (dashboardData ? summarizeDashboard(dashboardData) : null),
    [dashboardData],
  )

  useEffect(() => {
    if (status !== 'loading') return

    let isCurrent = true

    async function loadDashboard() {
      try {
        const data = await getDashboardSummary()
        if (isCurrent) setDashboardRequest({ status: 'success', data })
      } catch {
        if (isCurrent) setDashboardRequest({ status: 'error' })
      }
    }

    // Let Strict Mode clean up the first effect before starting the request.
    queueMicrotask(() => {
      if (isCurrent) loadDashboard()
    })

    return () => {
      isCurrent = false
    }
  }, [status])

  function handleRetry() {
    setDashboardRequest((request) =>
      request.status === 'error' ? { status: 'loading' } : request,
    )
  }

  function handleTabChange(value) {
    const nextSearchParams = new URLSearchParams(searchParams)
    if (value === 'panorama') {
      nextSearchParams.delete('aba')
    } else {
      nextSearchParams.set('aba', value)
    }
    setSearchParams(nextSearchParams)
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Visão geral"
        description="Acompanhe compras, alertas e riscos da operação em um só lugar."
        eyebrow="AUDITTRACE · PROCUREMENT RISK & COMPLIANCE"
      />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList
          aria-label="Seções do dashboard"
          className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0 text-text-secondary sm:w-fit"
        >
          <TabsTrigger
            value="panorama"
            onPointerDown={markTabPointerFocus}
            onKeyDown={clearTabPointerFocus}
            onBlur={clearTabPointerFocus}
            className="h-10 rounded-none border-b-2 border-transparent px-4 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan/70 data-[pointer-focus=true]:focus-visible:ring-0 data-[pointer-focus=true]:focus-visible:ring-offset-0 data-[pointer-focus=true]:focus-visible:outline-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
          >
            Panorama
          </TabsTrigger>
          <TabsTrigger
            value="riscos"
            onPointerDown={markTabPointerFocus}
            onKeyDown={clearTabPointerFocus}
            onBlur={clearTabPointerFocus}
            className="h-10 rounded-none border-b-2 border-transparent px-4 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan/70 data-[pointer-focus=true]:focus-visible:ring-0 data-[pointer-focus=true]:focus-visible:ring-offset-0 data-[pointer-focus=true]:focus-visible:outline-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
          >
            Riscos e controles
          </TabsTrigger>
        </TabsList>

        <div className="pt-5">
          {status === 'error' ? (
            <DashboardError onRetry={handleRetry} />
          ) : !summary ? (
            <div
              role="status"
              aria-label="Carregando dashboard"
              className="space-y-5"
            >
              <div className="h-28 animate-pulse rounded-xl bg-surface-alt motion-reduce:animate-none" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {['um', 'dois', 'três', 'quatro'].map((item) => (
                  <div
                    key={item}
                    className="h-36 animate-pulse rounded-xl bg-surface motion-reduce:animate-none"
                  />
                ))}
              </div>
              <span className="sr-only">Carregando dados demonstrativos.</span>
            </div>
          ) : (
            <>
              <TabsContent
                value="panorama"
                className="dashboard-tab-content mt-0 space-y-6 focus-visible:ring-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-cyan/50"
              >
                <section
                  aria-labelledby="governance-banner-title"
                  className="relative isolate overflow-hidden rounded-xl border border-[#d7e8d8] bg-[linear-gradient(112deg,#e5f6c8,#d9f3e4_48%,#bfe9f0)] px-5 py-5 sm:px-7 sm:py-6"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-16 right-10 size-52 rounded-full border-[22px] border-white/35"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 top-12 size-48 rounded-full border-[18px] border-cyan/20"
                  />
                  <div className="relative max-w-xl">
                    <p className="mb-1 text-[10px] font-bold tracking-[0.16em] text-primary uppercase">
                      Gestão de riscos e conformidade
                    </p>
                    <h2
                      id="governance-banner-title"
                      className="font-heading text-xl font-bold tracking-tight text-primary-deep sm:text-2xl"
                    >
                      Governança em cada compra.
                    </h2>
                    <p className="mt-1.5 max-w-lg text-sm text-text-primary/80">
                      Transparência e rastreabilidade em toda a cadeia de
                      fornecimento.
                    </p>
                  </div>
                </section>

                <section
                  aria-label="Indicadores principais"
                  className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                >
                  <MetricCard
                    label="Compras"
                    value={summary.purchaseCount}
                    hint="Na base demonstrativa"
                    icon={ShoppingCart}
                    to="/compras"
                  />
                  <MetricCard
                    label="Aprovações pendentes"
                    value={summary.pendingApprovals}
                    hint="Pedidos aguardando aprovação"
                    icon={ClipboardCheck}
                    to="/compras"
                  />
                  <MetricCard
                    label="Alertas abertos"
                    value={summary.openAlerts.length}
                    hint="Ocorrências em aberto"
                    icon={Bell}
                    to="/alertas"
                  />
                  <MetricCard
                    label="Fornecedores críticos"
                    value={summary.criticalSupplierCount}
                    hint="Criticidade demonstrativa"
                    icon={Building2}
                    to="/fornecedores"
                  />
                </section>

                <Card className="gap-4 border-primary/10 bg-primary-soft/40 px-5 py-5 shadow-none lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-6">
                  <CardHeader className="min-w-0 gap-1 px-0 py-0 lg:flex-1 lg:py-1">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <span className="grid size-9 place-items-center rounded-lg bg-surface text-primary shadow-sm">
                        <ShieldCheck aria-hidden="true" className="size-5" />
                      </span>
                      {shortcuts.title}
                    </CardTitle>
                    <CardDescription className="max-w-2xl sm:pl-11">
                      {shortcuts.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex w-full min-w-0 flex-wrap gap-2 px-0 py-0 lg:w-auto lg:shrink-0 lg:justify-end">
                    {shortcuts.actions.map((action, index) => (
                      <Button
                        key={action.label}
                        asChild
                        variant={index === 0 ? 'default' : 'outline'}
                        size="sm"
                      >
                        <Link to={action.to}>
                          {action.label}
                          <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    ))}
                  </CardContent>
                </Card>

                <div className="grid min-w-0 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
                  <Card className="min-w-0 gap-2">
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 sm:flex-1">
                        <CardTitle className="text-base">
                          Atenção necessária
                        </CardTitle>
                        <CardDescription className="mt-1">
                          Alertas abertos mais recentes
                        </CardDescription>
                      </div>
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="shrink-0 self-start"
                      >
                        <Link to="/alertas">
                          Ver alertas <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      {summary.recentAlerts.length ? (
                        <div className="divide-y">
                          {summary.recentAlerts.map((alert) => (
                            <AlertRow key={alert.id} alert={alert} />
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          title="Nenhum alerta aberto"
                          description="Não há ocorrências abertas nesta base demonstrativa."
                          className="min-h-40 border-0 bg-transparent"
                        />
                      )}
                    </CardContent>
                  </Card>

                  <Card className="min-w-0 gap-2">
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 sm:flex-1">
                        <CardTitle className="text-base">
                          Timeline de auditoria
                        </CardTitle>
                        <CardDescription className="mt-1">
                          Resumo da trilha de auditoria demonstrativa
                        </CardDescription>
                      </div>
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="shrink-0 self-start"
                      >
                        <Link to="/auditoria">
                          Ver trilha <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <AuditTimeline events={summary.recentAuditEvents} />
                    </CardContent>
                  </Card>
                </div>

                <p className="text-right text-xs text-text-secondary">
                  Dados demonstrativos · sem integração com a API
                </p>
              </TabsContent>

              <TabsContent
                value="riscos"
                className="dashboard-tab-content mt-0 space-y-6 focus-visible:ring-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-cyan/50"
              >
                <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                  <Card className="min-w-0">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Distribuição de riscos
                      </CardTitle>
                      <CardDescription>
                        Alertas abertos agrupados por severidade
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <SeverityDonut
                        data={summary.severityCounts}
                        total={summary.openAlerts.length}
                      />
                    </CardContent>
                  </Card>

                  <Card className="min-w-0">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Monitoramento de controles
                      </CardTitle>
                      <CardDescription>
                        Ocorrências abertas associadas às regras
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      {summary.ruleCounts.map((rule) => (
                        <div
                          key={rule.code}
                          className="flex min-h-14 items-center gap-3 rounded-lg border-b px-2 py-2.5 last:border-0"
                        >
                          <span className="rounded-md bg-primary-soft px-2 py-1 text-xs font-bold text-primary">
                            {rule.code}
                          </span>
                          <span className="min-w-0 flex-1 text-sm font-medium text-text-primary">
                            {rule.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 text-xs text-text-secondary">
                            <span className="font-semibold tabular-nums text-text-primary">
                              {rule.count}
                            </span>
                            {rule.count === 1 ? 'ocorrência' : 'ocorrências'}
                          </span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 sm:flex-1">
                      <CardTitle className="text-base">
                        Fornecedores com riscos identificados
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Fornecedores associados a alertas abertos
                      </CardDescription>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="shrink-0 self-start"
                    >
                      <Link to="/fornecedores">
                        Ver fornecedores <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {summary.suppliersAtRisk.length ? (
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {summary.suppliersAtRisk.map((supplier) => (
                          <article
                            key={supplier.id}
                            className="flex min-w-0 items-center gap-3 rounded-lg border p-4"
                          >
                            <span
                              aria-hidden="true"
                              className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"
                            >
                              <Building2 className="size-5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-text-primary">
                                {supplier.name}
                              </span>
                              <span className="mt-1 block text-xs text-text-secondary">
                                {supplier.id} · {supplier.alertCount}{' '}
                                {supplier.alertCount === 1
                                  ? 'alerta aberto'
                                  : 'alertas abertos'}
                              </span>
                            </span>
                            <RiskBadge
                              label={supplier.highestSeverity}
                              tone={supplier.highestSeverity}
                            />
                          </article>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Nenhum risco associado a fornecedor"
                        description="Não há alertas abertos vinculados a fornecedores nesta base demonstrativa."
                      />
                    )}
                  </CardContent>
                </Card>

                <p className="flex items-center justify-end gap-1.5 text-xs text-text-secondary">
                  <CheckCheck aria-hidden="true" className="size-3.5" />
                  Contagens demonstrativas · sem índice de conformidade ou
                  maturidade
                </p>
              </TabsContent>
            </>
          )}
        </div>
      </Tabs>
    </div>
  )
}

export { DashboardPage }
