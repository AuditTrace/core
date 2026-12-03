import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'

const moduleLinks = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/compras', label: 'Compras' },
  { to: '/fornecedores', label: 'Fornecedores' },
  { to: '/alertas', label: 'Alertas' },
  { to: '/auditoria', label: 'Auditoria' },
  { to: '/politicas-e-padroes', label: 'Políticas e Padrões' },
]

function SharedLayout() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <nav aria-label="Navegação dos módulos" className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-3 sm:px-6">
          {moduleLinks.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-accent font-medium text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}

export { SharedLayout }
