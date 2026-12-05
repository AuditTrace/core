import { ChevronsLeft, ChevronsRight, Menu } from 'lucide-react'
import { Link } from 'react-router'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { Button } from '@/shared/components/ui/button'
import { SheetTrigger } from '@/shared/components/ui/sheet'
import { IdentityMenu } from '@/app/layouts/components/IdentityMenu'
import { NotificationsPopover } from '@/app/layouts/components/NotificationsPopover'

function AppHeader({
  isSidebarCollapsed,
  onToggleSidebar,
  notificationsQuery,
  pathname,
  apiReady = true,
  apiChecking = false,
}) {
  const ToggleIcon = isSidebarCollapsed ? ChevronsRight : ChevronsLeft

  return (
    <header className="sticky top-0 z-20 flex h-(--app-header-height) shrink-0 items-center justify-between gap-2 border-b bg-surface px-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-5">
        <SheetTrigger asChild>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Abrir navegação"
            className="lg:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </Button>
        </SheetTrigger>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={onToggleSidebar}
          aria-label={
            isSidebarCollapsed
              ? 'Expandir menu lateral'
              : 'Recolher menu lateral'
          }
          aria-expanded={!isSidebarCollapsed}
          aria-controls="desktop-sidebar-navigation"
          className="hidden text-primary-deep lg:inline-flex"
        >
          <ToggleIcon aria-hidden="true" className="size-5" />
        </Button>
        <Link
          to="/dashboard"
          aria-label="AuditTrace, visão geral"
          className="inline-flex min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <BrandLogo subtitle="Procurement Risk & Compliance" />
        </Link>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <NotificationsPopover
          key={pathname}
          sharedQuery={notificationsQuery}
          apiReady={apiReady}
          apiChecking={apiChecking}
        />
        <IdentityMenu />
      </div>
    </header>
  )
}

export { AppHeader }
