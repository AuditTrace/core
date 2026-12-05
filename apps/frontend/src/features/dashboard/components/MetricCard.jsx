import { Link } from 'react-router'
import { Card, CardContent } from '@/shared/components/ui/card'

function MetricCard({ label, value, hint, icon: Icon, to, children }) {
  return (
    <Card className="group gap-0 overflow-hidden border-border/80 py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-within:border-primary/35 focus-within:shadow-md active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none">
      <Link
        to={to}
        className="flex flex-1 rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <CardContent className="flex min-h-36 min-w-0 flex-1 flex-col gap-2 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-secondary">{label}</p>
              <p className="mt-3 font-heading text-3xl font-bold tracking-tight text-primary tabular-nums">
                {value}
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transition-none">
              <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="text-xs break-words text-text-secondary">{hint}</p>
          {children}
        </CardContent>
      </Link>
    </Card>
  )
}

export { MetricCard }
