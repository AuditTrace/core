import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card'
import { centsToBrlInput, formatBrl, parseBrlToCents } from '../money.js'
import { PurchaseModal } from '../components/PurchaseModal.jsx'

async function requestPurchases(path = '', options) {
  let response
  try {
    response = await fetch(`/api/purchases${path}`, options)
  } catch {
    throw new Error('A API de compras não está disponível.')
  }
  let body
  try {
    body = await response.json()
  } catch {
    throw new Error('A API retornou uma resposta ilegível.')
  }
  if (!response.ok) {
    const error = new Error(
      typeof body?.error?.message === 'string'
        ? body.error.message
        : `Falha na API de compras (HTTP ${response.status}).`,
    )
    error.code = body?.error?.code
    error.details = body?.error?.details
    throw error
  }
  if (!body || !Object.hasOwn(body, 'data')) {
    throw new Error('A API retornou uma resposta inesperada.')
  }
  return body.data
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

function PurchasesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [purchases, setPurchases] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [errorDetails, setErrorDetails] = useState(null)
  const [message, setMessage] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(false)
  const [approving, setApproving] = useState(false)
  const [explanation, setExplanation] = useState(null)
  const [trace, setTrace] = useState(null)
  const [traceLoading, setTraceLoading] = useState(false)
  const [traceError, setTraceError] = useState('')
  const [actorId, setActorId] = useState('')
  const [actors, setActors] = useState([])
  const [actorsLoading, setActorsLoading] = useState(true)
  const [actorsError, setActorsError] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [historySnapshot, setHistorySnapshot] = useState({
    signature: '',
    entries: {},
    error: '',
  })
  const editButtonRef = useRef(null)
  const editDialogRef = useRef(null)
  const createFormRef = useRef(null)
  const query = searchParams.get('busca') ?? ''
  const requestedTab = searchParams.get('aba') ?? 'todos'
  const statusFilter = ['pendentes', 'aprovados', 'rejeitados'].includes(
    requestedTab,
  )
    ? requestedTab
    : 'todos'
  const requestedSort = searchParams.get('ordem') ?? 'recent'
  const sortBy = ['amount-asc', 'amount-desc'].includes(requestedSort)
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
        setActorId(result.find((actor) => actor.canRequest)?.id ?? '')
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
    if (!selectedId) return
    let active = true
    requestPurchases(`/${encodeURIComponent(selectedId)}/trace`)
      .then((result) => {
        if (active) setTrace(requireTrace(result))
      })
      .catch((cause) => {
        if (active) setTraceError(cause.message)
      })
      .finally(() => {
        if (active) setTraceLoading(false)
      })
    return () => {
      active = false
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
    try {
      setTrace(
        requireTrace(
          await requestPurchases(`/${encodeURIComponent(purchaseId)}/trace`),
        ),
      )
      setTraceError('')
    } catch (cause) {
      setTraceError(cause.message)
    }
  }

  useEffect(() => {
    if (!editing) return
    const dialog = editDialogRef.current
    const editButton = editButtonRef.current
    dialog?.querySelector('input')?.focus()
    function handleDialogKeyDown(event) {
      if (
        event.key === 'Escape' &&
        !dialog?.querySelector('button[type="submit"]')?.disabled
      ) {
        setEditing(false)
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const controls = [...dialog.querySelectorAll('input, button')].filter(
        (element) => !element.disabled,
      )
      const first = controls[0]
      const last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', handleDialogKeyDown)
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown)
      editButton?.focus()
    }
  }, [editing])

  const activeActor = actors.find((actor) => actor.id === actorId)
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
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR')
  const insertionOrder = new Map(
    purchases.map((purchase, index) => [purchase.id, index]),
  )
  const visiblePurchases = purchases
    .filter(
      (purchase) =>
        (statusFilter === 'todos' ||
          purchase.status ===
            {
              pendentes: 'pending_approval',
              aprovados: 'approved',
              rejeitados: 'rejected',
            }[statusFilter]) &&
        (!onlyMine || purchase.requesterId === actorId) &&
        [purchase.id, purchase.requesterId, purchase.supplierId].some((value) =>
          String(value ?? '')
            .toLocaleLowerCase('pt-BR')
            .includes(normalizedQuery),
        ),
    )
    .sort((first, second) => {
      if (sortBy === 'amount-asc') return first.amountCents - second.amountCents
      if (sortBy === 'amount-desc')
        return second.amountCents - first.amountCents
      if (isApprover && first.status !== second.status) {
        if (first.status === 'pending_approval') return -1
        if (second.status === 'pending_approval') return 1
      }
      return insertionOrder.get(second.id) - insertionOrder.get(first.id)
    })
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
        })),
        ...(trace.auditEvents ?? []).map((item) => ({
          id: item.id,
          type: 'Auditoria',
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
        <p className="text-muted-foreground">
          Nenhum registro de aprovação, alerta ou auditoria disponível.
        </p>
      )}
      {trace && (trace.alerts === null || trace.auditEvents === null) && (
        <p className="text-muted-foreground">
          Parte da rastreabilidade depende da integração com os módulos
          externos.
        </p>
      )}
      <ol className="space-y-2">
        {timeline.map((item) => (
          <li
            key={`${item.type}-${item.id}`}
            className={`rounded-md border p-3 ${item.invalidated ? 'border-destructive/50' : ''}`}
          >
            <strong>{item.type}</strong> · {item.id}
            <p>{item.detail}</p>
            {item.at && (
              <time dateTime={item.at}>
                {new Date(item.at).toLocaleString('pt-BR')}
              </time>
            )}
          </li>
        ))}
      </ol>
    </>
  )

  function selectPurchase(purchaseId, openAnalysis = false) {
    const changed = purchaseId !== selectedId
    setSelectedId(purchaseId)
    setApproving(openAnalysis)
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId: actorId,
          supplierId: fields.get('supplierId'),
          amountCents: parseBrlToCents(fields.get('amountBrl')),
          description: fields.get('description'),
          businessJustification: fields.get('businessJustification'),
        }),
      })
      setPurchases((current) => [...current, purchase])
      setSelectedId(purchase.id)
      setMessage('Compra cadastrada.')
      form.reset()
    } catch (cause) {
      setError(cause.message)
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actorId }),
        },
      )
      updatePurchase(result.purchase)
      setMessage('Compra aprovada.')
      setApproving(false)
      await refreshTrace(selected.id)
    } catch (cause) {
      setError(cause.message)
      if (cause.code === 'SELF_APPROVAL_FORBIDDEN') {
        setErrorDetails(cause.details)
        setApproving(false)
        setExplanation('R02')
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorId,
            amountCents: parseBrlToCents(fields.get('amountBrl')),
          }),
        },
      )
      updatePurchase(result.purchase)
      setEditing(false)
      await refreshTrace(selected.id)
      if (result.invalidatedApproval) setExplanation('R01')
      setMessage(
        result.invalidatedApproval
          ? 'Valor alterado. A aprovação anterior foi invalidada; uma nova aprovação é necessária.'
          : 'Valor atualizado.',
      )
    } catch (cause) {
      setError(cause.message)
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actorId, reason: rejectionReason }),
        },
      )
      updatePurchase(result.purchase)
      setApproving(false)
      setRejectionReason('')
      setMessage(
        'Compra rejeitada. A decisão foi registrada na auditoria demonstrativa.',
      )
      await refreshTrace(selected.id)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Gestão de compras
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Compras</h1>
        <p className="text-sm text-muted-foreground">
          Cadastre e acompanhe solicitações. A identidade usada aqui é
          demonstrativa, sem autenticação ou autorização real.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Ator ativo nesta demonstração</CardTitle>
          <CardDescription>
            A troca vale somente para Compras. Não altera a identidade global
            nem autentica o usuário.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <label className="grid max-w-xl gap-1 text-sm">
            Alternar ator demonstrativo
            <select
              className="min-w-0 w-full rounded-md border p-2"
              value={actorId}
              onChange={(event) => {
                setActorId(event.target.value)
                setApproving(false)
                setEditing(false)
                setExplanation(null)
                setRejectionReason('')
                setOnlyMine(false)
                clearFeedback()
              }}
              disabled={actorsLoading || saving || !actors.length}
            >
              {actors.map((actor) => (
                <option key={actor.id} value={actor.id}>
                  {actor.name} · {actor.id} ·{' '}
                  {demoRoleLabels[actor.role] ?? actor.role}
                </option>
              ))}
            </select>
          </label>
          {actorsLoading && (
            <p role="status">Carregando atores demonstrativos…</p>
          )}
          {actorsError && <p role="alert">{actorsError}</p>}
          {activeActor && (
            <p className="text-sm text-muted-foreground">
              {demoRoleLabels[activeActor.role]}. Os pedidos e registros
              permanecem na sessão ao alternar.
            </p>
          )}
        </CardContent>
      </Card>

      {activeActor && (
        <Card className={isApprover ? 'border-primary/50' : undefined}>
          <CardHeader>
            <CardTitle>
              {isAuditor
                ? 'Consulta de governança de compras'
                : isApprover
                  ? 'Central de aprovações'
                  : 'Minhas solicitações'}
            </CardTitle>
            <CardDescription>
              {isAuditor
                ? 'Consulte decisões vigentes e invalidadas, alertas e eventos do pedido selecionado. Este perfil não pode modificar compras.'
                : isApprover
                  ? 'Analise primeiro as solicitações pendentes. A decisão é registrada em nome do ator demonstrativo ativo.'
                  : 'Cadastre uma solicitação, acompanhe o estado e consulte o histórico de decisões.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {isApprover && (
              <Button
                type="button"
                onClick={() => updateSearchParam('aba', 'pendentes', 'todos')}
              >
                Ver solicitações pendentes ({pendingCount})
              </Button>
            )}
            {activeActor.canRequest && (
              <>
                <Button
                  type="button"
                  onClick={() => {
                    createFormRef.current?.scrollIntoView({
                      behavior: 'smooth',
                    })
                    createFormRef.current?.querySelector('input')?.focus()
                  }}
                >
                  Nova solicitação
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  aria-pressed={onlyMine}
                  onClick={() => setOnlyMine((current) => !current)}
                >
                  {onlyMine
                    ? 'Mostrar todas as compras'
                    : 'Minhas solicitações'}
                </Button>
              </>
            )}
            {isAuditor && (
              <p className="text-sm text-muted-foreground">
                Selecione uma compra para examinar sua linha do tempo. Os
                registros exibidos pertencem somente à feature de Compras.
              </p>
            )}
            {activeActor.role === 'requester_approver' && (
              <p className="text-sm text-muted-foreground">
                Aprovações de terceiros são permitidas nesta demonstração.
                Tentar aprovar uma solicitação própria aciona a R02 no backend.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Indicadores de compras"
      >
        {[
          [
            isApprover ? 'Aguardando análise' : 'Total',
            isApprover ? pendingCount : purchases.length,
          ],
          [
            isApprover ? 'Aprovadas' : 'Pendentes',
            isApprover ? approvedCount : pendingCount,
          ],
          [
            isApprover ? 'Necessitam de reaprovação' : 'Aprovadas',
            isApprover
              ? historyLoading || historyError
                ? '—'
                : reapprovalIds.size
              : approvedCount,
          ],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="text-2xl font-semibold">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {isApprover && historyError && (
        <p role="alert" className="text-sm text-destructive">
          {historyError} O indicador de reaprovação está indisponível.
        </p>
      )}

      {activeActor?.canRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Nova solicitação de compra</CardTitle>
            <CardDescription>
              O solicitante é o ator demonstrativo ativo. Informe o fornecedor e
              o valor em reais.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              ref={createFormRef}
              key={actorId}
              onSubmit={handleCreate}
              className="grid max-w-xl gap-3"
            >
              <p className="text-sm">
                Solicitante: {activeActor.name} ({activeActor.id})
              </p>
              <label className="grid gap-1 text-sm">
                ID do fornecedor
                <input
                  className="rounded-md border p-2"
                  name="supplierId"
                  placeholder="SUP-001"
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Valor (R$)
                <input
                  className="rounded-md border p-2"
                  name="amountBrl"
                  type="text"
                  inputMode="decimal"
                  placeholder="125,00"
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Descrição (opcional no contrato atual)
                <input className="rounded-md border p-2" name="description" />
              </label>
              <label className="grid gap-1 text-sm">
                Justificativa comercial (opcional no contrato atual)
                <textarea
                  className="rounded-md border p-2"
                  name="businessJustification"
                  rows={3}
                />
              </label>
              <p className="text-sm text-muted-foreground">
                SUP-001 é um ID de fornecedor de exemplo. A prévia usa dados em
                memória, sem consultar o Supabase.
              </p>
              <Button type="submit" disabled={loading || saving}>
                {saving ? 'Aguarde…' : 'Cadastrar compra'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive p-3 text-destructive"
        >
          {error}
          {errorDetails && (
            <span className="mt-1 block text-sm">
              Alerta: {errorDetails.alertId}; evento de auditoria:{' '}
              {errorDetails.auditEventId}.
            </span>
          )}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-md border p-3">
          {message}
        </p>
      )}
      {loading && <p role="status">Carregando compras…</p>}

      <Card>
        <CardHeader>
          <CardTitle>
            {isApprover ? 'Solicitações para análise' : 'Solicitações'}
          </CardTitle>
          <CardDescription>
            {isApprover
              ? 'Pendências aparecem primeiro na ordenação por cadastro. Abra a análise para decidir com o histórico disponível.'
              : 'Consulte e filtre os pedidos cadastrados nesta demonstração.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div
            aria-label="Situação das compras"
            className="flex flex-wrap gap-2 border-b pb-4"
          >
            {[
              ['todos', 'Todos os pedidos'],
              ['pendentes', 'Pendentes'],
              ['aprovados', 'Aprovados'],
              ['rejeitados', 'Rejeitados'],
            ].map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={statusFilter === value ? 'default' : 'ghost'}
                aria-current={statusFilter === value ? 'page' : undefined}
                onClick={() => updateSearchParam('aba', value, 'todos')}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Buscar ID, fornecedor ou solicitante
              <input
                className="rounded-md border p-2"
                value={query}
                onChange={(event) =>
                  updateSearchParam('busca', event.target.value, '')
                }
              />
            </label>
            <label className="grid gap-1 text-sm">
              Ordenar
              <select
                className="rounded-md border p-2"
                value={sortBy}
                onChange={(event) =>
                  updateSearchParam('ordem', event.target.value, 'recent')
                }
              >
                <option value="recent">Cadastro mais recente</option>
                <option value="amount-asc">Menor valor</option>
                <option value="amount-desc">Maior valor</option>
              </select>
            </label>
          </div>

          {!loading && visiblePurchases.length === 0 && (
            <p
              role="status"
              className="rounded-md border border-dashed p-6 text-sm text-muted-foreground"
            >
              Nenhuma compra corresponde à consulta atual.
            </p>
          )}
          <ul className="grid gap-3 md:grid-cols-2">
            {visiblePurchases.map((purchase) => (
              <li key={purchase.id}>
                <button
                  type="button"
                  aria-pressed={selectedId === purchase.id}
                  onClick={() => selectPurchase(purchase.id)}
                  disabled={saving}
                  className="w-full space-y-1 rounded-lg border bg-background p-4 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-pressed:border-primary"
                >
                  <span className="block font-medium">{purchase.id}</span>
                  <span className="block">
                    ID do fornecedor: {purchase.supplierId}
                  </span>
                  <span className="block">
                    Valor: {formatBrl(purchase.amountCents)}
                  </span>
                  <span className="block text-sm">
                    {statusLabel(purchase.status)}
                  </span>
                  {purchase.status === 'pending_approval' &&
                    reapprovalIds.has(purchase.id) && (
                      <span className="block font-medium text-destructive">
                        R01 · nova aprovação necessária
                      </span>
                    )}
                </button>
                {isApprover && purchase.status === 'pending_approval' && (
                  <Button
                    type="button"
                    className="mt-2 w-full"
                    variant="outline"
                    onClick={() => selectPurchase(purchase.id, true)}
                    disabled={saving}
                  >
                    {purchase.requesterId === actorId
                      ? 'Demonstrar bloqueio R02'
                      : 'Analisar solicitação'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {selected && (
        <Card role="region" aria-label="Detalhes da compra">
          <CardHeader>
            <CardTitle>Detalhes da compra</CardTitle>
            <CardDescription>Pedido {selected.id}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>ID: {selected.id}</p>
            <p>ID do solicitante: {selected.requesterId}</p>
            <p>ID do fornecedor: {selected.supplierId}</p>
            <p>Valor: {formatBrl(selected.amountCents)}</p>
            {selected.description && <p>Descrição: {selected.description}</p>}
            {selected.businessJustification && (
              <p>Justificativa: {selected.businessJustification}</p>
            )}
            <p>Situação: {statusLabel(selected.status)}</p>
            {canEditSelected && (
              <Button
                ref={editButtonRef}
                type="button"
                variant="outline"
                onClick={() => setEditing(true)}
                disabled={saving || selected.status === 'rejected'}
              >
                Editar valor
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setExplanation('R01')}
            >
              Entenda a R01
            </Button>
            {selected.status === 'pending_approval' && canDecideSelected && (
              <div className="grid max-w-sm gap-2">
                <p>
                  Decisão como {activeActor.name} ({actorId})
                </p>
                <Button
                  type="button"
                  onClick={() => setApproving(true)}
                  disabled={saving}
                >
                  Revisar aprovação
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setExplanation('R02')}
                >
                  Entenda a R02
                </Button>
              </div>
            )}
            {selected.status === 'pending_approval' &&
              activeActor &&
              !canDecideSelected && (
                <p className="text-muted-foreground">
                  Este perfil não possui permissão demonstrativa para aprovar ou
                  rejeitar. A API também valida essa restrição.
                </p>
              )}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-semibold">Histórico e linha do tempo</h3>
              {traceContent}
            </div>
          </CardContent>
        </Card>
      )}

      {approving && selected && (
        <PurchaseModal
          title="Analisar solicitação"
          onClose={() => setApproving(false)}
          busy={saving}
        >
          <div className="space-y-2 text-sm">
            <p>Pedido: {selected.id}</p>
            <p>Solicitante: {selected.requesterId}</p>
            <p>Fornecedor: {selected.supplierId}</p>
            <p>Descrição: {selected.description || 'Não informada'}</p>
            <p>
              Justificativa comercial:{' '}
              {selected.businessJustification || 'Não informada'}
            </p>
            <p className="font-semibold">
              Valor solicitado: {formatBrl(selected.amountCents)}
            </p>
            <p>Estado: {statusLabel(selected.status)}</p>
            <p>
              Decisão por: {activeActor.name} ({actorId}), ator demonstrativo.
            </p>
          </div>
          <section
            aria-label="Histórico para análise"
            className="my-4 max-h-48 space-y-2 overflow-y-auto border-y py-3 text-sm"
          >
            <h3 className="font-semibold">Histórico, alertas e eventos</h3>
            {traceContent}
          </section>
          {actorId === selected.requesterId && (
            <p role="alert" className="mb-4 text-destructive">
              R02: o solicitante não pode aprovar a própria compra. A tentativa
              será registrada.
            </p>
          )}
          <Button
            type="button"
            onClick={handleApprove}
            disabled={saving || traceLoading}
          >
            {saving ? 'Processando…' : 'Aprovar solicitação'}
          </Button>
          {actorId !== selected.requesterId && (
            <>
              <label className="mt-4 grid gap-1 text-sm">
                Motivo da rejeição (opcional no fluxo provisório)
                <textarea
                  className="rounded-md border p-2"
                  rows={3}
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                onClick={handleReject}
                disabled={saving}
              >
                Rejeitar solicitação (fluxo demonstrativo)
              </Button>
            </>
          )}
        </PurchaseModal>
      )}

      {explanation && (
        <PurchaseModal
          title={`Política ${explanation}`}
          onClose={() => setExplanation(null)}
        >
          <p>
            {explanation === 'R01'
              ? 'Ao mudar o valor de uma compra aprovada, a aprovação anterior perde a validade e uma nova aprovação é exigida. O caso gera alerta e evento de auditoria.'
              : 'Uma tentativa de autoaprovação é bloqueada. A compra permanece pendente; alerta e evento são registrados antes da resposta de conflito.'}
          </p>
          {explanation === 'R02' && errorDetails && (
            <p className="mt-3 text-sm">
              Alerta {errorDetails.alertId}; evento {errorDetails.auditEventId}.
            </p>
          )}
        </PurchaseModal>
      )}

      {editing && selected && (
        <div
          ref={editDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-purchase-title"
          className="fixed inset-0 z-10 grid place-items-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleAmountChange}
            className="grid w-full max-w-md gap-3 rounded-lg bg-card p-6 shadow-xl"
          >
            <h2 id="edit-purchase-title" className="text-lg font-semibold">
              Editar valor da compra
            </h2>
            <label className="grid gap-1 text-sm">
              Novo valor (R$)
              <input
                className="rounded-md border p-2"
                name="amountBrl"
                type="text"
                inputMode="decimal"
                defaultValue={centsToBrlInput(selected.amountCents)}
                required
              />
            </label>
            <p className="text-sm">
              Alteração por {activeActor?.name} ({actorId}), ator demonstrativo
              ativo.
            </p>
            <p className="text-sm text-muted-foreground">
              Se a compra já foi aprovada, mudar o valor invalida a aprovação e
              exige outra.
            </p>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                Salvar valor
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => setEditing(false)}
                variant="outline"
              >
                Cancelar
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

export { PurchasesPage }
