import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { Card } from '@/shared/components/ui/card'

const iconTones = {
  brand: 'bg-primary-soft text-primary',
  success: 'bg-risk-low-bg text-risk-low',
  warning: 'bg-risk-moderate-bg text-risk-moderate',
  danger: 'bg-risk-critical-bg text-risk-critical',
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
  to,
  children,
}) {
  const Content = to ? Link : 'div'

  return (
    <Card
      data-slot="metric-card"
      className={cn(
        'group min-w-0 gap-0 border-border/80 p-0 shadow-sm',
        to &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none',
      )}
    >
      <Content
        to={to}
        className={cn(
          'flex min-h-28 min-w-0 flex-1 flex-col gap-2 rounded-xl p-4 min-[390px]:max-sm:p-3 sm:min-h-36 sm:p-6',
          to &&
            'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        )}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 sm:gap-x-3">
          <p className="flex items-center text-xs leading-4 font-medium text-text-secondary min-[390px]:max-sm:min-h-8 sm:text-sm sm:leading-5">
            {label}
          </p>
          <span
            className={cn(
              'row-span-2 grid size-8 place-items-center rounded-lg sm:size-10 sm:rounded-xl',
              iconTones[tone],
              to &&
                'transition-colors group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transition-none',
            )}
          >
            <Icon
              aria-hidden="true"
              className="size-4 sm:size-5"
              strokeWidth={1.8}
            />
          </span>
          <p className="mt-1 font-heading text-2xl leading-none font-bold tracking-tight text-primary tabular-nums sm:mt-3 sm:text-3xl">
            {value}
          </p>
        </div>
        {hint && (
          <p className="text-xs leading-4 text-text-secondary">{hint}</p>
        )}
        {children}
      </Content>
    </Card>
  )
}

export { MetricCard }
