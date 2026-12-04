import { useRef } from 'react'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

export function PurchaseModal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  busy = false,
  wide = false,
}) {
  const returnFocusRef = useRef(document.activeElement)

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className={`purchase-dialog ${wide ? 'purchase-dialog-wide' : ''}`}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocusRef.current?.focus?.()
        }}
      >
        <DialogHeader className="purchase-dialog-head">
          <div>
            <DialogTitle>{title}</DialogTitle>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar modal"
          >
            ×
          </Button>
        </DialogHeader>
        <div className="purchase-dialog-body">{children}</div>
        {footer && <div className="purchase-dialog-foot">{footer}</div>}
      </DialogContent>
    </Dialog>
  )
}
