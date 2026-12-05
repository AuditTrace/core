import {
  ArrowRight,
  Bell,
  Building2,
  ClipboardCheck,
  FileSearch,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import {
  formatAlertDate,
  getSeverityLabel,
  getSeverityTone,
} from '@/features/alerts/utils/alertPresentation'
import { AuditTimeline } from '@/features/dashboard/components/AuditTimeline'
import { MetricCard } from '@/features/dashboard/components/MetricCard'
import { SeverityDonut } from '@/features/dashboard/components/SeverityDonut'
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
  low: 'bg-risk-low-bg text-risk-low',
  medium: 'bg-risk-moderate-bg text-risk-moderate',
  high: 'bg-risk-high-bg text-risk-high',
  critical: 'bg-risk-critical-bg text-risk-critical',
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
      actions: [
        { label: 'Ver aprovações pendentes', to: '/compras?aba=pendentes' },
      ],
    }
  }

  return {
    title: 'Acompanhe riscos e evidências',
    description:
      'Consulte alertas recentes e eventos registrados na trilha de auditoria.',
    actions: [
      { label: 'Consultar alertas', to: '/alertas' },
      { label: 'Abrir auditoria', to: '/auditoria?fonte=api' },
    ],
  }
}

function markTabPointerFocus(event) {
  event.currentTarget.dataset.pointerFocus = 'true'
}

function clearTabPointerFocus(event) {
  delete event.currentTarget.dataset.pointerFocus
}

function DashboardError({ error, onRetry }) {
  const messages = {
    DASHBOARD_UNAVAILABLE:
      'O resumo está disponível no modo demonstrativo integrado da API.',
    REQUEST_TIMEOUT:
      'A API não respondeu a tempo. Tente carregar os indicadores novamente.',
  }
  return (
    <div role="alert">
      <EmptyState
        icon={FileSearch}
        title="Não foi possível carregar o panorama"
        description={
          messages[error?.code] ??
          'Verifique se a API está disponível e tente novamente.'
        }
        action={
          <Button type="button" variant="outline" onClick={onRetry}>
            Tentar novamente
          </Button>
        }
      />
    </div>
  )
}

function AlertRow({ alert, policyName, linked }) {
  const iconStyle =
    alertIconStyles[alert.severity] ?? 'bg-primary-soft text-primary'

  const content = (
    <>
      <span
        aria-hidden="true"
        className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconStyle}`}
      >
        <Bell className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-text-primary">
          {alert.title}
        </span>
        <span className="mt-1 block text-xs break-words text-text-secondary">
          {alert.id} · {alert.policyCode} {policyName} · {alert.subjectId} ·{' '}
          <time dateTime={alert.createdAt ?? undefined}>
            {formatAlertDate(alert.createdAt)}
          </time>
        </span>
      </span>
      <RiskBadge
        label={getSeverityLabel(alert.severity)}
        tone={getSeverityTone(alert.severity)}
        className="shrink-0"
      />
    </>
  )
  const rowClass = 'flex min-w-0 items-center gap-3 px-2 py-2.5'
  return linked ? (
    <Link
      className={`${rowClass} rounded-md hover:bg-canvas focus-visible:outline-2`}
      to={`/alertas?aba=todos&busca=${encodeURIComponent(alert.id)}`}
    >
      {content}
    </Link>
  ) : (
    <article className={rowClass}>{content}</article>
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
  const {
    dashboard: { status, data: summary, error, refresh },
  } = useOutletContext()
  const linked = summary?.source === 'memory-demo'
  const policyNames = new Map(
    summary?.alerts.byPolicy.map(({ code, name }) => [code, name]),
  )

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
        actions={
          <Button type="button" variant="outline" onClick={refresh}>
            <RefreshCw aria-hidden="true" />
            {status === 'loading' ? 'Reiniciar consulta' : 'Atualizar dados'}
          </Button>
        }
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

        <div className="pt-5" aria-busy={status === 'loading'}>
          {status === 'error' ? (
            <DashboardError error={error} onRetry={refresh} />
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
              <span className="sr-only">Carregando indicadores.</span>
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
                    value={summary.purchases.total}
                    hint="Pedidos registrados"
                    icon={ShoppingCart}
                    to="/compras"
                  />
                  <MetricCard
                    label="Aprovações pendentes"
                    value={summary.purchases.byStatus.pending_approval}
                    hint="Pedidos aguardando aprovação"
                    icon={ClipboardCheck}
                    to="/compras?aba=pendentes"
                  />
                  <MetricCard
                    label="Alertas abertos"
                    value={summary.alerts.open}
                    hint="Ocorrências em aberto"
                    icon={Bell}
                    to="/alertas?aba=todos&status=Open"
                  />
                  <MetricCard
                    label="Fornecedores críticos"
                    value={summary.suppliers.critical}
                    hint="Criticidade do cadastro"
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
                      {summary.recentOpenAlerts.length ? (
                        <div className="divide-y">
                          {summary.recentOpenAlerts.map((alert) => (
                            <AlertRow
                              key={alert.id}
                              alert={alert}
                              policyName={policyNames.get(alert.policyCode)}
                              linked={linked}
                            />
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          title="Nenhum alerta aberto"
                          description="As ocorrências em aberto aparecerão aqui."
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
                          Eventos mais recentes da trilha de auditoria
                        </CardDescription>
                      </div>
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="shrink-0 self-start"
                      >
                        <Link to="/auditoria?fonte=api">
                          Ver trilha <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <AuditTimeline
                        events={summary.recentAuditEvents}
                        linked={linked}
                      />
                    </CardContent>
                  </Card>
                </div>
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
                        data={Object.keys(alertIconStyles).map((severity) => ({
                          severity,
                          count: summary.alerts.bySeverity[severity].open,
                        }))}
                        total={summary.alerts.open}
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
                      {summary.alerts.byPolicy.length === 0 && (
                        <EmptyState title="Nenhuma política disponível" />
                      )}
                      {summary.alerts.byPolicy.map((rule) => (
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
                              {rule.open}
                            </span>
                            {rule.open === 1 ? 'ocorrência' : 'ocorrências'}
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
                    {summary.suppliers.withOpenAlerts.length ? (
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {summary.suppliers.withOpenAlerts.map((supplier) => (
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
                              label={getSeverityLabel(supplier.highestSeverity)}
                              tone={getSeverityTone(supplier.highestSeverity)}
                            />
                          </article>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Nenhum risco associado a fornecedor"
                        description="As ocorrências abertas vinculadas a fornecedores aparecerão aqui."
                      />
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              <p
                className="mt-5 text-right text-xs text-text-secondary"
                role="status"
              >
                {linked
                  ? 'Demonstração integrada · dados em memória'
                  : 'Prévia com dados ilustrativos'}
              </p>
            </>
          )}
        </div>
      </Tabs>
    </div>
  )
}

export { DashboardPage }
