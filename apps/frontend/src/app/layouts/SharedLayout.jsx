import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { AppHeader } from '@/app/layouts/components/AppHeader'
import { AppSidebar } from '@/app/layouts/components/AppSidebar'
import { Breadcrumbs } from '@/app/layouts/components/Breadcrumbs'
import { Sheet, SheetContent, SheetTitle } from '@/shared/components/ui/sheet'

const SIDEBAR_STORAGE_KEY = 'audittrace-sidebar-collapsed'

function getInitialSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function SharedLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    getInitialSidebarCollapsed,
  )
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  useEffect(() => {
    // Match Tailwind's lg breakpoint so a resized Sheet cannot cover the desktop.
    const desktop = window.matchMedia('(min-width: 64rem)')

    function closeSheetOnDesktop(event) {
      if (event.matches) setIsMobileSidebarOpen(false)
    }

    desktop.addEventListener('change', closeSheetOnDesktop)
    return () => desktop.removeEventListener('change', closeSheetOnDesktop)
  }, [])

  function toggleSidebar() {
    const nextValue = !isSidebarCollapsed
    setIsSidebarCollapsed(nextValue)

    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(nextValue))
    } catch {
      // Keep the preference for the current session if storage is unavailable.
    }
  }

  return (
    <Sheet open={isMobileSidebarOpen} onOpenChange={setIsMobileSidebarOpen}>
      <div className="flex min-h-svh flex-col bg-canvas text-foreground [--app-header-height:4rem]">
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-40 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Ir para o conteúdo
        </a>
        <AppHeader
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={toggleSidebar}
        />

        <div className="flex flex-1">
          <AppSidebar collapsed={isSidebarCollapsed} />

          <main
            id="conteudo-principal"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 scroll-mt-(--app-header-height) px-4 py-4 sm:px-6 lg:px-8 lg:py-5"
          >
            <Breadcrumbs className="mb-5" />
            <Outlet />
          </main>
        </div>
      </div>

      <SheetContent
        side="left"
        showCloseButton={false}
        aria-describedby={undefined}
        className="h-dvh gap-0 overflow-hidden p-0"
      >
        <SheetTitle className="sr-only">Navegação principal</SheetTitle>
        <AppSidebar mobile onNavigate={() => setIsMobileSidebarOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

export { SharedLayout }
