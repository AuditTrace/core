import { ChevronRight } from 'lucide-react'
import { useLocation } from 'react-router'
import { getRouteInfo } from '@/app/layouts/navigation'

function Breadcrumbs() {
  const { pathname } = useLocation()
  const { groupLabel, label } = getRouteInfo(pathname)

  return (
    <nav aria-label="Trilha de navegação" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2 text-sm">
        {groupLabel && (
          <li className="hidden shrink-0 text-text-secondary sm:block">
            {groupLabel}
          </li>
        )}
        {groupLabel && (
          <li aria-hidden="true" className="hidden text-border sm:block">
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
