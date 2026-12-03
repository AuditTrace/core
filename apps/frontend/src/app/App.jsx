import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { SharedLayout } from '@/app/layouts/SharedLayout'
import { NotFoundPage } from '@/app/pages/NotFoundPage'
import { AlertsPage } from '@/features/alerts/pages/AlertsPage'
import { AuditPage } from '@/features/audit/pages/AuditPage'
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage'
import { PoliciesPage } from '@/features/policies/pages/PoliciesPage'
import { PurchasesPage } from '@/features/purchases/pages/PurchasesPage'
import { SuppliersPage } from '@/features/suppliers/pages/SuppliersPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SharedLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/compras" element={<PurchasesPage />} />
          <Route path="/fornecedores" element={<SuppliersPage />} />
          <Route path="/alertas" element={<AlertsPage />} />
          <Route path="/auditoria" element={<AuditPage />} />
          <Route path="/politicas-e-padroes" element={<PoliciesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
