import { useEffect, useRef } from 'react'
import { Button } from '@/shared/components/ui/button'

export function PurchaseModal({ title, onClose, children, busy = false }) {
  const panelRef = useRef(null)

  useEffect(() => {
    const panel = panelRef.current
    const returnFocus = document.activeElement
    panel?.querySelector('button, input, textarea')?.focus()
    return () => returnFocus?.focus?.()
  }, [])

  useEffect(() => {
    const panel = panelRef.current
    function onKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose()
      if (event.key !== 'Tab' || !panel) return
      const controls = [
        ...panel.querySelectorAll('button, input, textarea'),
      ].filter((item) => !item.disabled)
      if (!controls.length) return
      if (event.shiftKey && document.activeElement === controls[0]) {
        event.preventDefault()
        controls.at(-1).focus()
      } else if (
        !event.shiftKey &&
        document.activeElement === controls.at(-1)
      ) {
        event.preventDefault()
        controls[0].focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [busy, onClose])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-card p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar modal"
          >
            Fechar
          </Button>
        </div>
        {children}
      </div>
    </div>
  )
}
