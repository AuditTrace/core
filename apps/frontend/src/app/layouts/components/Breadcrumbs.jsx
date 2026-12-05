import { ChevronRight } from 'lucide-react'
import { useLocation } from 'react-router'
import { getRouteInfo } from '@/app/layouts/navigation'
import { cn } from '@/lib/utils'

function Breadcrumbs({ className }) {
  const { pathname } = useLocation()
  const { groupLabel, label, to } = getRouteInfo(
    pathname.toLowerCase().replace(/\/+$/, ''),
  )

  if (!to) return null

  return (
    <nav aria-label="Trilha de navegação" className={cn('min-w-0', className)}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-4">
        {groupLabel && (
          <li className="flex items-center gap-1.5 text-text-secondary">
            {groupLabel}
            <ChevronRight aria-hidden="true" className="size-3 opacity-70" />
          </li>
        )}
        <li aria-current="page" className="font-semibold text-text-primary">
          {label}
        </li>
      </ol>
    </nav>
  )
}

export { Breadcrumbs }
