import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { MetricCard, PageHeader, StatusBadge } from '@/shared/components'
import { Input } from '@/shared/components/ui/input'
import { apiClient } from '@/shared/api/apiClient'
import { useIdentityStore } from '@/shared/stores/identityStore'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleX,
  Clock3,
  Eye,
  Info,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react'
import { centsToBrlInput, formatBrl, parseBrlToCents } from '../money.js'
import { PurchaseModal } from '../components/PurchaseModal.jsx'
import './PurchasesPage.css'

const isIsolatedDemo = import.meta.env.VITE_PURCHASES_ISOLATED_DEMO === 'true'

function PurchaseTraceReference({ to, id }) {
  if (isIsolatedDemo || !to || !id) return id

  return (
    <Link
      className="font-medium text-primary underline"
      to={to + encodeURIComponent(id)}
    >
      {id}
    </Link>
  )
}

async function requestPurchases(path = '', options) {
  return apiClient.request(options?.method ?? 'GET', `purchases${path}`, {
    body: options?.body,
    signal: options?.signal,
  })
}

function operationErrorMessage(cause) {
  if (cause?.code === 'NETWORK_ERROR') {
    return 'A API de compras não está disponível. Tente novamente.'
  }
  if (
    cause?.code === 'UNEXPECTED_RESPONSE' ||
    cause?.code === 'RESPONSE_READ_ERROR'
  ) {
    return 'A API retornou uma resposta inesperada. Tente novamente.'
  }
  if (cause?.code === 'ACTOR_FORBIDDEN') {
    return `Permissão demonstrativa negada: ${cause.message}`
  }
  if (cause?.code === 'CONFLICT') {
    return `Conflito: ${cause.message}`
  }
  if (
    cause?.code === 'VALIDATION_ERROR' ||
    cause?.code === 'SELF_APPROVAL_FORBIDDEN'
  ) {
    return cause.message
  }
  if (!cause?.code && cause instanceof Error) return cause.message
  return 'Não foi possível concluir a operação. Tente novamente.'
}

function requirePurchaseList(value) {
  if (
    !Array.isArray(value) ||
    value.some(
      (purchase) =>
        !purchase ||
        typeof purchase.id !== 'string' ||
        typeof purchase.requesterId !== 'string' ||
        typeof purchase.supplierId !== 'string' ||
        !Number.isSafeInteger(purchase.amountCents) ||
        typeof purchase.status !== 'string',
    )
  ) {
    throw new Error('A lista de compras retornou dados inesperados.')
  }
  return value
}

function requireTrace(value) {
  if (
    !value ||
    !Array.isArray(value.approvals) ||
    (value.alerts !== null && !Array.isArray(value.alerts)) ||
    (value.auditEvents !== null && !Array.isArray(value.auditEvents))
  ) {
    throw new Error('O histórico retornou dados inesperados.')
  }
  return value
}

function statusLabel(status) {
  if (status === 'approved') return 'Aprovada'
  if (status === 'pending_approval') return 'Pendente de aprovação'
  if (status === 'rejected') return 'Rejeitada'
  return status
}

const demoRoleLabels = {
  auditor: 'Auditor · somente consulta',
  requester: 'Solicitante · cria e edita as próprias compras',
  approver: 'Aprovador · decide compras de terceiros',
  requester_approver: 'Solicitante e aprovador · sujeito à R02',
}

const purchaseStatusTones = {
  approved: 'success',
  pending_approval: 'warning',
  rejected: 'neutral',
  reapproval: 'danger',
}

const purchaseStatusIcons = {
  approved: CheckCircle2,
  pending_approval: Clock3,
  rejected: CircleX,
  reapproval: RefreshCw,
}

function PurchasesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [purchases, setPurchases] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [errorDetails, setErrorDetails] = useState(null)
  const [createError, setCreateError] = useState('')
  const [editError, setEditError] = useState('')
  const [decisionError, setDecisionError] = useState('')
  const [message, setMessage] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [approving, setApproving] = useState(false)
  const [explanation, setExplanation] = useState(null)
  const [trace, setTrace] = useState(null)
  const [traceLoading, setTraceLoading] = useState(false)
  const [traceError, setTraceError] = useState('')
  const actorId = useIdentityStore((state) => state.selectedActorId)
  const [actors, setActors] = useState([])
  const [actorsLoading, setActorsLoading] = useState(true)
  const [actorsError, setActorsError] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [supplierFilter, setSupplierFilter] = useState('')
  const [suppliers, setSuppliers] = useState([])
  const [suppliersLoading, setSuppliersLoading] = useState(true)
  const [suppliersError, setSuppliersError] = useState('')
  const [supplierManualMode, setSupplierManualMode] = useState(false)
  const [supplierSearch, setSupplierSearch] = useState('')
  const [page, setPage] = useState(1)
  const [historySnapshot, setHistorySnapshot] = useState({
    signature: '',
    entries: {},
    error: '',
  })
  const traceRequestRef = useRef(0)
  const createFormRef = useRef(null)
  const query = searchParams.get('busca') ?? ''
  const contextualPurchaseId = searchParams.get('compra')
  const onlyMine = searchParams.get('escopo') === 'minhas'
  const requestedTab = searchParams.get('aba') ?? 'todos'
  const statusFilter = [
    'pendentes',
    'aprovados',
    'reaprovacao',
    'rejeitados',
  ].includes(requestedTab)
    ? requestedTab
    : 'todos'
  const requestedSort = searchParams.get('ordem') ?? 'recent'
  const sortBy = ['oldest', 'amount-asc', 'amount-desc'].includes(requestedSort)
    ? requestedSort
    : 'recent'
  const pendingSignature = purchases
    .filter((purchase) => purchase.status === 'pending_approval')
    .map((purchase) => `${purchase.id}:${purchase.amountCents}`)
    .join('|')

  function updateSearchParam(key, value, defaultValue) {
    const next = new URLSearchParams(searchParams)
    if (value === defaultValue || !value) next.delete(key)
    else next.set(key, value)
    setSearchParams(next)
  }

  function clearFeedback() {
    setError('')
    setErrorDetails(null)
    setCreateError('')
    setEditError('')
    setDecisionError('')
    setMessage('')
  }

  useEffect(() => {
    const controller = new AbortController()
    requestPurchases('', { signal: controller.signal })
      .then((result) => setPurchases(requirePurchaseList(result)))
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Não foi possível carregar as compras.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestPurchases('/demo-actors', { signal: controller.signal })
      .then((result) => {
        if (
          !Array.isArray(result) ||
          result.some(
            (actor) =>
              !actor ||
              typeof actor.id !== 'string' ||
              typeof actor.name !== 'string' ||
              typeof actor.role !== 'string' ||
              typeof actor.canRequest !== 'boolean' ||
              typeof actor.canEdit !== 'boolean' ||
              typeof actor.canApprove !== 'boolean',
          )
        ) {
          throw new Error('A lista de atores retornou dados inesperados.')
        }
        setActors(result)
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setActorsError(cause.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setActorsLoading(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    apiClient
      .get('suppliers', { signal: controller.signal })
      .then((result) => {
        if (
          !Array.isArray(result) ||
          result.some(
            (supplier) =>
              !supplier ||
              typeof supplier.id !== 'string' ||
              typeof supplier.name !== 'string',
          )
        ) {
          throw new Error('A lista de fornecedores retornou dados inesperados.')
        }
        setSuppliers(result)
        setSuppliersError('')
        setSupplierManualMode(false)
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setSuppliersError(operationErrorMessage(cause))
          setSupplierManualMode(isIsolatedDemo && cause?.status === 404)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSuppliersLoading(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!selectedId) return
    const requestId = ++traceRequestRef.current
    const controller = new AbortController()
    requestPurchases(`/${encodeURIComponent(selectedId)}/trace`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (requestId === traceRequestRef.current) {
          setTrace(requireTrace(result))
          setTraceError('')
        }
      })
      .catch((cause) => {
        if (
          requestId === traceRequestRef.current &&
          !controller.signal.aborted
        ) {
          setTraceError(operationErrorMessage(cause))
        }
      })
      .finally(() => {
        if (requestId === traceRequestRef.current) setTraceLoading(false)
      })
    return () => {
      controller.abort()
    }
  }, [selectedId])

  useEffect(() => {
    const pending = purchases.filter(
      (purchase) => purchase.status === 'pending_approval',
    )
    if (!pending.length) return
    const controller = new AbortController()
    Promise.all(
      pending.map(async (purchase) => {
        const history = await requestPurchases(
          `/${encodeURIComponent(purchase.id)}/history`,
          { signal: controller.signal },
        )
        if (!Array.isArray(history)) {
          throw new Error(
            'O histórico de aprovação retornou dados inesperados.',
          )
        }
        return [purchase.id, history]
      }),
    )
      .then((entries) => {
        if (!controller.signal.aborted) {
          setHistorySnapshot({
            signature: pendingSignature,
            entries: Object.fromEntries(entries),
            error: '',
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHistorySnapshot({
            signature: pendingSignature,
            entries: {},
            error: 'Não foi possível identificar as reaprovações.',
          })
        }
      })
    return () => controller.abort()
  }, [purchases, pendingSignature])

  async function refreshTrace(purchaseId) {
    const requestId = ++traceRequestRef.current
    setTraceLoading(true)
    try {
      const result = requireTrace(
        await requestPurchases(`/${encodeURIComponent(purchaseId)}/trace`),
      )
      if (requestId === traceRequestRef.current) {
        setTrace(result)
        setTraceError('')
      }
    } catch (cause) {
      if (requestId === traceRequestRef.current) {
        setTraceError(operationErrorMessage(cause))
      }
    } finally {
      if (requestId === traceRequestRef.current) setTraceLoading(false)
    }
  }

  const activeActor = actors.find((actor) => actor.id === actorId)
  const actorError =
    actorsError ||
    (!actorsLoading && !activeActor
      ? 'A identidade do cabeçalho não está disponível na API de compras.'
      : '')
  const isApprover = activeActor?.canApprove === true
  const isAuditor = activeActor?.role === 'auditor'
  const pendingCount = purchases.filter(
    (purchase) => purchase.status === 'pending_approval',
  ).length
  const approvedCount = purchases.filter(
    (purchase) => purchase.status === 'approved',
  ).length
  const historyLoading =
    pendingCount > 0 && historySnapshot.signature !== pendingSignature
  const historyByPurchaseId =
    historySnapshot.signature === pendingSignature
      ? historySnapshot.entries
      : {}
  const historyError =
    historySnapshot.signature === pendingSignature ? historySnapshot.error : ''
  const reapprovalIds = new Set(
    Object.entries(historyByPurchaseId)
      .filter(([, history]) =>
        history.some((approval) => approval.status === 'invalidated'),
      )
      .map(([purchaseId]) => purchaseId),
  )
  const supplierById = new Map(
    suppliers.map((supplier) => [supplier.id, supplier]),
  )
  const supplierName = (supplierId) => supplierById.get(supplierId)?.name
  const unknownSupplierLabel = suppliersLoading
    ? 'Carregando fornecedor'
    : suppliersError
      ? 'Nome indisponível nesta prévia'
      : 'Fornecedor não localizado'
  const supplierLabel = (supplierId) =>
    supplierName(supplierId)
      ? `${supplierName(supplierId)} · ${supplierId}`
      : `${supplierId} · ${unknownSupplierLabel}`
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR')
  const contextualPurchaseMissing =
    contextualPurchaseId &&
    !error &&
    !purchases.some(({ id }) => id === contextualPurchaseId)
  const insertionOrder = new Map(
    purchases.map((purchase, index) => [purchase.id, index]),
  )
  const visiblePurchases = purchases
    .filter(
      (purchase) =>
        (!contextualPurchaseId || purchase.id === contextualPurchaseId) &&
        (statusFilter === 'todos' ||
          (statusFilter === 'reaprovacao'
            ? reapprovalIds.has(purchase.id)
            : purchase.status ===
              {
                pendentes: 'pending_approval',
                aprovados: 'approved',
                rejeitados: 'rejected',
              }[statusFilter])) &&
        (!onlyMine || purchase.requesterId === actorId) &&
        (!supplierFilter || purchase.supplierId === supplierFilter) &&
        [
          purchase.id,
          purchase.requesterId,
          purchase.supplierId,
          supplierName(purchase.supplierId),
          purchase.description,
          actors.find((actor) => actor.id === purchase.requesterId)?.name,
        ].some((value) =>
          String(value ?? '')
            .toLocaleLowerCase('pt-BR')
            .includes(normalizedQuery),
        ),
    )
    .sort((first, second) => {
      if (sortBy === 'amount-asc') return first.amountCents - second.amountCents
      if (sortBy === 'amount-desc')
        return second.amountCents - first.amountCents
      if (sortBy === 'oldest')
        return insertionOrder.get(first.id) - insertionOrder.get(second.id)
      if (isApprover && first.status !== second.status) {
        if (first.status === 'pending_approval') return -1
        if (second.status === 'pending_approval') return 1
      }
      return insertionOrder.get(second.id) - insertionOrder.get(first.id)
    })
  const pageSize = 6
  const totalPages = Math.max(1, Math.ceil(visiblePurchases.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize
  const displayedPurchases = visiblePurchases.slice(
    pageStart,
    pageStart + pageSize,
  )
  const supplierIds = [
    ...new Set([
      ...suppliers.map((supplier) => supplier.id),
      ...purchases.map((item) => item.supplierId),
    ]),
  ]
  const tabItems = [
    ['todos', 'Todas', purchases.length],
    ['pendentes', 'Pendentes', pendingCount],
    ['aprovados', 'Aprovadas', approvedCount],
    [
      'reaprovacao',
      'Nova aprovação',
      historyLoading || historyError ? '—' : reapprovalIds.size,
    ],
    [
      'rejeitados',
      'Rejeitadas',
      purchases.filter((item) => item.status === 'rejected').length,
    ],
  ]
  const selected = purchases.find((purchase) => purchase.id === selectedId)
  const canEditSelected =
    activeActor?.canEdit === true && selected?.requesterId === actorId
  const canDecideSelected = activeActor?.canApprove === true
  const timeline = trace
    ? [
        ...(trace.approvals ?? []).map((item) => ({
          id: item.id,
          type:
            item.status === 'invalidated'
              ? 'Aprovação invalidada'
              : 'Aprovação vigente',
          invalidated: item.status === 'invalidated',
          at: item.createdAt,
          detail: `${item.approverId} · ${formatBrl(item.approvedAmountCents)}${item.invalidatedAt ? ` · invalidada em ${new Date(item.invalidatedAt).toLocaleString('pt-BR')}` : ''}`,
        })),
        ...(trace.alerts ?? []).map((item) => ({
          id: item.id,
          type: `Alerta ${item.policyCode}`,
          at: item.createdAt,
          detail: item.title,
          to: '/alertas?aba=todos&busca=',
        })),
        ...(trace.auditEvents ?? []).map((item) => ({
          id: item.id,
          type: 'Auditoria',
          to: '/auditoria?fonte=api&busca=',
          at: item.createdAt,
          detail: `${item.eventType} · ${item.actorId ?? 'ator não informado'}${item.details ? ` · ${item.details}` : ''}`,
        })),
      ].sort((first, second) =>
        String(second.at ?? '').localeCompare(String(first.at ?? '')),
      )
    : []
  const traceContent = (
    <>
      {traceLoading && <p role="status">Carregando rastreabilidade…</p>}
      {traceError && <p role="alert">{traceError}</p>}
      {!traceLoading && !traceError && !timeline.length && (
        <p className="purchase-detail-description">
          Nenhum registro de aprovação, alerta ou auditoria disponível.
        </p>
      )}
      {trace && (trace.alerts === null || trace.auditEvents === null) && (
        <p className="purchase-detail-description">
          Parte da rastreabilidade depende da integração com os módulos
          externos.
        </p>
      )}
      <ol className="purchase-timeline">
        {timeline.map((item) => (
          <li key={`${item.type}-${item.id}`}>
            <strong>{item.type}</strong> ·{' '}
            <PurchaseTraceReference to={item.to} id={item.id} />
            {item.at && (
              <small>{new Date(item.at).toLocaleString('pt-BR')}</small>
            )}
            <p className="purchase-detail-description">{item.detail}</p>
          </li>
        ))}
      </ol>
    </>
  )

  function selectPurchase(purchaseId, openAnalysis = false) {
    const changed = purchaseId !== selectedId
    if (changed) traceRequestRef.current += 1
    setSelectedId(purchaseId)
    setApproving(openAnalysis)
    setDetailsOpen(!openAnalysis)
    setCreating(false)
    setEditing(false)
    setExplanation(null)
    setRejectionReason('')
    if (changed) {
      setTrace(null)
      setTraceError('')
      setTraceLoading(true)
    }
    clearFeedback()
  }

  function updatePurchase(purchase) {
    setPurchases((current) =>
      current.map((entry) => (entry.id === purchase.id ? purchase : entry)),
    )
  }

  async function handleCreate(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setSaving(true)
    clearFeedback()
    try {
      const purchase = await requestPurchases('', {
        method: 'POST',
        body: {
          requesterId: actorId,
          supplierId: fields.get('supplierId'),
          amountCents: parseBrlToCents(fields.get('amountBrl')),
          description: fields.get('description'),
          businessJustification: fields.get('businessJustification'),
        },
      })
      setPurchases((current) => [...current, purchase])
      selectPurchase(purchase.id)
      setMessage('Compra cadastrada.')
      form.reset()
    } catch (cause) {
      setCreateError(operationErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleApprove() {
    setSaving(true)
    clearFeedback()
    try {
      const result = await requestPurchases(
        `/${encodeURIComponent(selected.id)}/approvals`,
        {
          method: 'POST',
          body: { actorId },
        },
      )
      updatePurchase(result.purchase)
      setMessage('Compra aprovada.')
      setApproving(false)
      setDetailsOpen(true)
      await refreshTrace(selected.id)
    } catch (cause) {
      setDecisionError(operationErrorMessage(cause))
      if (cause?.code === 'SELF_APPROVAL_FORBIDDEN') {
        setErrorDetails(cause.details)
        await refreshTrace(selected.id)
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleAmountChange(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setSaving(true)
    clearFeedback()
    try {
      const result = await requestPurchases(
        `/${encodeURIComponent(selected.id)}`,
        {
          method: 'PATCH',
          body: {
            actorId,
            amountCents: parseBrlToCents(fields.get('amountBrl')),
          },
        },
      )
      updatePurchase(result.purchase)
      setEditing(false)
      setDetailsOpen(!result.invalidatedApproval)
      await refreshTrace(selected.id)
      if (result.invalidatedApproval) setExplanation('R01')
      setMessage(
        result.invalidatedApproval
          ? 'Valor alterado. A aprovação anterior foi invalidada; uma nova aprovação é necessária.'
          : 'Valor atualizado.',
      )
    } catch (cause) {
      setEditError(operationErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleReject() {
    setSaving(true)
    clearFeedback()
    try {
      const result = await requestPurchases(
        `/${encodeURIComponent(selected.id)}/rejection`,
        {
          method: 'POST',
          body: { actorId, reason: rejectionReason },
        },
      )
      updatePurchase(result.purchase)
      setApproving(false)
      setDetailsOpen(true)
      setRejectionReason('')
      setMessage(
        'Compra rejeitada. A decisão foi registrada na auditoria demonstrativa.',
      )
      await refreshTrace(selected.id)
    } catch (cause) {
      setDecisionError(operationErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="purchase-page space-y-5 sm:space-y-6">
      <PageHeader
        title="Compras"
        description="Acompanhe solicitações, aprovações e alterações com rastreabilidade."
        actions={
          activeActor?.canRequest && (
            <Button
              type="button"
              onClick={() => {
                clearFeedback()
                setCreating(true)
              }}
            >
              <Plus aria-hidden="true" /> Nova compra
            </Button>
          )
        }
      />

      <section
        aria-label="Indicadores de compras"
        className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4"
      >
        {[
          [
            'Total de compras',
            purchases.length,
            'Pedidos registrados',
            ShoppingCart,
            'brand',
          ],
          [
            'Pendentes',
            pendingCount,
            'Aguardando aprovação',
            Clock3,
            'warning',
          ],
          [
            'Aprovadas',
            approvedCount,
            'Aprovação válida',
            CheckCircle2,
            'success',
          ],
          [
            'Nova aprovação',
            historyLoading || historyError ? '—' : reapprovalIds.size,
            'Após alteração de valor',
            RefreshCw,
            'danger',
          ],
        ].map(([label, value, hint, icon, tone]) => (
          <MetricCard
            key={label}
            label={label}
            value={value}
            hint={hint}
            icon={icon}
            tone={tone}
          />
        ))}
      </section>

      {historyError && (
        <p role="alert" className="purchase-message error">
          {historyError} O indicador de reaprovação está indisponível.
        </p>
      )}
      {error && (
        <p role="alert" className="purchase-message error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="purchase-toast">
          {message}
        </p>
      )}
      {loading && (
        <p role="status" className="purchase-message">
          Carregando compras…
        </p>
      )}

      <section className="purchase-card" aria-label="Pedidos de compra">
        <div className="purchase-card-top">
          <div>
            <h2>Pedidos de compra</h2>
            <p>Gerencie os pedidos e acompanhe o status de aprovação.</p>
          </div>
          <span className="purchase-tag">R01 · R02</span>
        </div>
        <div className="purchase-tabs" aria-label="Filtrar por status">
          {tabItems.map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              className={statusFilter === value ? 'active' : ''}
              aria-pressed={statusFilter === value}
              onClick={() => {
                updateSearchParam('aba', value, 'todos')
                setPage(1)
              }}
            >
              {label}
              <span className="count">{count}</span>
            </button>
          ))}
        </div>
        <div className="purchase-filters">
          <label className="purchase-search">
            <Search aria-hidden="true" />
            <Input
              aria-label="Buscar pedidos"
              type="search"
              placeholder="Buscar por pedido, fornecedor..."
              value={query}
              onChange={(event) => {
                updateSearchParam('busca', event.target.value, '')
                setPage(1)
              }}
            />
          </label>
          <select
            aria-label="Filtrar fornecedor"
            value={supplierFilter}
            onChange={(event) => {
              setSupplierFilter(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Todos os fornecedores</option>
            {supplierIds.map((id) => (
              <option key={id} value={id}>
                {supplierLabel(id)}
              </option>
            ))}
          </select>
          <select
            aria-label="Ordenar compras"
            value={sortBy}
            onChange={(event) => {
              updateSearchParam('ordem', event.target.value, 'recent')
              setPage(1)
            }}
          >
            <option value="recent">Mais recentes</option>
            <option value="oldest">Mais antigas</option>
            <option value="amount-desc">Maior valor</option>
            <option value="amount-asc">Menor valor</option>
          </select>
          <button
            type="button"
            className="purchase-ghost"
            onClick={() => {
              const next = new URLSearchParams(searchParams)
              for (const key of ['aba', 'busca', 'compra', 'escopo', 'ordem']) {
                next.delete(key)
              }
              setSearchParams(next)
              setSupplierFilter('')
              setPage(1)
            }}
          >
            Limpar filtros
          </button>
          {(activeActor?.canRequest || onlyMine) && (
            <button
              type="button"
              className="purchase-ghost"
              aria-pressed={onlyMine}
              onClick={() => {
                updateSearchParam('escopo', onlyMine ? '' : 'minhas')
                setPage(1)
              }}
            >
              {onlyMine ? 'Todas as compras' : 'Minhas solicitações'}
            </button>
          )}
        </div>
        <div className="purchase-table-wrap">
          <table className="purchase-table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fornecedor</th>
                <th>Solicitante</th>
                <th>Valor total</th>
                <th>Status</th>
                <th>Políticas</th>
                <th>Data</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {displayedPurchases.map((purchase) => {
                const requester = actors.find(
                  (actor) => actor.id === purchase.requesterId,
                )
                const requesterName = requester?.name ?? purchase.requesterId
                const needsReapproval = reapprovalIds.has(purchase.id)
                const state =
                  needsReapproval && purchase.status === 'pending_approval'
                    ? 'reapproval'
                    : purchase.status
                const policyCodes =
                  purchase.id === selectedId && trace?.alerts
                    ? [
                        ...new Set(
                          trace.alerts.map((alert) => alert.policyCode),
                        ),
                      ]
                    : needsReapproval
                      ? ['R01']
                      : []
                return (
                  <tr key={purchase.id}>
                    <td>
                      <span className="purchase-order-id">{purchase.id}</span>
                      <span
                        className="purchase-description"
                        title={purchase.description || ''}
                      >
                        {purchase.description || 'Sem descrição'}
                      </span>
                    </td>
                    <td title={purchase.supplierId}>
                      {supplierName(purchase.supplierId) ??
                        unknownSupplierLabel}
                      <span className="purchase-description">
                        {purchase.supplierId}
                      </span>
                    </td>
                    <td>
                      <span className="purchase-person">
                        <span className="purchase-avatar" aria-hidden="true">
                          {requesterName
                            .split(' ')
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join('')}
                        </span>
                        {requesterName}
                      </span>
                    </td>
                    <td className="purchase-money">
                      {formatBrl(purchase.amountCents)}
                    </td>
                    <td>
                      <StatusBadge
                        tone={purchaseStatusTones[state]}
                        icon={purchaseStatusIcons[state]}
                        label={
                          state === 'reapproval'
                            ? 'Nova aprovação'
                            : statusLabel(purchase.status)
                        }
                      />
                    </td>
                    <td>
                      <span
                        className={
                          'purchase-policy ' +
                          (policyCodes.length ? 'warn' : '')
                        }
                      >
                        {policyCodes.length ? (
                          <AlertTriangle aria-hidden="true" />
                        ) : (
                          <ShieldCheck aria-hidden="true" />
                        )}
                        {policyCodes.length
                          ? policyCodes.join(' · ')
                          : 'Não disponível'}
                      </span>
                    </td>
                    <td>
                      {purchase.createdAt
                        ? new Date(purchase.createdAt).toLocaleDateString(
                            'pt-BR',
                          )
                        : '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="purchase-row-action"
                        aria-label={'Visualizar ' + purchase.id}
                        onClick={() => selectPurchase(purchase.id)}
                        disabled={saving}
                      >
                        <Eye aria-hidden="true" /> Detalhes
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!loading && displayedPurchases.length === 0 && (
          <div className="purchase-empty" role="status">
            <Search aria-hidden="true" />
            {contextualPurchaseMissing ? (
              <>
                <strong>Compra vinculada não encontrada</strong>O pedido{' '}
                {contextualPurchaseId} não está disponível.
              </>
            ) : (
              <>
                <strong>Nenhum pedido encontrado</strong>
                Altere os filtros ou cadastre uma nova compra.
              </>
            )}
          </div>
        )}
        <div className="purchase-table-foot">
          <span>
            {visiblePurchases.length
              ? 'Exibindo ' +
                (pageStart + 1) +
                '–' +
                Math.min(pageStart + pageSize, visiblePurchases.length) +
                ' de ' +
                visiblePurchases.length +
                ' pedidos'
              : '0 pedidos encontrados'}
          </span>
          <div className="purchase-pager">
            <button
              type="button"
              aria-label="Página anterior"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="current"
              aria-label="Página atual"
              disabled
            >
              {currentPage} / {totalPages}
            </button>
            <button
              type="button"
              aria-label="Próxima página"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      <div className="purchase-demo-controls">
        <div className="purchase-demo-user">
          {activeActor && (
            <>
              <strong>
                {activeActor.name} · {actorId}
              </strong>
              <small>
                {demoRoleLabels[activeActor.role] ?? activeActor.role}
              </small>
            </>
          )}
          {actorsLoading && <small role="status">Carregando atores…</small>}
          {actorError && <small role="alert">{actorError}</small>}
        </div>
        <div className="purchase-hint">
          <Info aria-hidden="true" />
          Protótipo interativo · Dados fictícios. Alterações ficam apenas nesta
          sessão de demonstração; não há autenticação real.
        </div>
      </div>

      {creating && activeActor?.canRequest && (
        <PurchaseModal
          title="Nova compra"
          subtitle="Registre uma solicitação para avaliação e aprovação."
          onClose={() => setCreating(false)}
          busy={saving}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                className="purchase-outline"
                onClick={() => setCreating(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                form="purchase-create-form"
                className="purchase-primary"
                disabled={
                  saving ||
                  suppliersLoading ||
                  (suppliersError && !supplierManualMode) ||
                  (!suppliersError && suppliers.length === 0)
                }
              >
                Criar compra
              </Button>
            </>
          }
        >
          {createError && (
            <p role="alert" className="purchase-message error">
              {createError}
            </p>
          )}
          <form
            id="purchase-create-form"
            ref={createFormRef}
            key={actorId}
            onSubmit={handleCreate}
            className="purchase-form-grid"
          >
            <label className="purchase-field purchase-full">
              Solicitante
              <Input value={activeActor.name} readOnly />
              <small>Usuário selecionado na demonstração.</small>
            </label>
            <label className="purchase-field">
              Fornecedor *
              {suppliersLoading ? (
                <small role="status">Carregando fornecedores…</small>
              ) : supplierManualMode ? (
                <>
                  <Input
                    name="supplierId"
                    placeholder="ID do fornecedor"
                    required
                  />
                  <small role="alert">
                    Catálogo indisponível nesta prévia. Informe um ID para o
                    fluxo demonstrativo; a existência não será verificada.
                  </small>
                </>
              ) : suppliersError ? (
                <small role="alert">
                  Não foi possível consultar fornecedores. Cadastro
                  indisponível:
                  {` ${suppliersError}`}
                </small>
              ) : suppliers.length === 0 ? (
                <small role="status">Nenhum fornecedor cadastrado.</small>
              ) : (
                <>
                  <Input
                    type="search"
                    aria-label="Pesquisar fornecedor para cadastro"
                    placeholder="Pesquisar fornecedor"
                    value={supplierSearch}
                    onChange={(event) => setSupplierSearch(event.target.value)}
                  />
                  <select name="supplierId" required defaultValue="">
                    <option value="">Selecione um fornecedor</option>
                    {suppliers
                      .filter((supplier) =>
                        `${supplier.name} ${supplier.id}`
                          .toLocaleLowerCase('pt-BR')
                          .includes(supplierSearch.toLocaleLowerCase('pt-BR')),
                      )
                      .map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name} · {supplier.id}
                        </option>
                      ))}
                  </select>
                </>
              )}
            </label>
            <label className="purchase-field">
              Valor total (R$) *
              <Input
                name="amountBrl"
                inputMode="decimal"
                placeholder="0,00"
                required
              />
              <small>Use vírgula para os centavos, por exemplo 12,50.</small>
            </label>
            <label className="purchase-field purchase-full">
              Descrição (opcional no contrato atual)
              <Input
                name="description"
                placeholder="Ex.: Licenças de software"
              />
            </label>
            <label className="purchase-field purchase-full">
              Justificativa de negócio (opcional no contrato atual)
              <textarea
                name="businessJustification"
                placeholder="Descreva a necessidade da compra"
              />
            </label>
          </form>
        </PurchaseModal>
      )}

      {detailsOpen && selected && (
        <PurchaseModal
          title={selected.id}
          subtitle="Detalhes do pedido e trilha de auditoria."
          onClose={() => setDetailsOpen(false)}
          wide
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                className="purchase-outline"
                onClick={() => setDetailsOpen(false)}
              >
                Fechar
              </Button>
              {canEditSelected && selected.status !== 'rejected' && (
                <Button
                  type="button"
                  variant="outline"
                  className="purchase-outline"
                  onClick={() => {
                    clearFeedback()
                    setDetailsOpen(false)
                    setEditing(true)
                  }}
                >
                  Alterar valor
                </Button>
              )}
              {selected.status === 'pending_approval' && canDecideSelected && (
                <Button
                  type="button"
                  className="purchase-primary"
                  onClick={() => {
                    clearFeedback()
                    setDetailsOpen(false)
                    setApproving(true)
                  }}
                >
                  {selected.requesterId === actorId
                    ? 'Demonstrar R02'
                    : 'Aprovar compra'}
                </Button>
              )}
            </>
          }
        >
          <div className="flex flex-wrap gap-2">
            <StatusBadge
              tone={purchaseStatusTones[selected.status]}
              label={statusLabel(selected.status)}
            />
            {reapprovalIds.has(selected.id) && (
              <StatusBadge tone="danger" label="R01 · Nova aprovação" />
            )}
          </div>
          <div className="purchase-detail-grid">
            <div>
              <small>Fornecedor</small>
              <strong>{supplierLabel(selected.supplierId)}</strong>
            </div>
            <div>
              <small>Solicitante</small>
              <strong>
                {actors.find((actor) => actor.id === selected.requesterId)
                  ?.name ?? selected.requesterId}
              </strong>
            </div>
            <div>
              <small>Valor total</small>
              <strong>{formatBrl(selected.amountCents)}</strong>
            </div>
            <div>
              <small>Data de criação</small>
              <strong>
                {selected.createdAt
                  ? new Date(selected.createdAt).toLocaleString('pt-BR')
                  : 'Não disponível'}
              </strong>
            </div>
          </div>
          <h3 className="purchase-section-title">Descrição</h3>
          <p className="purchase-detail-description">
            {selected.description || 'Não informada'}
          </p>
          <h3 className="purchase-section-title">Justificativa de negócio</h3>
          <p className="purchase-detail-description">
            {selected.businessJustification || 'Não informada'}
          </p>
          <h3 className="purchase-section-title">Aprovação</h3>
          {reapprovalIds.has(selected.id) ? (
            <p className="purchase-message warn">
              <AlertTriangle size={17} /> R01 · Nova aprovação necessária após
              alteração de valor.
            </p>
          ) : selected.status === 'approved' ? (
            <p className="purchase-message">
              <CheckCircle2 size={17} /> Aprovação vigente; consulte o histórico
              abaixo.
            </p>
          ) : (
            <p className="purchase-message">
              <Clock3 size={17} />{' '}
              {selected.status === 'rejected'
                ? 'Solicitação rejeitada no fluxo demonstrativo.'
                : 'Aguardando aprovação por outro usuário.'}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              className="purchase-info"
              onClick={() => {
                setDetailsOpen(false)
                setExplanation('R01')
              }}
            >
              Entenda a R01
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="purchase-info"
              onClick={() => {
                setDetailsOpen(false)
                setExplanation('R02')
              }}
            >
              Entenda a R02
            </Button>
          </div>
          <h3 className="purchase-section-title">Histórico de eventos</h3>
          <div role="region" aria-label="Histórico da compra">
            {traceContent}
          </div>
          {isAuditor && (
            <p className="purchase-detail-description">
              Perfil auditor: somente consulta.
            </p>
          )}
        </PurchaseModal>
      )}

      {approving && selected && canDecideSelected && (
        <PurchaseModal
          title="Aprovar compra"
          subtitle={selected.id + ' · ' + formatBrl(selected.amountCents)}
          onClose={() => setApproving(false)}
          busy={saving}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                className="purchase-outline"
                onClick={() => {
                  setApproving(false)
                  setDetailsOpen(true)
                }}
                disabled={saving}
              >
                Voltar
              </Button>
              <Button
                type="button"
                className="purchase-primary"
                onClick={handleApprove}
                disabled={saving || traceLoading}
              >
                {saving
                  ? 'Processando…'
                  : selected.requesterId === actorId
                    ? 'Confirmar tentativa'
                    : 'Confirmar aprovação'}
              </Button>
            </>
          }
        >
          {decisionError && (
            <p role="alert" className="purchase-message error">
              {decisionError}
              {errorDetails && (
                <span>
                  Alerta:{' '}
                  <PurchaseTraceReference
                    to="/alertas?aba=todos&busca="
                    id={errorDetails.alertId}
                  />
                  {' · '}Evento:{' '}
                  <PurchaseTraceReference
                    to="/auditoria?fonte=api&busca="
                    id={errorDetails.auditEventId}
                  />
                </span>
              )}
            </p>
          )}
          <div className="purchase-detail-grid">
            <div>
              <small>Solicitante</small>
              <strong>
                {actors.find((actor) => actor.id === selected.requesterId)
                  ?.name ?? selected.requesterId}
              </strong>
            </div>
            <div>
              <small>Usuário atual</small>
              <strong>
                {activeActor?.name} ({actorId})
              </strong>
            </div>
          </div>
          {selected.requesterId === actorId && !decisionError ? (
            <p className="purchase-message warn">
              <AlertTriangle size={17} />
              <span>
                <strong>R02 · Segregação de funções.</strong> Confirmar a
                tentativa demonstrará o bloqueio no backend.
              </span>
            </p>
          ) : selected.requesterId !== actorId ? (
            <p className="purchase-message">
              <ShieldCheck size={17} />
              Confirme a aprovação do valor atual. A decisão ficará no
              histórico.
            </p>
          ) : null}
          <h3 className="purchase-section-title">
            Histórico, alertas e eventos
          </h3>
          <div role="region" aria-label="Histórico para análise">
            {traceContent}
          </div>
          {selected.requesterId !== actorId && (
            <div className="purchase-field">
              <label htmlFor="purchase-rejection">
                Motivo da rejeição (opcional no fluxo provisório)
              </label>
              <textarea
                id="purchase-rejection"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
              />
              <Button
                type="button"
                variant="destructive"
                className="purchase-danger"
                onClick={handleReject}
                disabled={saving}
              >
                Rejeitar solicitação (fluxo demonstrativo)
              </Button>
            </div>
          )}
        </PurchaseModal>
      )}

      {editing && selected && canEditSelected && (
        <PurchaseModal
          title="Alterar valor"
          subtitle={selected.id + ' · ' + selected.supplierId}
          onClose={() => setEditing(false)}
          busy={saving}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                className="purchase-outline"
                onClick={() => {
                  setEditing(false)
                  setDetailsOpen(true)
                }}
                disabled={saving}
              >
                Voltar
              </Button>
              <Button
                type="submit"
                form="purchase-edit-form"
                className="purchase-primary"
                disabled={saving}
              >
                Salvar alteração
              </Button>
            </>
          }
        >
          {editError && (
            <p role="alert" className="purchase-message error">
              {editError}
            </p>
          )}
          {selected.status === 'approved' && (
            <p className="purchase-message warn">
              <AlertTriangle size={17} />
              <span>
                <strong>R01 · Atenção.</strong> Alterar o valor invalidará a
                aprovação atual e exigirá outra.
              </span>
            </p>
          )}
          <form
            id="purchase-edit-form"
            onSubmit={handleAmountChange}
            className="purchase-form-grid"
          >
            <label className="purchase-field">
              Valor atual
              <Input value={formatBrl(selected.amountCents)} readOnly />
            </label>
            <label className="purchase-field">
              Novo valor (R$) *
              <Input
                name="amountBrl"
                inputMode="decimal"
                defaultValue={centsToBrlInput(selected.amountCents)}
                required
              />
            </label>
          </form>
        </PurchaseModal>
      )}

      {explanation && (
        <PurchaseModal
          title={'Política ' + explanation}
          subtitle="Regras de governança de compras."
          onClose={() => {
            setExplanation(null)
            setDetailsOpen(Boolean(selected))
          }}
          footer={
            <Button
              type="button"
              variant="outline"
              className="purchase-outline"
              onClick={() => {
                setExplanation(null)
                setDetailsOpen(Boolean(selected))
              }}
            >
              Voltar
            </Button>
          }
        >
          <p className="purchase-detail-description">
            {explanation === 'R01'
              ? 'Ao mudar o valor de uma compra aprovada, a aprovação anterior perde a validade e uma nova aprovação é exigida. O caso gera alerta e evento de auditoria.'
              : 'Uma tentativa de autoaprovação é bloqueada. A compra permanece pendente; alerta e evento são registrados antes da resposta de conflito.'}
          </p>
          {explanation === 'R02' && errorDetails && (
            <p className="purchase-message warn">
              Alerta {errorDetails.alertId}; evento {errorDetails.auditEventId}.
            </p>
          )}
        </PurchaseModal>
      )}
    </section>
  )
}

export { PurchasesPage }
