import { useState } from 'react'
import { RiskBadge } from '@/shared/components'
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui'
import { DECISION_LABELS, SEVERITY_LABELS } from '../utils/alertPresentation'

function AlertReviewDialog({
  alert,
  actorId,
  open,
  submitting,
  errorMessage,
  onOpenChange,
  onSubmitReview,
}) {
  const [decision, setDecision] = useState('acknowledged')
  const [justification, setJustification] = useState('')
  const [validationError, setValidationError] = useState('')

  function handleOpenChange(nextOpen) {
    if (!nextOpen) {
      setDecision('acknowledged')
      setJustification('')
      setValidationError('')
    }
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!justification.trim()) {
      setValidationError(
        'Informe uma justificativa para registrar a revisão do alerta.',
      )
      return
    }

    setValidationError('')
    await onSubmitReview({
      alertId: alert.id,
      actorId,
      decision,
      justification: justification.trim(),
    })
  }

  if (!alert) {
    return null
  }

  const displayedError = validationError || errorMessage

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {alert.id}
            </Badge>
            <Badge variant="secondary">{alert.policyCode}</Badge>
            <RiskBadge
              label={SEVERITY_LABELS[alert.severity] ?? alert.severity}
              tone={alert.severity}
            />
          </div>
          <DialogTitle className="mt-2">
            Registrar revisão de alerta
          </DialogTitle>
          <DialogDescription>{alert.title}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border bg-surface-subtle px-3 py-2 text-xs text-text-secondary">
            Ator simulado selecionado:{' '}
            <strong className="font-mono text-text-primary">{actorId}</strong>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="alert-review-decision"
              className="block text-sm font-medium text-text-primary"
            >
              Decisão
            </label>
            <Select value={decision} onValueChange={setDecision}>
              <SelectTrigger id="alert-review-decision">
                <SelectValue placeholder="Selecione uma decisão" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DECISION_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="alert-review-justification"
              className="block text-sm font-medium text-text-primary"
            >
              Justificativa
            </label>
            <textarea
              id="alert-review-justification"
              rows={4}
              value={justification}
              onChange={(event) => {
                setJustification(event.target.value)
                if (validationError) setValidationError('')
              }}
              placeholder="Descreva a análise das evidências e o motivo da decisão..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-text-primary shadow-xs placeholder:text-text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
          </div>

          {displayedError && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {displayedError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Registrando...' : 'Confirmar revisão'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export { AlertReviewDialog }
