import { useEffect, useState } from 'react'
import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react'
import { Outlet, useLocation } from 'react-router'
import { AppHeader } from '@/app/layouts/components/AppHeader'
import { AppSidebar } from '@/app/layouts/components/AppSidebar'
import { Breadcrumbs } from '@/app/layouts/components/Breadcrumbs'
import { useDashboardQuery } from '@/features/dashboard'
import { waitForApiReady } from '@/shared/api/apiReadiness'
import { Button } from '@/shared/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/shared/components/ui/sheet'

const SIDEBAR_STORAGE_KEY = 'audittrace-sidebar-collapsed'
const pendingAlertsQuery = { status: 'loading' }

function getInitialSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function SharedLayout() {
  const { pathname, search } = useLocation()
  const isDashboard = /^\/dashboard\/?$/i.test(pathname)
  const isAlerts = /^\/alertas\/?$/i.test(pathname)
  const source =
    new URLSearchParams(search).get('fonte') === 'demo' ? 'fixture' : 'api'
  const [readiness, setReadiness] = useState({
    status: 'checking',
    error: null,
    attempt: 0,
  })

  useEffect(() => {
    if (source === 'fixture') {
      return
    }

    const controller = new AbortController()

    waitForApiReady({ signal: controller.signal })
      .then(() => {
        if (!controller.signal.aborted) {
          setReadiness((current) => ({
            ...current,
            status: 'ready',
            error: null,
          }))
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setReadiness((current) => ({
            ...current,
            status: 'error',
            error,
          }))
        }
      })

    return () => controller.abort()
  }, [source, readiness.attempt])

  const readinessStatus = source === 'fixture' ? 'ready' : readiness.status
  const isApiReady = readinessStatus === 'ready'
  const dashboard = useDashboardQuery(
    isDashboard && isApiReady ? source : null,
    pathname,
  )
  const [alertsQuery, setAlertsQuery] = useState(null)
  let notificationsQuery = null
  if (isDashboard && source === 'api') {
    notificationsQuery = {
      ...dashboard,
      data: dashboard.data?.recentOpenAlerts,
    }
  } else if (isAlerts && alertsQuery?.source !== 'fixture') {
    notificationsQuery = alertsQuery ?? pendingAlertsQuery
  }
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
          notificationsQuery={notificationsQuery}
          pathname={pathname}
        />

        <div className="flex flex-1">
          <AppSidebar collapsed={isSidebarCollapsed} />

          <main
            id="conteudo-principal"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 scroll-mt-(--app-header-height) px-4 py-4 sm:px-6 lg:px-8 lg:py-5"
          >
            <Breadcrumbs className="mb-2" />
            {readinessStatus === 'checking' && (
              <section
                role="status"
                aria-live="polite"
                className="mx-auto my-8 max-w-xl rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <LoaderCircle
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 animate-spin text-primary"
                  />
                  <div className="space-y-2">
                    <h2 className="text-base font-semibold">
                      Inicializando ambiente demonstrativo
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      A API de demonstração pode levar até 75 segundos para
                      despertar após inatividade. Os dados serão carregados
                      assim que o serviço responder.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Ambiente demonstrativo compartilhado, com dados fictícios.
                      Não insira informações reais.
                    </p>
                  </div>
                </div>
              </section>
            )}
            {readinessStatus === 'error' && (
              <section
                role="alert"
                className="mx-auto my-8 max-w-xl rounded-xl border border-destructive/40 bg-card p-6 text-card-foreground shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-destructive"
                  />
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold">
                        Não foi possível conectar à API de demonstração
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {readiness.error?.message ||
                          'O servidor não respondeu dentro do prazo esperado.'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setReadiness((current) => ({
                          status: 'checking',
                          error: null,
                          attempt: current.attempt + 1,
                        }))
                      }
                    >
                      <RefreshCw aria-hidden="true" className="mr-2 size-4" />
                      Tentar novamente
                    </Button>
                  </div>
                </div>
              </section>
            )}
            {isApiReady && (
              <Outlet
                context={{ dashboard, reportAlertsQuery: setAlertsQuery }}
              />
            )}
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
