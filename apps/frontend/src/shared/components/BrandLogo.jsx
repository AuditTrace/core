import { cn } from '@/lib/utils'

function BrandLogo({ className, symbolClassName, ...props }) {
  return (
    <span
      data-slot="brand-logo"
      className={cn('inline-flex items-center gap-2.5', className)}
      {...props}
    >
      <img
        src="/brand/audittrace-symbol.svg"
        alt=""
        aria-hidden="true"
        className={cn('size-10 shrink-0 object-contain', symbolClassName)}
      />
      <span className="font-heading text-xl leading-none font-extrabold tracking-tight text-primary-deep">
        AuditTrace
      </span>
    </span>
  )
}

export { BrandLogo }
