import {
  Bell,
  BookOpen,
  Building2,
  ClipboardList,
  LayoutDashboard,
  ShoppingCart,
} from 'lucide-react'

const navigationGroups = [
  {
    label: 'Principal',
    items: [{ to: '/dashboard', label: 'Visão geral', icon: LayoutDashboard }],
  },
  {
    label: 'Gestão de compras',
    items: [
      { to: '/compras', label: 'Compras', icon: ShoppingCart },
      { to: '/fornecedores', label: 'Fornecedores', icon: Building2 },
    ],
  },
  {
    label: 'Governança e riscos',
    items: [
      { to: '/alertas', label: 'Alertas', icon: Bell },
      { to: '/auditoria', label: 'Auditoria', icon: ClipboardList },
      {
        to: '/politicas-e-padroes',
        label: 'Políticas e padrões',
        icon: BookOpen,
      },
    ],
  },
]

function getRouteInfo(pathname) {
  for (const group of navigationGroups) {
    const item = group.items.find(({ to }) => to === pathname)

    if (item) {
      return { groupLabel: group.label, ...item }
    }
  }

  return { groupLabel: null, label: 'Página não encontrada' }
}

export { getRouteInfo, navigationGroups }
