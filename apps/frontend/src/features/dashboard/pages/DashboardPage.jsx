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
import { fetchReviewQueueSnapshot } from '@/features/alerts/services/alertsApi'
import { getSeverityLabel } from '@/features/alerts/utils/alertPresentation'
import { DashboardActivity } from '@/features/dashboard/components/DashboardActivity'
import { DashboardOccurrences } from '@/features/dashboard/components/DashboardOccurrences'
import { DashboardRisks } from '@/features/dashboard/components/DashboardRisks'
import { WelcomeBanner } from '@/features/dashboard/components/WelcomeBanner'
import {
  alertResultsUrl,
  formatPendingAmount,
  severityColors,
  severityDistribution,
} from '@/features/dashboard/services/dashboardPresentation'
import { useApiQuery } from '@/shared/api/useApiQuery'
import { demoActors } from '@/shared/mocks/demoActors'
import { useIdentityStore } from '@/shared/stores/identityStore'
import './dashboard.css'
import { EmptyState } from '@/shared/components/EmptyState'
import { MetricCard } from '@/shared/components/MetricCard'
import { PageHeader } from '@/shared/components/PageHeader'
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

const dashboardTabs = [
  { value: 'panorama', label: 'Panorama' },
  { value: 'atividade', label: 'Atividade operacional' },
  { value: 'riscos', label: 'Riscos e controles' },
]
const tabValues = new Set(dashboardTabs.map(({ value }) => value))
const panelClass =
  'dashboard-tab-content mt-0 space-y-4 focus-visible:ring-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-cyan/50'

