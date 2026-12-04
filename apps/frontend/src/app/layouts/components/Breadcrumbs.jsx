import { ChevronRight } from 'lucide-react'
import { useLocation } from 'react-router'
import { getRouteInfo } from '@/app/layouts/navigation'
import { cn } from '@/lib/utils'

function Breadcrumbs({ className }) {
  const { pathname } = useLocation()
  const { groupLabel, label, to } = getRouteInfo(pathname)

  if (!to) return null

  return (
    <nav aria-label="Trilha de navegação" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-2 text-sm">
        {groupLabel && (
          <li className="hidden shrink-0 text-text-secondary sm:block">
            {groupLabel}
          </li>
        )}
        {groupLabel && (
          <li
            aria-hidden="true"
            className="hidden text-text-secondary/60 sm:block"
          >
            <ChevronRight className="size-4" />
          </li>
        )}
        <li
          aria-current="page"
          className="truncate font-medium text-text-primary"
        >
          {label}
        </li>
      </ol>
    </nav>
  )
}

export { Breadcrumbs }
