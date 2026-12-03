import { Menu } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { SheetTrigger } from '@/shared/components/ui/sheet'
import { Breadcrumbs } from '@/app/layouts/components/Breadcrumbs'
import { IdentityMenu } from '@/app/layouts/components/IdentityMenu'
import { NotificationsPopover } from '@/app/layouts/components/NotificationsPopover'

function AppHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center border-b bg-surface/95 px-4 backdrop-blur supports-backdrop-filter:bg-surface/85 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Abrir navegação"
              className="shrink-0 lg:hidden"
            >
              <Menu aria-hidden="true" className="size-5" />
            </Button>
          </SheetTrigger>
          <Breadcrumbs />
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <NotificationsPopover />
          <IdentityMenu />
        </div>
      </div>
    </header>
  )
}

export { AppHeader }
