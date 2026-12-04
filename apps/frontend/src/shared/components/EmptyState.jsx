import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TraceMascot } from '@/shared/components/TraceMascot'

function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  mascotVariant,
  mascotAlt = '',
}) {
  return (
    <section
      className={cn(
        'flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed bg-surface px-6 py-10 text-center',
        className,
      )}
    >
      {mascotVariant ? (
        <TraceMascot
          variant={mascotVariant}
          alt={mascotAlt}
          size={88}
          className="mb-3"
        />
      ) : (
        <span className="mb-4 grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      )}
      <h2 className="font-heading text-base font-semibold text-text-primary">
        {title}
      </h2>
      {description && (
        <p className="mt-1 max-w-md text-sm text-text-secondary">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </section>
  )
}

export { EmptyState }
