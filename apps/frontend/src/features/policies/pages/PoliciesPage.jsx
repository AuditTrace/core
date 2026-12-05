import { AlertCircle, ChevronRight, Search } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState, LoadingState, PageHeader } from '@/shared/components'
import {
  Badge,
  Button,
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
import {
  PolicyDetailSheet,
  PolicySeverity,
  PolicyStatus,
} from '../components/PolicyDetailSheet'
import { PolicyReferences } from '../components/PolicyReferences'
import { filterPolicies, policyModules } from '../data/policyCatalog'
import { getPolicies } from '../services/policyService'

const policyTabs = [
  { value: 'regras', label: 'Regras de controle' },
  { value: 'referencias', label: 'Referências e padrões' },
]

function PolicyCatalog({
  source,
  search,
  module,
  onSearch,
  onModule,
  onClear,
  focusCatalog,
  fallbackFocus,
}) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const [selectedCode, setSelectedCode] = useState(null)
  const rowId = useId()
  const openingButtonRef = useRef(null)
  const searchInputRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    getPolicies({ source, signal: controller.signal }).then(
      (policies) => {
        if (!controller.signal.aborted) setResult({ attempt, policies })
      },
      (error) => {
        if (!controller.signal.aborted) {
          const message =
            error?.status === 404
              ? 'O catálogo ainda não está disponível na API deste ambiente.'
              : 'Não foi possível carregar o catálogo da API.'
          setResult({ attempt, message })
        }
      },
    )
    return () => controller.abort()
  }, [source, attempt])

  function returnFocus() {
    if (openingButtonRef.current?.isConnected) openingButtonRef.current.focus()
    else fallbackFocus()
    openingButtonRef.current = null
  }

  if (result?.attempt !== attempt)
    return <LoadingState label="Carregando políticas" />

  if (result.message) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/20 bg-risk-critical-bg p-4 text-sm text-destructive"
      >
        <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
        <p className="min-w-36 flex-1">{result.message}</p>
        <Button
          variant="outline"
          onClick={() => {
            focusCatalog()
            setAttempt((previous) => previous + 1)
          }}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  const policies = filterPolicies(result.policies, search, module)
  const selectedPolicy = result.policies.find(
    ({ code }) => code === selectedCode,
  )
  const hasFilters = Boolean(search || module)
  const hasCatalog = result.policies.length > 0

  return (
    <section
      aria-labelledby="policy-catalog-title"
      className="min-w-0 overflow-hidden rounded-xl border bg-surface shadow-xs"
    >
      <div className="space-y-4 border-b p-4 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="policy-catalog-title" className="font-heading font-semibold">
            Regras de controle
          </h2>
          <span role="status" className="text-sm text-muted-foreground">
            {policies.length} {policies.length === 1 ? 'política' : 'políticas'}
          </span>
        </header>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,12rem)_auto]">
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
            Buscar política
            <span className="relative block">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
              />
              <Input
                ref={searchInputRef}
                type="search"
                className="h-10 pl-9"
                placeholder="Código ou nome"
                value={search}
                onChange={(event) => onSearch(event.target.value)}
              />
            </span>
          </label>
          <div className="grid gap-1.5 text-sm font-medium">
            <span id="policy-module-label">Módulo</span>
            <Select
              value={module || 'all'}
              onValueChange={(value) => onModule(value === 'all' ? '' : value)}
            >
              <SelectTrigger aria-labelledby="policy-module-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os módulos</SelectItem>
                {Object.entries(policyModules).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasFilters && (
            <Button
              variant="outline"
              className="h-10"
              onClick={() => {
                onClear()
                searchInputRef.current?.focus()
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      </div>
      {policies.length === 0 ? (
        <div className="p-4">
          <EmptyState
            mascotVariant="neutral"
            title={
              hasCatalog
                ? 'Nenhuma política encontrada'
                : 'Nenhuma política disponível'
            }
            description={
              hasCatalog
                ? 'Ajuste a busca ou selecione outro módulo.'
                : 'O catálogo da fonte selecionada está vazio.'
            }
          />
        </div>
      ) : (
        <ul className="divide-y">
          {policies.map((policy, index) => (
            <li key={policy.code}>
              <button
                type="button"
                aria-label={`Ver detalhes de ${policy.code} — ${policy.name}`}
                aria-describedby={`${rowId}-summary-${index} ${rowId}-meta-${index}`}
                aria-haspopup="dialog"
                className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-4 text-left hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:items-center sm:px-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(11rem,auto)_auto] lg:gap-x-4"
                onClick={(event) => {
                  openingButtonRef.current = event.currentTarget
                  setSelectedCode(policy.code)
                }}
              >
                <Badge
                  variant="secondary"
                  className="min-w-10 max-w-20 text-center wrap-anywhere whitespace-normal"
                >
                  {policy.code}
                </Badge>
                <span className="min-w-0 space-y-1">
                  <span className="block text-sm font-semibold wrap-anywhere">
                    {policy.name}
                  </span>
                  <span
                    id={`${rowId}-summary-${index}`}
                    className="block text-sm wrap-anywhere text-muted-foreground"
                  >
                    {policy.description}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="col-start-3 row-start-1 mt-2 size-4 text-muted-foreground sm:mt-0 lg:col-start-4"
                />
                <span
                  id={`${rowId}-meta-${index}`}
                  className="col-start-2 row-start-2 flex flex-wrap items-center gap-2 lg:col-start-3 lg:row-start-1"
                >
                  <Badge variant="outline">
                    {policyModules[policy.module] ?? 'Módulo não informado'}
                  </Badge>
                  <PolicySeverity severity={policy.severity} />
                  <PolicyStatus active={policy.active} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <PolicyDetailSheet
        policy={selectedPolicy}
        onClose={() => setSelectedCode(null)}
        returnFocus={returnFocus}
      />
    </section>
  )
}

function PoliciesPage() {
  const [params, setParams] = useSearchParams()
  const catalogTabRef = useRef(null)
  const sourceButtonRef = useRef(null)
  const requestedTab = params.get('aba')
  const tab =
    requestedTab === 'referencias' || requestedTab === 'references'
      ? 'referencias'
      : 'regras'
  const source = params.get('fonte') === 'demo' ? 'demo' : 'api'
  const search = params.get('busca') ?? ''
  const requestedModule = params.get('modulo')
  const module = Object.hasOwn(policyModules, requestedModule)
    ? requestedModule
    : ''

  function updateParams(values, replace = false) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace, preventScrollReset: true })
  }

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <PageHeader
        title="Políticas e padrões"
        description="Consulte os controles monitorados e suas referências de governança e segurança."
        actions={
          <Button
            ref={sourceButtonRef}
            variant="outline"
            onClick={() =>
              updateParams({ fonte: source === 'api' ? 'demo' : '', aba: '' })
            }
          >
            {source === 'demo' ? 'Consultar API' : 'Abrir demonstração'}
          </Button>
        }
      />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          updateParams({ aba: value === 'regras' ? '' : value })
        }
        className="gap-5 sm:gap-6"
      >
        <TabsList
          aria-label="Políticas e padrões"
          className="flex h-auto w-full items-stretch justify-start gap-1 rounded-none border-b bg-transparent p-0"
        >
          {policyTabs.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-auto min-w-0 rounded-none border-b-2 border-transparent px-3 py-3 text-center transition-none focus-visible:ring-inset data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent ref={catalogTabRef} value="regras" className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-primary/15 bg-primary-soft/60 px-3 py-2.5 text-primary-deep sm:px-4">
            <Badge
              variant="outline"
              className="border-primary/20 bg-surface text-primary-deep"
            >
              {source === 'demo' ? 'Dados demonstrativos' : 'Consulta à API'}
            </Badge>
            <span className="text-xs">Catálogo somente leitura</span>
          </div>
          <PolicyCatalog
            key={source}
            source={source}
            search={search}
            module={module}
            onSearch={(value) => updateParams({ busca: value }, true)}
            onModule={(value) => updateParams({ modulo: value })}
            onClear={() => updateParams({ busca: '', modulo: '' })}
            focusCatalog={() => catalogTabRef.current?.focus()}
            fallbackFocus={() => sourceButtonRef.current?.focus()}
          />
        </TabsContent>
        <TabsContent value="referencias">
          <PolicyReferences />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export { PoliciesPage }
