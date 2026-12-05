import { cn } from '@/lib/utils'

function BrandLogo({ className, symbolClassName, subtitle, ...props }) {
  return (
    <span
      data-slot="brand-logo"
      className={cn('inline-flex items-center gap-2 sm:gap-2.5', className)}
      {...props}
    >
      <img
        src={`${import.meta.env.BASE_URL}brand/audittrace-symbol.svg`}
        alt=""
        aria-hidden="true"
        className={cn(
          'size-8 shrink-0 object-contain sm:size-10',
          symbolClassName,
        )}
      />
      <span className="font-heading text-lg leading-none font-extrabold tracking-tight text-primary-deep sm:text-xl">
        AuditTrace
      </span>
      {subtitle && (
        <span className="ml-1 hidden border-l pl-5 text-sm whitespace-nowrap text-text-secondary md:inline">
          {subtitle}
        </span>
      )}
    </span>
  )
}

export { BrandLogo }
