import { ArrowRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import {
  getSeverityLabel,
  getSeverityTone,
} from '@/features/alerts/utils/alertPresentation'
import { EmptyState } from '@/shared/components/EmptyState'
import { RiskBadge } from '@/shared/components/RiskBadge'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/shared/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import {
  alertResultsUrl,
  severities,
  severityDistribution,
} from '../services/dashboardPresentation.js'
import { SeverityDonut } from './SeverityDonut.jsx'

const percentage = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

function PolicyMatrix({ policies, scope, linked }) {
  function renderCount(count, policy, severity) {
    if (!count || !linked) return count
    return (
      <Link
        to={alertResultsUrl({ policy, severity, scope })}
        aria-label={`${policy}, ${severity ? getSeverityLabel(severity) : 'total'}, ${count} ${count === 1 ? 'alerta' : 'alertas'}`}
        className="inline-flex min-h-9 min-w-6 items-center justify-center rounded-md bg-primary-soft px-1 font-semibold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 sm:min-w-9 sm:px-1.5"
      >
        {count}
      </Link>
    )
  }

  return (
    <Card className="min-w-0 gap-3 py-5">
      <CardHeader className="px-4 sm:px-6">
        <h2
          id="dashboard-policy-matrix-title"
          className="text-base font-semibold"
        >
          Política × severidade
        </h2>
        <CardDescription>
          Alertas registrados por política e severidade no recorte selecionado.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        {policies.length ? (
          <div
            role="region"
            aria-labelledby="dashboard-policy-matrix-title"
            tabIndex={0}
            className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <table className="w-full border-collapse text-xs tabular-nums sm:min-w-[26rem] sm:text-sm">
              <thead className="border-b text-[11px] text-text-secondary sm:text-xs">
                <tr>
                  <th
                    scope="col"
                    className="px-1 py-2.5 text-left font-medium sm:px-2"
                  >
                    Política
                  </th>
                  {severities.map((severity) => (
                    <th
                      key={severity}
                      scope="col"
                      className="px-1 py-2.5 text-center font-medium"
                    >
                      {getSeverityLabel(severity)}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="px-1 py-2.5 text-center font-medium"
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {policies.map(({ code, name, bySeverity, [scope]: count }) => (
                  <tr key={code}>
                    <th
                      scope="row"
                      className="px-1 py-2.5 text-left font-medium sm:min-w-32 sm:px-2"
                    >
                      <span className="block text-xs font-semibold text-primary">
                        {code}
                      </span>
                      <span className="sr-only text-xs break-words text-text-secondary sm:not-sr-only">
                        {name}
                      </span>
                    </th>
                    {severities.map((severity) => (
                      <td key={severity} className="px-1 text-center">
                        {renderCount(
                          bySeverity[severity][scope],
                          code,
                          severity,
                        )}
                      </td>
                    ))}
                    <td className="px-1 text-center font-semibold">
                      {renderCount(count, code)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Nenhuma política disponível"
            className="min-h-32 border-0 bg-transparent py-4"
          />
        )}
      </CardContent>
    </Card>
  )
}

function EvidenceCoverage({ policies }) {
  return (
    <Card className="min-w-0 gap-3 py-5">
      <CardHeader className="px-4 sm:px-6">
        <h2 className="text-base font-semibold">Cobertura de evidências</h2>
        <CardDescription>
          Considera todos os alertas registrados de cada política, em qualquer
          estado.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        {policies.length ? (
          <ul className="divide-y">
            {policies.map(
              ({
                code,
                name,
                evidenceCoverage: { numerator, denominator, ratio },
              }) => (
                <li key={code} className="space-y-2 py-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                    <p className="min-w-0 break-words">
                      <strong className="text-primary">{code}</strong> · {name}
                    </p>
                    {ratio === null ? (
                      <span className="text-xs text-text-secondary">
                        Sem alertas registrados
                      </span>
                    ) : (
                      <span className="text-xs text-text-secondary">
                        {numerator} de {denominator} com evidência ·{' '}
                        <strong className="text-text-primary">
                          {percentage.format(ratio)}
                        </strong>
                      </span>
                    )}
                  </div>
                  {ratio !== null && (
                    <div
                      aria-hidden="true"
                      className="h-1.5 overflow-hidden rounded-full bg-surface-alt"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${ratio * 100}%` }}
                      />
                    </div>
                  )}
                </li>
              ),
            )}
          </ul>
        ) : (
          <EmptyState
            title="Nenhuma política disponível"
            className="min-h-32 border-0 bg-transparent py-4"
          />
        )}
      </CardContent>
    </Card>
  )
}

function SupplierExposure({ suppliers, linked }) {
  return (
    <Card className="min-w-0 gap-3 py-5">
      <CardHeader className="flex flex-col items-start gap-2 px-4 sm:flex-row sm:justify-between sm:px-6">
        <div className="min-w-0 sm:flex-1">
          <h2 className="text-base font-semibold">Exposição por fornecedor</h2>
          <CardDescription className="mt-1">
            Alertas em aberto por fornecedor, em todas as políticas.
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to="/fornecedores">
            Ver fornecedores <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        {suppliers.length ? (
          <ul className="divide-y">
            {suppliers.map(({ id, name, alertCount, highestSeverity }) => (
              <li
                key={id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  {linked ? (
                    <Link
                      to={`/fornecedores?busca=${encodeURIComponent(id)}`}
                      className="text-sm font-semibold break-words text-primary hover:underline"
                    >
                      {name}
                    </Link>
                  ) : (
                    <p className="text-sm font-semibold break-words">{name}</p>
                  )}
                  <p className="text-xs break-words text-text-secondary">
                    {id} · {alertCount}{' '}
                    {alertCount === 1 ? 'alerta aberto' : 'alertas abertos'}
                  </p>
                </div>
                <RiskBadge
                  label={getSeverityLabel(highestSeverity)}
                  tone={getSeverityTone(highestSeverity)}
                  className="shrink-0"
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Nenhum fornecedor associado a alertas abertos"
            className="min-h-32 border-0 bg-transparent py-4"
          />
        )}
      </CardContent>
    </Card>
  )
}

export function DashboardRisks({ summary, linked }) {
  const [params, setParams] = useSearchParams()
  const scope = params.get('escopo') === 'todos' ? 'total' : 'open'
  const policy = summary.alerts.byPolicy.find(
    ({ code }) => code === params.get('politica'),
  )
  const policies = policy ? [policy] : summary.alerts.byPolicy
  const data = severityDistribution(
    (policy ?? summary.alerts).bySeverity,
    scope,
  )
  const total = data.reduce((sum, { count }) => sum + count, 0)

  function updateFilter(key, value, defaultValue) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === defaultValue) next.delete(key)
        else next.set(key, value)
        return next
      },
      { preventScrollReset: true },
    )
  }

  return (
    <>
      <fieldset className="grid gap-3 rounded-xl border bg-surface p-4 sm:grid-cols-[10rem_minmax(0,24rem)]">
        <legend className="px-1 text-sm font-semibold">
          Recorte dos alertas
        </legend>
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="dashboard-risk-scope"
            className="text-xs font-medium text-text-secondary"
          >
            Situação
          </label>
          <Select
            value={scope === 'total' ? 'todos' : 'abertos'}
            onValueChange={(value) => updateFilter('escopo', value, 'abertos')}
          >
            <SelectTrigger id="dashboard-risk-scope" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="abertos">Em aberto</SelectItem>
              <SelectItem value="todos">Todos os estados</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="dashboard-risk-policy"
            className="text-xs font-medium text-text-secondary"
          >
            Política
          </label>
          <Select
            value={policy?.code ?? 'todas'}
            onValueChange={(value) => updateFilter('politica', value, 'todas')}
          >
            <SelectTrigger
              id="dashboard-risk-policy"
              className="w-full min-w-0"
            >
              <SelectValue className="min-w-0 truncate" />
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)]">
              <SelectItem value="todas">Todas as políticas</SelectItem>
              {summary.alerts.byPolicy.map(({ code, name }) => (
                <SelectItem key={code} value={code}>
                  {code} · {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </fieldset>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="min-w-0 gap-3 py-5">
          <CardHeader className="px-4 sm:px-6">
            <h2 className="text-base font-semibold">
              Distribuição por severidade
            </h2>
            <CardDescription>
              Participação de cada severidade no recorte selecionado.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 content-center px-4 sm:px-6">
            <SeverityDonut
              key={`${scope}:${policy?.code ?? ''}`}
              data={data}
              total={total}
              scope={scope}
            />
          </CardContent>
        </Card>
        <PolicyMatrix policies={policies} scope={scope} linked={linked} />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <EvidenceCoverage policies={policies} />
        <SupplierExposure
          suppliers={summary.suppliers.withOpenAlerts}
          linked={linked}
        />
      </div>
    </>
  )
}
