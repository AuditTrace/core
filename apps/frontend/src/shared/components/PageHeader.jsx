import { cn } from '@/lib/utils'

function PageHeader({ title, description, actions, className }) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight text-text-primary sm:text-[2rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-text-secondary">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:max-w-[45%] sm:shrink-0 sm:justify-end">
          {actions}
        </div>
      )}
    </header>
  )
}

export { PageHeader }
