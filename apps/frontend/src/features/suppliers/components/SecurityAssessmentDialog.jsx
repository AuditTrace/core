import { useRef, useState } from 'react'
import {
  buildAssessmentDates,
  dateInputValue,
} from '@/features/suppliers/lib/assessment-dates'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui'
import { demoActors } from '@/shared/mocks/demoActors'
import { useIdentityStore } from '@/shared/stores/identityStore'

const criteria = [
  {
    key: 'informationSecurityPolicy',
    label: 'Política de segurança da informação',
    control: 'A.5.1',
  },
  { key: 'accessControl', label: 'Controle de acesso', control: 'A.5.15' },
  {
    key: 'incidentManagement',
    label: 'Gestão e comunicação de incidentes',
    control: 'A.5.24',
  },
  {
    key: 'supplierChainSecurity',
    label: 'Segurança da cadeia de fornecimento',
    control: 'A.5.21',
  },
  {
    key: 'vulnerabilityManagement',
    label: 'Gestão de vulnerabilidades técnicas',
    control: 'A.8.8',
  },
]

function SecurityAssessmentDialog({
  supplier,
  onClose,
  onSave,
  pending,
  errorMessage,
}) {
  const activeActorId = useIdentityStore((state) => state.selectedActorId)
  const [assessor] = useState(() =>
    demoActors.find(({ id }) => id === activeActorId),
  )
  const identityChanged = activeActorId !== assessor.id
  const returnFocusRef = useRef(document.activeElement)
  const [openedAt] = useState(() => new Date())
  const today = dateInputValue(openedAt)
  const [form, setForm] = useState(() => {
    const expiry = new Date(openedAt)
    expiry.setFullYear(expiry.getFullYear() + 1)
    return {
      assessedAt: today,
      expiresAt: dateInputValue(expiry),
      criteria: Object.fromEntries(criteria.map(({ key }) => [key, false])),
    }
  })

  function updateDate(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  function updateCriterion(event) {
    setForm((current) => ({
      ...current,
      criteria: {
        ...current.criteria,
        [event.target.name]: event.target.checked,
      },
    }))
  }

  function submit(event) {
    event.preventDefault()
    if (
      pending ||
      useIdentityStore.getState().selectedActorId !== assessor.id
    ) {
      return
    }
    const now = new Date()
    onSave({
      ...form,
      ...buildAssessmentDates(form.assessedAt, form.expiresAt, now),
      assessorId: assessor.id,
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocusRef.current?.focus()
        }}
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault()
        }}
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>Avaliação de segurança</DialogTitle>
          <DialogDescription>{supplier.name}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <p className="text-sm text-muted-foreground">
            Avaliador demonstrativo{' '}
            <strong className="text-foreground">{assessor.name}</strong>
            {' · '}
            {assessor.role}
          </p>
          {(identityChanged || errorMessage) && (
            <p role="alert" className="text-sm text-destructive">
              {identityChanged
                ? 'A identidade ativa mudou. Feche e reabra a avaliação para continuar com a nova identidade.'
                : errorMessage}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">
              Data da avaliação
              <input
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                name="assessedAt"
                onChange={updateDate}
                max={today}
                required
                type="date"
                value={form.assessedAt}
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              Válida até
              <input
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                name="expiresAt"
                onChange={updateDate}
                required
                type="date"
                value={form.expiresAt}
              />
            </label>
          </div>
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-semibold">
              Critérios orientativos (ISO/IEC 27001:2022)
            </legend>
            {criteria.map(({ key, label, control }) => (
              <label
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm"
                key={key}
              >
                <input
                  checked={form.criteria[key]}
                  className="mt-0.5 size-4 accent-primary"
                  name={key}
                  onChange={updateCriterion}
                  type="checkbox"
                />
                <span className="flex-1">{label}</span>
                <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {control}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs leading-relaxed text-muted-foreground">
            A pontuação considera cada critério marcado como atendido. É uma
            triagem didática e não representa auditoria ou certificação.
          </p>
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              disabled={pending}
              onClick={onClose}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
            <Button disabled={pending || identityChanged} type="submit">
              {pending ? 'Registrando…' : 'Registrar avaliação'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export { SecurityAssessmentDialog }
