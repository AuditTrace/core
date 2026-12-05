import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Pencil,
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import {
  MetricCard,
  PageHeader,
  RiskBadge,
  StatusBadge,
} from '@/shared/components'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/components/ui/tabs'
import { DependencyTree } from '@/features/suppliers/components/DependencyTree'
import { SecurityAssessmentDialog } from '@/features/suppliers/components/SecurityAssessmentDialog'
import { SupplierFormDialog } from '@/features/suppliers/components/SupplierFormDialog'
import { supplierApi } from '@/features/suppliers/lib/supplier-api'
import { compareSuppliers } from '@/features/suppliers/lib/supplier-sort'

const tabs = [
  { id: 'list', label: 'Fornecedores', icon: Building2 },
  { id: 'assessments', label: 'Avaliações de segurança', icon: ShieldCheck },
  { id: 'dependencies', label: 'Dependências e riscos', icon: GitBranch },
]

const riskLabels = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
  unassessed: 'Sem avaliação',
}

const criticalityLabels = {
  critical: 'Crítica',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(
    new Date(value),
  )
}

function getFindingDescription(finding) {
  if (finding.policyCode === 'R03') {
    return finding.assessmentStatus === 'expired'
      ? 'Fornecedor crítico com avaliação de segurança vencida.'
      : 'Fornecedor crítico sem avaliação de segurança.'
  }
  const level = riskLabels[finding.riskLevel]?.toLocaleLowerCase('pt-BR')
  return `Risco ${level} identificado na cadeia de fornecimento.`
}

function SupplierRiskBadge({ level }) {
  return (
    <RiskBadge
      label={riskLabels[level] ?? riskLabels.unassessed}
      tone={riskLabels[level] ? level : 'unassessed'}
      icon={
        level === 'high' || level === 'unassessed' ? AlertTriangle : ShieldCheck
      }
    />
  )
}

function EmptyState({ children }) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

function SuppliersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('aba')
  const activeTab = tabs.some((tab) => tab.id === requestedTab)
    ? requestedTab
    : 'list'
  const searchFromUrl = searchParams.get('busca') ?? ''
  const search = searchFromUrl
  const requestedCriticality = searchParams.get('criticidade')
  const criticalityFilter = Object.hasOwn(
    criticalityLabels,
    requestedCriticality,
  )
    ? requestedCriticality
    : ''
  const [riskFilter, setRiskFilter] = useState('')
  const [assessmentFilter, setAssessmentFilter] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [suppliers, setSuppliers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [pendingAction, setPendingAction] = useState('')
  const actionInFlightRef = useRef(false)
  const riskRequestVersionRef = useRef(0)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [supplierForm, setSupplierForm] = useState(null)
  const [assessmentSupplier, setAssessmentSupplier] = useState(null)
  const [dependencyRootId, setDependencyRootId] = useState('')
  const [dependencyTargetId, setDependencyTargetId] = useState('')
  const [dependencyAnalysis, setDependencyAnalysis] = useState(null)
  const [riskCheckResult, setRiskCheckResult] = useState(null)
  const [isAnalysisLoading, setIsAnalysisLoading] = useState(false)

  const loadSuppliers = useCallback(async () => {
    setIsLoading(true)
    try {
      const results = await supplierApi.list()
      setSuppliers(results)
      setErrorMessage('')
      setDependencyRootId((current) =>
        results.some((supplier) => supplier.id === current)
          ? current
          : (results[0]?.id ?? ''),
      )
      if (!results.length) setIsAnalysisLoading(false)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    supplierApi
      .list()
      .then((results) => {
        if (!active) return
        setSuppliers(results)
        setErrorMessage('')
        setDependencyRootId((current) =>
          results.some((supplier) => supplier.id === current)
            ? current
            : (results[0]?.id ?? ''),
        )
        if (!results.length) setIsAnalysisLoading(false)
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (activeTab !== 'dependencies' || !dependencyRootId) return
    let active = true
    supplierApi
      .analyzeDependencies(dependencyRootId)
      .then((result) => {
        if (active) setDependencyAnalysis(result)
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message)
      })
      .finally(() => {
        if (active) setIsAnalysisLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeTab, dependencyRootId, suppliers])

  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pt-BR')
    return suppliers
      .filter(
        (supplier) =>
          [supplier.name, supplier.id, supplier.category, supplier.country]
            .join(' ')
            .toLocaleLowerCase('pt-BR')
            .includes(query) &&
          (!criticalityFilter || supplier.criticality === criticalityFilter) &&
          (!riskFilter || supplier.riskLevel === riskFilter) &&
          (!assessmentFilter || supplier.assessmentStatus === assessmentFilter),
      )
      .sort((left, right) => compareSuppliers(left, right, sortBy))
  }, [
    assessmentFilter,
    criticalityFilter,
    riskFilter,
    search,
    sortBy,
    suppliers,
  ])

  const supplierById = useMemo(
    () => new Map(suppliers.map((supplier) => [supplier.id, supplier])),
    [suppliers],
  )
  const dependencyRoot = supplierById.get(dependencyRootId)
  const dependencyRiskById = new Map(
    (dependencyAnalysis?.riskFindings ?? []).map((finding) => [
      finding.riskSupplierId,
      finding,
    ]),
  )
  const currentAssessments = suppliers.filter(
    (supplier) => supplier.assessmentStatus === 'current',
  ).length
  const riskySuppliers = suppliers.filter((supplier) =>
    ['high', 'medium', 'unassessed'].includes(supplier.riskLevel),
  ).length

  async function performAction(actionName, action, success) {
    if (actionInFlightRef.current) return
    actionInFlightRef.current = true
    riskRequestVersionRef.current += 1
    setPendingAction(actionName)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await action()
      setRiskCheckResult(null)
      await loadSuppliers()
      setSuccessMessage(success)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      actionInFlightRef.current = false
      setPendingAction('')
    }
  }

  async function saveSupplier(input) {
    const isEditing = typeof supplierForm === 'object'
    await performAction(
      isEditing ? 'update-supplier' : 'create-supplier',
      async () => {
        if (isEditing) {
          await supplierApi.update(supplierForm.id, input)
        } else {
          await supplierApi.create(input)
        }
        setSupplierForm(null)
      },
      isEditing ? 'Fornecedor atualizado.' : 'Fornecedor cadastrado.',
    )
  }

  async function saveAssessment(input) {
    await performAction(
      'record-assessment',
      async () => {
        await supplierApi.recordAssessment(assessmentSupplier.id, input)
        setAssessmentSupplier(null)
      },
      'Avaliação de segurança registrada.',
    )
  }

  function openAssessment(supplier) {
    setErrorMessage('')
    setAssessmentSupplier(supplier)
  }

  async function deleteSupplier(supplier) {
    if (
      !window.confirm(
        `Excluir ${supplier.name}? Fornecedores com dependências recebidas não podem ser excluídos.`,
      )
    ) {
      return
    }
    await performAction(
      'delete-supplier',
      () => supplierApi.delete(supplier.id),
      'Fornecedor excluído.',
    )
  }

  async function addDependency(event) {
    event.preventDefault()
    if (!dependencyRootId || !dependencyTargetId) return
    await performAction(
      'add-dependency',
      async () => {
        await supplierApi.addDependency(dependencyRootId, dependencyTargetId)
        setDependencyTargetId('')
        setDependencyAnalysis(null)
      },
      'Dependência adicionada.',
    )
  }

  async function removeDependency(relatedSupplierId) {
    await performAction(
      'remove-dependency',
      async () => {
        await supplierApi.removeDependency(dependencyRootId, relatedSupplierId)
        setDependencyAnalysis(null)
      },
      'Dependência removida.',
    )
  }

  async function runRiskChecks() {
    if (actionInFlightRef.current) return
    actionInFlightRef.current = true
    const requestVersion = ++riskRequestVersionRef.current
    setPendingAction('risk-checks')
    setErrorMessage('')
    setSuccessMessage('')
    try {
      const result = await supplierApi.riskChecks(dependencyRootId)
      if (requestVersion === riskRequestVersionRef.current) {
        setRiskCheckResult(result)
        setSuccessMessage('Verificação consultiva R03/R04 concluída.')
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      actionInFlightRef.current = false
      setPendingAction('')
    }
  }

  function changeTab(tab) {
    if (tab === 'dependencies') {
      setIsAnalysisLoading(Boolean(dependencyRootId))
    }
    const next = new URLSearchParams(searchParams)
    next.set('aba', tab)
    setSearchParams(next)
    setErrorMessage('')
    setSuccessMessage('')
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={changeTab}
      className="block space-y-5 sm:space-y-6"
    >
      <PageHeader
        title="Fornecedores"
        description="Gerencie avaliações de segurança e acompanhe riscos diretos e indiretos na cadeia de fornecimento."
        actions={
          <Button type="button" onClick={() => setSupplierForm('new')}>
            <Plus aria-hidden="true" />
            Novo fornecedor
          </Button>
        }
      />

      <section
        aria-label="Indicadores de fornecedores"
        className="grid gap-3 min-[390px]:grid-cols-2 min-[390px]:max-md:[&>:last-child]:col-span-full md:grid-cols-3"
      >
        <MetricCard
          label="Fornecedores cadastrados"
          value={suppliers.length}
          icon={Building2}
        />
        <MetricCard
          label="Avaliações vigentes"
          value={currentAssessments}
          icon={ClipboardCheck}
          tone="success"
        />
        <MetricCard
          label="Com risco ou sem avaliação"
          value={riskySuppliers}
          hint="Risco médio, alto ou sem avaliação"
          icon={ShieldAlert}
          tone="warning"
        />
      </section>

      <TabsList
        aria-label="Seções de fornecedores"
        className="grid h-auto w-full grid-cols-3 items-stretch justify-start gap-1 rounded-none border-b bg-transparent p-0 sm:flex sm:flex-wrap"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <TabsTrigger
            className="h-auto min-w-0 gap-2 rounded-none border-b-2 border-transparent px-1 py-2.5 text-center text-xs leading-4 transition-colors focus-visible:ring-inset data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none sm:px-3 sm:py-3 sm:text-sm"
            key={id}
            value={id}
          >
            <Icon
              aria-hidden="true"
              className="hidden size-4 shrink-0 sm:block"
            />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>

      {tabs
        .filter(({ id }) => id !== activeTab)
        .map(({ id }) => (
          <TabsContent key={id} value={id} hidden />
        ))}

      {errorMessage && !assessmentSupplier && (
        <div
          aria-live="assertive"
          className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          role="alert"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          role="status"
        >
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {successMessage}
        </div>
      )}

      {isLoading ? (
        <TabsContent value={activeTab} tabIndex={-1}>
          <div
            aria-label="Carregando fornecedores"
            className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
            role="status"
          >
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
            Carregando dados dos fornecedores…
          </div>
        </TabsContent>
      ) : (
        <>
          {activeTab === 'list' && (
            <TabsContent value="list" className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  aria-label="Buscar fornecedor"
                  className="h-9 min-w-44 flex-1 rounded-md border bg-background px-3 text-sm"
                  onChange={(event) => {
                    const next = new URLSearchParams(searchParams)
                    if (event.target.value)
                      next.set('busca', event.target.value)
                    else next.delete('busca')
                    setSearchParams(next)
                  }}
                  placeholder="Nome, categoria ou ID"
                  type="search"
                  value={search}
                />
                <select
                  aria-label="Filtrar criticidade"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  onChange={(event) => {
                    const next = new URLSearchParams(searchParams)
                    if (event.target.value)
                      next.set('criticidade', event.target.value)
                    else next.delete('criticidade')
                    setSearchParams(next)
                  }}
                  value={criticalityFilter}
                >
                  <option value="">Todas as criticidades</option>
                  <option value="critical">Crítica</option>
                  <option value="high">Alta</option>
                  <option value="medium">Média</option>
                  <option value="low">Baixa</option>
                </select>
                <select
                  aria-label="Filtrar risco"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  onChange={(event) => setRiskFilter(event.target.value)}
                  value={riskFilter}
                >
                  <option value="">Todos os riscos</option>
                  <option value="low">Baixo</option>
                  <option value="medium">Médio</option>
                  <option value="high">Alto</option>
                  <option value="unassessed">Sem avaliação</option>
                </select>
                <select
                  aria-label="Filtrar avaliação"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  onChange={(event) => setAssessmentFilter(event.target.value)}
                  value={assessmentFilter}
                >
                  <option value="">Todas as avaliações</option>
                  <option value="current">Vigente</option>
                  <option value="expired">Vencida</option>
                  <option value="missing">Ausente</option>
                </select>
                <select
                  aria-label="Ordenar fornecedores"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  onChange={(event) => setSortBy(event.target.value)}
                  value={sortBy}
                >
                  <option value="name">Nome</option>
                  <option value="risk">Risco</option>
                </select>
                <Button
                  onClick={() => {
                    const next = new URLSearchParams(searchParams)
                    next.delete('busca')
                    next.delete('criticidade')
                    setSearchParams(next)
                    setRiskFilter('')
                    setAssessmentFilter('')
                    setSortBy('name')
                  }}
                  type="button"
                  variant="outline"
                >
                  Limpar
                </Button>
                <Button
                  disabled={isLoading}
                  onClick={loadSuppliers}
                  type="button"
                  variant="outline"
                >
                  <RefreshCw aria-hidden="true" />
                  Atualizar
                </Button>
              </div>
              {filteredSuppliers.length === 0 ? (
                <EmptyState>
                  {suppliers.length
                    ? 'Nenhum fornecedor corresponde à busca.'
                    : 'Nenhum fornecedor cadastrado. Adicione o primeiro fornecedor para começar.'}
                </EmptyState>
              ) : (
                <div className="overflow-x-auto rounded-xl border bg-card">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Fornecedor</th>
                        <th className="px-4 py-3 font-medium">Criticidade</th>
                        <th className="px-4 py-3 font-medium">Avaliação</th>
                        <th className="px-4 py-3 font-medium">Risco</th>
                        <th className="px-4 py-3 text-right font-medium">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredSuppliers.map((supplier) => (
                        <tr key={supplier.id}>
                          <td className="px-4 py-4">
                            <p className="font-medium">{supplier.name}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {supplier.id} · {supplier.category} ·{' '}
                              {supplier.country}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <Badge variant="outline">
                              {criticalityLabels[supplier.criticality]}
                            </Badge>
                          </td>
                          <td className="px-4 py-4">
                            <StatusBadge
                              tone={
                                supplier.assessmentStatus === 'current'
                                  ? 'success'
                                  : supplier.assessmentStatus === 'expired'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              label={
                                supplier.assessmentStatus === 'current'
                                  ? `Vigente até ${formatDate(supplier.assessment.expiresAt)}`
                                  : supplier.assessmentStatus === 'expired'
                                    ? `Vencida em ${formatDate(supplier.assessment.expiresAt)}`
                                    : 'Não avaliado'
                              }
                            />
                          </td>
                          <td className="px-4 py-4">
                            <SupplierRiskBadge level={supplier.riskLevel} />
                            {supplier.assessment && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {supplier.assessment.score}%
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex justify-end gap-1">
                              <Button
                                aria-label={`Avaliar ${supplier.name}`}
                                onClick={() => openAssessment(supplier)}
                                size="icon-sm"
                                title="Registrar avaliação"
                                type="button"
                                variant="ghost"
                              >
                                <ShieldCheck />
                              </Button>
                              <Button
                                aria-label={`Editar ${supplier.name}`}
                                onClick={() => setSupplierForm(supplier)}
                                size="icon-sm"
                                title="Editar fornecedor"
                                type="button"
                                variant="ghost"
                              >
                                <Pencil />
                              </Button>
                              <Button
                                aria-label={`Excluir ${supplier.name}`}
                                onClick={() => deleteSupplier(supplier)}
                                size="icon-sm"
                                title="Excluir fornecedor"
                                type="button"
                                variant="ghost"
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>
          )}

          {activeTab === 'assessments' && (
            <TabsContent value="assessments" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Avaliações de segurança</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Critérios orientativos associados a controles selecionados
                    da ISO/IEC 27001:2022.
                  </p>
                </div>
              </div>
              {suppliers.length === 0 ? (
                <EmptyState>
                  Cadastre fornecedores antes de registrar avaliações.
                </EmptyState>
              ) : (
                <div className="overflow-x-auto rounded-xl border bg-card">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Fornecedor</th>
                        <th className="px-4 py-3 font-medium">
                          Última avaliação
                        </th>
                        <th className="px-4 py-3 font-medium">Validade</th>
                        <th className="px-4 py-3 font-medium">Resultado</th>
                        <th className="px-4 py-3 text-right font-medium">
                          Ação
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {suppliers.map((supplier) => (
                        <tr key={supplier.id}>
                          <td className="px-4 py-4">
                            <p className="font-medium">{supplier.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {supplier.id}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            {formatDate(supplier.assessment?.assessedAt)}
                          </td>
                          <td className="px-4 py-4">
                            {formatDate(supplier.assessment?.expiresAt)}
                          </td>
                          <td className="px-4 py-4">
                            <SupplierRiskBadge level={supplier.riskLevel} />
                            {supplier.assessment && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {supplier.assessment.score}%
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right">
                            <Button
                              onClick={() => openAssessment(supplier)}
                              size="sm"
                              type="button"
                              variant="outline"
                            >
                              {supplier.assessment
                                ? 'Nova avaliação'
                                : 'Avaliar'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>
          )}

          {activeTab === 'dependencies' && (
            <TabsContent value="dependencies" className="space-y-5">
              <Card className="gap-0 py-0">
                <CardContent className="space-y-4 py-5">
                  <div>
                    <h2 className="font-semibold">
                      Mapa da cadeia de fornecimento
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      As relações são direcionadas: o fornecedor selecionado
                      depende dos nós abaixo. Caminhos e ciclos vêm da análise
                      do backend.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] md:items-end">
                    <label className="min-w-0 space-y-1.5 text-sm font-medium">
                      Fornecedor de referência
                      <select
                        className="h-10 w-full rounded-md border bg-background px-3 font-normal"
                        onChange={(event) => {
                          setIsAnalysisLoading(true)
                          riskRequestVersionRef.current += 1
                          setDependencyRootId(event.target.value)
                          setDependencyAnalysis(null)
                          setRiskCheckResult(null)
                        }}
                        value={dependencyRootId}
                      >
                        {suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="pb-2 text-center text-xs text-muted-foreground">
                      depende de
                    </span>
                    <label className="min-w-0 space-y-1.5 text-sm font-medium">
                      Adicionar dependência
                      <select
                        className="h-10 w-full rounded-md border bg-background px-3 font-normal"
                        onChange={(event) =>
                          setDependencyTargetId(event.target.value)
                        }
                        value={dependencyTargetId}
                      >
                        <option value="">Selecionar fornecedor</option>
                        {suppliers
                          .filter(
                            (supplier) =>
                              supplier.id !== dependencyRootId &&
                              !dependencyRoot?.dependencies.includes(
                                supplier.id,
                              ),
                          )
                          .map((supplier) => (
                            <option key={supplier.id} value={supplier.id}>
                              {supplier.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <Button
                      disabled={!dependencyTargetId || Boolean(pendingAction)}
                      onClick={addDependency}
                      type="button"
                      variant="outline"
                    >
                      <Plus aria-hidden="true" />
                      Vincular
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {dependencyRoot ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                  <Card className="gap-0 py-0">
                    <CardContent className="py-5">
                      {isAnalysisLoading ? (
                        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                          <LoaderCircle
                            aria-hidden="true"
                            className="size-4 animate-spin"
                          />
                          Analisando dependências…
                        </div>
                      ) : (
                        <ul className="-ml-4">
                          <DependencyTree
                            cycles={dependencyAnalysis?.cycles ?? []}
                            riskFindingsById={dependencyRiskById}
                            supplier={dependencyRoot}
                            suppliersById={supplierById}
                          />
                        </ul>
                      )}
                      {dependencyRoot.dependencies.length > 0 && (
                        <div className="mt-5 space-y-2 border-t pt-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Relações diretas
                          </h3>
                          {dependencyRoot.dependencies.map((relatedId) => (
                            <div
                              className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2 text-sm"
                              key={relatedId}
                            >
                              <span className="min-w-0 wrap-anywhere">
                                {supplierById.get(relatedId)?.name ?? relatedId}
                              </span>
                              <Button
                                aria-label={`Remover dependência de ${supplierById.get(relatedId)?.name ?? relatedId}`}
                                disabled={Boolean(pendingAction)}
                                onClick={() => removeDependency(relatedId)}
                                size="sm"
                                type="button"
                                variant="ghost"
                              >
                                Remover
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="gap-0 py-0">
                    <CardContent className="space-y-4 py-5">
                      <div>
                        <h3 className="font-semibold">
                          Verificações consultivas
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          R03 verifica avaliação de fornecedor crítico; R04
                          percorre a cadeia em profundidade.
                        </p>
                      </div>
                      <Button
                        disabled={Boolean(pendingAction) || isAnalysisLoading}
                        onClick={runRiskChecks}
                        type="button"
                        variant="outline"
                      >
                        {pendingAction === 'risk-checks' ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="animate-spin"
                          />
                        ) : (
                          <RefreshCw aria-hidden="true" />
                        )}
                        Executar R03 e R04
                      </Button>
                      {riskCheckResult && (
                        <div
                          aria-live="polite"
                          className="space-y-3"
                          role="status"
                        >
                          {riskCheckResult.findings.length === 0 ? (
                            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                              Nenhum achado R03/R04 para este fornecedor e sua
                              cadeia.
                            </p>
                          ) : (
                            riskCheckResult.findings.map((finding) => (
                              <div
                                className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"
                                key={`${finding.policyCode}-${finding.supplierId}-${finding.path?.join('-') ?? finding.assessmentStatus}`}
                              >
                                <p className="font-semibold">
                                  {finding.policyCode} · {finding.supplierId}
                                </p>
                                <p className="mt-1 text-amber-950">
                                  {getFindingDescription(finding)}
                                </p>
                                {finding.path && (
                                  <p className="mt-2 break-words text-xs text-amber-900">
                                    Caminho: {finding.path.join(' → ')}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                      {(dependencyAnalysis?.riskFindings?.length > 0 ||
                        dependencyAnalysis?.cycles?.length > 0) && (
                        <div className="space-y-2 border-t pt-4 text-sm">
                          <h4 className="font-medium">
                            Evidências da análise R04
                          </h4>
                          {dependencyAnalysis.riskFindings.map((finding) => (
                            <p
                              className="break-words text-muted-foreground"
                              key={finding.riskSupplierId}
                            >
                              {finding.riskLevel}: {finding.path.join(' → ')}
                            </p>
                          ))}
                          {dependencyAnalysis.cycles.map((cycle) => (
                            <p
                              className="break-words text-amber-800"
                              key={cycle.join('-')}
                            >
                              Ciclo: {cycle.join(' → ')}
                            </p>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <EmptyState>
                  Cadastre fornecedores para modelar suas dependências.
                </EmptyState>
              )}
            </TabsContent>
          )}
        </>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        Classificação didática: avaliação vigente com 80–100% de critérios
        atendidos = baixo risco; 50–79% = médio; abaixo de 50% = alto. Avaliação
        ausente ou vencida aparece como não avaliada. A triagem não representa
        certificação ISO/IEC 27001.
      </p>

      {supplierForm && (
        <SupplierFormDialog
          onClose={() => setSupplierForm(null)}
          onSave={saveSupplier}
          pending={Boolean(pendingAction)}
          supplier={typeof supplierForm === 'object' ? supplierForm : null}
        />
      )}
      {assessmentSupplier && (
        <SecurityAssessmentDialog
          errorMessage={errorMessage}
          onClose={() => {
            setErrorMessage('')
            setAssessmentSupplier(null)
          }}
          onSave={saveAssessment}
          pending={Boolean(pendingAction)}
          supplier={assessmentSupplier}
        />
      )}
    </Tabs>
  )
}

export { SuppliersPage }
