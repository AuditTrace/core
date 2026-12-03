import {
  Bell,
  Boxes,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  Search,
  ScrollText,
  ShieldCheck,
} from 'lucide-react'
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router'
import { cn } from '@/lib/utils'

const navigation = [
  {
    label: 'Principal',
    links: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Gestão de compras',
    links: [{ to: '/compras', label: 'Compras', icon: ClipboardList }],
  },
  {
    label: 'Governança e riscos',
    links: [
      { to: '/fornecedores', label: 'Fornecedores', icon: Boxes },
      { to: '/alertas', label: 'Alertas', icon: Bell, count: 7 },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText },
      {
        to: '/politicas-e-padroes',
        label: 'Políticas e Padrões',
        icon: FileCheck2,
      },
    ],
  },
]

const routeLabels = {
  '/dashboard': 'Dashboard',
  '/compras': 'Compras',
  '/fornecedores': 'Fornecedores',
  '/alertas': 'Alertas',
  '/auditoria': 'Auditoria',
  '/politicas-e-padroes': 'Políticas e Padrões',
}

const routeBreadcrumbs = {
  '/alertas': ['Fornecedores', 'Alertas'],
  '/auditoria': ['Auditoria', 'Trilha de eventos'],
  '/fornecedores': ['Fornecedores'],
}

function NavigationLink({ link, mobile = false }) {
  const Icon = link.icon

  return (
    <NavLink
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
          mobile && 'shrink-0',
          isActive
            ? 'bg-[#efefff] font-semibold text-[#19109b] before:absolute before:left-0 before:h-8 before:w-1 before:rounded-r-full before:bg-[#2114a8]'
            : 'text-[#63708d] hover:bg-[#f1f3f9] hover:text-[#242a43]',
        )
      }
      end
      key={link.to}
      to={link.to}
    >
      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
      <span>{link.label}</span>
      {link.count && (
        <span className="ml-auto rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
          {link.count}
        </span>
      )}
    </NavLink>
  )
}

function HeaderSearchForm({ initialSearch, pathname, searchString, navigate }) {
  function submitSearch(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const value = String(formData.get('busca') ?? '').trim()
    const next = new URLSearchParams(searchString)
    if (value) next.set('busca', value)
    else next.delete('busca')
    const query = next.toString()
    navigate(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <form
      className="mx-2 min-w-0 max-w-[400px] flex-1"
      onSubmit={submitSearch}
      role="search"
    >
      <label className="relative block">
        <Search
          aria-hidden="true"
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6d7892]"
        />
        <span className="sr-only">Buscar fornecedor ou categoria</span>
        <input
          className="h-10 w-full rounded-lg border border-[#e1e5f1] bg-[#f0f2f8] pl-9 pr-3 text-sm text-[#30364d] outline-none placeholder:text-[#8994a9] focus:border-[#5146ce] focus:bg-white"
          defaultValue={initialSearch}
          name="busca"
          placeholder="Buscar fornecedor ou categoria"
        />
      </label>
    </form>
  )
}

function SharedLayout() {
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const searchFromUrl = searchParams.get('busca') ?? ''
  const pageLabel = routeLabels[pathname] ?? 'AuditTrace'
  const breadcrumbs = routeBreadcrumbs[pathname] ?? [pageLabel]
  const showSupplierSearch =
    pathname === '/fornecedores' || pathname === '/alertas'

  return (
    <div className="min-h-svh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#e1e5f1] bg-white md:flex">
        <div className="flex h-[72px] items-center gap-3 border-b border-[#e8ebf3] px-6">
          <span className="relative grid size-8 place-items-center rounded-lg bg-[#1e12a3] text-white">
            <ShieldCheck aria-hidden="true" className="size-[18px]" />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-[#b7df39]" />
          </span>
          <span className="text-[20px] font-bold tracking-tight text-[#171087]">
            AuditTrace
          </span>
        </div>

        <nav
          aria-label="Navegação dos módulos"
          className="flex-1 space-y-7 overflow-y-auto px-3 py-7"
        >
          {navigation.map((section) => (
            <div className="space-y-2" key={section.label}>
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8190aa]">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.links.map((link) => (
                  <NavigationLink key={link.to} link={link} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#e8ebf3] p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f0efff] text-sm font-bold text-[#2114a8]">
              AT
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#252b43]">
                Ambiente acadêmico
              </p>
              <p className="truncate text-xs text-[#77829b]">
                Perfil de demonstração
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-h-svh md:pl-64">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#e1e5f1] bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex items-center gap-2 text-sm">
                {breadcrumbs.map((label, index) => {
                  const isLast = index === breadcrumbs.length - 1
                  const href =
                    pathname === '/alertas' && index === 0
                      ? '/fornecedores'
                      : '/auditoria'

                  return (
                    <li
                      className="flex min-w-0 items-center gap-2"
                      key={label}
                    >
                      {index > 0 && (
                        <span aria-hidden="true" className="text-[#9aa3b5]">
                          ›
                        </span>
                      )}
                      {isLast ? (
                        <span
                          aria-current="page"
                          className="truncate font-medium text-[#252b43]"
                        >
                          {label}
                        </span>
                      ) : (
                        <NavLink
                          className="truncate text-[#66728e] hover:text-[#2114a8]"
                          to={href}
                        >
                          {label}
                        </NavLink>
                      )}
                    </li>
                  )
                })}
              </ol>
            </nav>
          </div>
          {showSupplierSearch && (
            <HeaderSearchForm
              initialSearch={searchFromUrl}
              key={`${pathname}:${searchFromUrl}`}
              navigate={navigate}
              pathname={pathname}
              searchString={location.search}
            />
          )}
          <div className="flex items-center gap-2 sm:gap-4">
            <NavLink
              aria-label="Alertas (7)"
              className="relative grid size-10 place-items-center rounded-lg border border-[#e1e5f1] text-[#64708a] transition hover:bg-[#f4f5fa]"
              to="/alertas"
            >
              <Bell aria-hidden="true" className="size-[18px]" />
              <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-rose-600 text-[9px] font-bold text-white">
                7
              </span>
            </NavLink>
            <span className="hidden items-center gap-2 text-sm text-[#4f5a74] sm:flex">
              <span className="grid size-8 place-items-center rounded-full bg-[#f0efff] text-xs font-semibold text-[#2114a8]">
                AT
              </span>
              Demonstração
            </span>
          </div>
        </header>

        <nav
          aria-label="Navegação dos módulos"
          className="flex gap-1 overflow-x-auto border-b border-[#e1e5f1] bg-white px-3 py-2 md:hidden"
        >
          {navigation.flatMap((section) =>
            section.links.map((link) => (
              <NavigationLink key={link.to} link={link} mobile />
            )),
          )}
        </nav>

        <main className="mx-auto w-full max-w-[1640px] px-4 py-6 sm:px-7 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export { SharedLayout }
