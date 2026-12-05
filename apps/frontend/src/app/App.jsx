import { useLayoutEffect, useRef } from 'react'
import {
  BrowserRouter,
  matchPath,
  Route,
  Routes,
  useLocation,
} from 'react-router'
import { SharedLayout } from '@/app/layouts/SharedLayout'
import { NotFoundPage } from '@/app/pages/NotFoundPage'
import { AlertsPage } from '@/features/alerts/pages/AlertsPage'
import { AuditPage } from '@/features/audit'
import { DashboardPage } from '@/features/dashboard'
import { PoliciesPage } from '@/features/policies'
import { PurchasesPage } from '@/features/purchases/pages/PurchasesPage'
import { AccessPage, LandingPage, PublicLayout } from '@/features/public-site'
import { SuppliersPage } from '@/features/suppliers/pages/SuppliersPage'

const publicPages = [
  {
    path: '/',
    title: 'AuditTrace — Governança em cada compra',
    Component: LandingPage,
  },
  {
    path: '/acesso',
    title: 'Acesso à demonstração — AuditTrace',
    Component: AccessPage,
  },
]

function AppRoutes() {
  const { pathname } = useLocation()
  const previousPathRef = useRef(pathname)

  useLayoutEffect(() => {
    const previousPath = previousPathRef.current
    const pathChanged = previousPath !== pathname
    previousPathRef.current = pathname

    const publicPage = publicPages.find(({ path }) => matchPath(path, pathname))
    document.title = publicPage?.title ?? 'AuditTrace'

    // Native fragment navigation within the current page keeps its own focus.
    const anchor =
      publicPage && document.getElementById(window.location.hash.slice(1))
    if (anchor?.closest('.public-site')) {
      anchor.scrollIntoView({ behavior: 'instant' })
      if (pathChanged) anchor.focus({ preventScroll: true })
      return
    }

    if (!pathChanged) return

    const wasPublic = publicPages.some(({ path }) =>
      matchPath(path, previousPath),
    )
    if (!publicPage && !wasPublic) return

    window.scrollTo({ top: 0, behavior: 'instant' })
    const focusTarget = publicPage
      ? '#conteudo-publico h1'
      : '#conteudo-principal'
    document.querySelector(focusTarget)?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        {publicPages.map(({ path, Component }) => (
          <Route key={path} path={path} element={<Component />} />
        ))}
      </Route>
      <Route element={<SharedLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/compras" element={<PurchasesPage />} />
        <Route path="/fornecedores" element={<SuppliersPage />} />
        <Route path="/alertas" element={<AlertsPage />} />
        <Route path="/auditoria" element={<AuditPage />} />
        <Route path="/politicas-e-padroes" element={<PoliciesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