function getShortcuts(role) {
  if (role === 'Solicitante') {
    return {
      title: 'Acompanhe suas solicitações',
      description: 'Consulte compras e acompanhe o andamento das solicitações.',
      actions: [{ label: 'Minhas solicitações', to: '/compras?escopo=minhas' }],
    }
  }

  if (role === 'Solicitante e aprovadora') {
    return {
      title: 'Acompanhe solicitações e aprovações',
      description: 'Consulte seus pedidos ou os que aguardam decisão.',
      actions: [
        { label: 'Minhas solicitações', to: '/compras?escopo=minhas' },
        { label: 'Ver aprovações pendentes', to: '/compras?aba=pendentes' },
      ],
    }
  }

  if (role === 'Aprovador') {
    return {
      title: 'Acompanhe as aprovações',
      description: 'Consulte os pedidos que aguardam decisão.',
      actions: [
        { label: 'Ver aprovações pendentes', to: '/compras?aba=pendentes' },
      ],
    }
  }

  return {
    title: 'Acompanhe riscos e evidências',
    description:
      'Consulte a fila de revisão e os registros da trilha de auditoria.',
    actions: [
      { label: 'Abrir fila de revisão', to: '/alertas?aba=fila' },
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
    NETWORK_ERROR: 'Não foi possível conectar ao servidor da API.',
    REQUEST_TIMEOUT:
      'A API não respondeu a tempo. Tente carregar os indicadores novamente.',
  }
  return (
    <div role="alert">
      <EmptyState
        icon={FileSearch}
        title="Não foi possível carregar o dashboard"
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

function DashboardLoading() {
  return (
    <div role="status" aria-label="Carregando dashboard" className="space-y-5">
      <div className="h-28 animate-pulse rounded-xl bg-surface-alt motion-reduce:animate-none" />
      <div className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4">
        {['um', 'dois', 'três', 'quatro'].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-xl bg-surface motion-reduce:animate-none sm:h-36"
          />
        ))}
      </div>
      <span className="sr-only">Carregando indicadores.</span>
    </div>
  )
}

function DashboardIndicators({ summary }) {
  const { purchases, alerts, suppliers } = summary
  const distribution = severityDistribution(alerts.bySeverity, 'open')
  const criticalHint =
    alerts.openCritical === 1
      ? '1 alerta crítico em aberto'
      : alerts.openCritical + ' alertas críticos em aberto'

  return (
    <section
      aria-label="Indicadores principais"
      className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4"
    >
      <MetricCard
        label="Compras"
        value={purchases.total}
        hint="Pedidos registrados"
        icon={ShoppingCart}
        to="/compras"
      />
      <MetricCard
        label="Aprovações pendentes"
        value={purchases.byStatus.pending_approval}
        hint={
          formatPendingAmount(purchases.pendingAmountCents) + ' em aprovação'
        }
        icon={ClipboardCheck}
        to="/compras?aba=pendentes"
      />
      <MetricCard
        label="Alertas abertos"
        value={alerts.open}
        hint={criticalHint}
        icon={Bell}
        to={alertResultsUrl({ scope: 'open' })}
      >
        {alerts.open > 0 && (
          <div
            role="img"
            aria-label={
              'Distribuição dos alertas abertos. ' +
              distribution
                .map(
                  ({ severity, count }) =>
                    getSeverityLabel(severity) + ' ' + count,
                )
                .join(', ')
            }
            className="mt-auto flex h-1.5 overflow-hidden rounded-full bg-surface-alt"
          >
            {distribution
              .filter(({ count }) => count > 0)
              .map(({ severity, count }) => (
                <span
                  key={severity}
                  aria-hidden="true"
                  className={severityColors[severity].fill}
                  style={{ flex: count }}
                />
              ))}
          </div>
        )}
      </MetricCard>
      <MetricCard
        label="Fornecedores críticos"
        value={suppliers.critical}
        hint="Criticidade do cadastro"
        icon={Building2}
        to="/fornecedores?criticidade=critical"
      />
    </section>
  )
}

function NextActions({ role }) {
  const shortcuts = getShortcuts(role)

  return (
    <Card className="gap-3 border-primary/10 bg-primary-soft/40 px-4 py-4 shadow-none sm:px-5 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
      <CardHeader className="min-w-0 gap-1 px-0 py-0 lg:flex-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-primary">
            <ShieldCheck aria-hidden="true" className="size-5" />
          </span>
          {shortcuts.title}
        </CardTitle>
        <CardDescription className="sm:pl-11">
          {shortcuts.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-wrap gap-2 px-0 py-0 lg:shrink-0 lg:justify-end">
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
  )
}

function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('aba')
  const activeTab = tabValues.has(requestedTab) ? requestedTab : 'panorama'
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)
  const activeActor = demoActors.find(({ id }) => id === selectedActorId)
  const {
    dashboard: { status, data: summary, error, refresh },
  } = useOutletContext()
  const linked = summary?.source === 'memory-demo'
  const reviewQueue = useApiQuery(
    linked && activeTab !== 'riscos' ? fetchReviewQueueSnapshot : null,
    summary,
  )
  const policyNames = new Map(
    summary?.alerts.byPolicy.map(({ code, name }) => [code, name]),
  )

  function handleTabChange(value) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value === 'panorama') next.delete('aba')
      else next.set('aba', value)
      return next
    })
  }

  function renderActivePanel() {
    if (status === 'error') {
      return <DashboardError error={error} onRetry={retryFromPanel} />
    }
    if (!summary) return <DashboardLoading />
    if (activeTab === 'riscos') {
      return <DashboardRisks summary={summary} linked={linked} />
    }
    if (activeTab === 'atividade') {
      return (
        <DashboardActivity
          summary={summary}
          linked={linked}
          policyNames={policyNames}
          reviewQueue={reviewQueue}
        />
      )
    }
    return (
      <>
        <WelcomeBanner
          actor={activeActor}
          pendingApprovals={summary.purchases.byStatus.pending_approval}
          reviewQueueCount={reviewQueue.data?.count}
        />
        <DashboardIndicators summary={summary} />
        <NextActions role={activeActor?.role} />
        <DashboardOccurrences
          alerts={summary.recentOpenAlerts.slice(0, 2)}
          linked={linked}
          policyNames={policyNames}
          compact
        />
      </>
    )
  }

  function retryFromPanel(event) {
    event.currentTarget.closest('[role="tabpanel"]')?.focus()
    refresh()
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Visão geral"
        description="Acompanhe compras, alertas e riscos da operação em um só lugar."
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
          className="grid h-auto w-full auto-cols-fr grid-flow-col items-stretch gap-1 rounded-none border-b bg-transparent p-0 text-text-secondary sm:flex sm:w-fit"
        >
          {dashboardTabs.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              onPointerDown={markTabPointerFocus}
              onKeyDown={clearTabPointerFocus}
              onBlur={clearTabPointerFocus}
              className="h-auto min-h-11 min-w-0 rounded-none border-b-2 border-transparent px-2 text-center text-xs leading-tight whitespace-normal focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan/70 data-[pointer-focus=true]:focus-visible:ring-0 data-[pointer-focus=true]:focus-visible:ring-offset-0 data-[pointer-focus=true]:focus-visible:outline-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none sm:px-4 sm:text-sm"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="pt-4">
          {dashboardTabs.map(({ value }) => (
            <TabsContent
              key={value}
              value={value}
              className={panelClass}
              aria-busy={activeTab === value && status === 'loading'}
            >
              {activeTab === value ? renderActivePanel() : null}
            </TabsContent>
          ))}
          {summary && (
            <p
              className="mt-5 text-right text-xs text-text-secondary"
              role="status"
            >
              {linked
                ? 'Demonstração integrada · dados em memória'
                : 'Prévia com dados ilustrativos'}
            </p>
          )}
        </div>
      </Tabs>
    </div>
  )
}

export { DashboardPage }
