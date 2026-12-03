import { useState } from 'react'
import { Bell, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { demoAlertSummaries } from '@/app/layouts/data/demoAlertSummaries'
import { EmptyState } from '@/shared/components/EmptyState'
import { RiskBadge } from '@/shared/components/RiskBadge'
import { Button } from '@/shared/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/components/ui/popover'

function NotificationsPopover() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notificações"
          className="relative"
        >
          <Bell aria-hidden="true" className="size-[18px]" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        aria-labelledby="notifications-title"
        className="w-[min(24rem,calc(100vw-2rem))] origin-[var(--radix-popover-content-transform-origin)] overflow-hidden p-0 transition-[opacity,transform] duration-150 data-[state=closed]:scale-95 data-[state=closed]:opacity-0 data-[state=open]:scale-100 data-[state=open]:opacity-100 motion-reduce:transition-none"
      >
        <div className="flex items-center justify-between border-b px-4 py-3.5">
          <h2
            id="notifications-title"
            className="font-heading text-sm font-bold text-text-primary"
          >
            Notificações
          </h2>
          <span className="text-xs text-text-secondary">Recentes</span>
        </div>

        {demoAlertSummaries.length > 0 ? (
          <ul
            aria-label="Alertas recentes"
            className="max-h-[min(60vh,24rem)] divide-y overflow-y-auto"
          >
            {demoAlertSummaries.map((alert) => (
              <li key={alert.id}>
                <article className="space-y-1.5 px-4 py-3 transition-colors hover:bg-canvas">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-[11px] font-semibold tracking-wide text-text-secondary">
                      {alert.id} <span aria-hidden="true">·</span>{' '}
                      {alert.ruleCode}
                    </span>
                    <time className="shrink-0 text-[11px] text-text-secondary">
                      {alert.time}
                    </time>
                  </div>
                  <p className="text-sm leading-snug font-medium text-text-primary">
                    {alert.title}
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-text-secondary">
                      Ocorrência {alert.entityId}
                    </span>
                    <RiskBadge label={alert.severity} tone={alert.severity} />
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Bell}
            title="Nenhuma notificação"
            description="Não há alertas recentes para exibir."
            className="min-h-0 rounded-none border-0 py-8"
          />
        )}

        <div className="border-t p-2">
          <Link
            to="/alertas"
            onClick={() => setIsOpen(false)}
            className="flex min-h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none"
          >
            Ver todos os alertas
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { NotificationsPopover }
