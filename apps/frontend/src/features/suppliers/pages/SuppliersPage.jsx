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
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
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

const riskStyles = {
  low: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-rose-100 text-rose-800',
  unassessed: 'bg-slate-100 text-slate-700',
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

function RiskBadge({ level }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${riskStyles[level] ?? riskStyles.unassessed}`}
    >
      {level === 'high' || level === 'unassessed' ? (
        <AlertTriangle aria-hidden="true" className="size-3.5" />
      ) : (
        <ShieldCheck aria-hidden="true" className="size-3.5" />
      )}
      {riskLabels[level] ?? riskLabels.unassessed}
    </span>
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
  const [criticalityFilter, setCriticalityFilter] = useState('')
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
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="size-4" />
            Governança e riscos
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Fornecedores
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Gerencie avaliações de segurança e acompanhe riscos diretos e
            indiretos na cadeia de fornecimento.
          </p>
        </div>
        <Button onClick={() => setSupplierForm('new')}>
          <Plus aria-hidden="true" />
          Novo fornecedor
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 py-5">
            <span className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-700">
              <Building2 aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">
                Fornecedores cadastrados
              </p>
              <p className="mt-1 text-2xl font-semibold">{suppliers.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 py-5">
            <span className="grid size-11 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <ClipboardCheck aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">
                Avaliações vigentes
              </p>
              <p className="mt-1 text-2xl font-semibold">
                {currentAssessments}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 py-5">
            <span className="grid size-11 place-items-center rounded-lg bg-amber-100 text-amber-800">
              <ShieldAlert aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">
                Com risco ou sem avaliação
              </p>
              <p className="mt-1 text-2xl font-semibold">{riskySuppliers}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            aria-selected={activeTab === id}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
              activeTab === id
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            key={id}
            onClick={() => changeTab(id)}
            role="tab"
            type="button"
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {errorMessage && (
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
        <div
          aria-label="Carregando fornecedores"
          className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
          role="status"
        >
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          Carregando dados dos fornecedores…
        </div>
      ) : (
        <>
          {activeTab === 'list' && (
            <section aria-label="Lista de fornecedores" className="space-y-4">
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
                  onChange={(event) => setCriticalityFilter(event.target.value)}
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
                    setSearchParams(next)
                    setCriticalityFilter('')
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
                            {criticalityLabels[supplier.criticality]}
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs text-muted-foreground">
                              {supplier.assessmentStatus === 'current'
                                ? `Vigente até ${formatDate(supplier.assessment.expiresAt)}`
                                : supplier.assessmentStatus === 'expired'
                                  ? `Vencida em ${formatDate(supplier.assessment.expiresAt)}`
                                  : 'Não avaliado'}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <RiskBadge level={supplier.riskLevel} />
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
                                onClick={() => setAssessmentSupplier(supplier)}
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
            </section>
          )}

          {activeTab === 'assessments' && (
            <section className="space-y-4">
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
                            <RiskBadge level={supplier.riskLevel} />
                            {supplier.assessment && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {supplier.assessment.score}%
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right">
                            <Button
                              onClick={() => setAssessmentSupplier(supplier)}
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
            </section>
          )}

          {activeTab === 'dependencies' && (
            <section className="space-y-5">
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
                  <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto] md:items-end">
                    <label className="space-y-1.5 text-sm font-medium">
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
                    <label className="space-y-1.5 text-sm font-medium">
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
                <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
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
                              <span>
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
            </section>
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
          onClose={() => setAssessmentSupplier(null)}
          onSave={saveAssessment}
          pending={Boolean(pendingAction)}
          supplier={assessmentSupplier}
        />
      )}
    </div>
  )
}

export { SuppliersPage }
