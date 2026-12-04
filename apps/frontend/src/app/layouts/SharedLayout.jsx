import { useState } from 'react'
import { Outlet } from 'react-router'
import { AppHeader } from '@/app/layouts/components/AppHeader'
import { AppSidebar } from '@/app/layouts/components/AppSidebar'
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
      <div className="flex min-h-svh bg-canvas text-foreground">
        <AppSidebar
          collapsed={isSidebarCollapsed}
          onToggleCollapsed={toggleSidebar}
        />

        <div className="flex min-h-svh min-w-0 flex-1 flex-col">
          <AppHeader />
          <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>

      <SheetContent side="left" showCloseButton={false} className="p-0">
        <SheetTitle className="sr-only">Navegação principal</SheetTitle>
        <AppSidebar
          mobile
          onNavigate={() => setIsMobileSidebarOpen(false)}
          onClose={() => setIsMobileSidebarOpen(false)}
        />
      </SheetContent>
    </Sheet>
  )
}

export { SharedLayout }
