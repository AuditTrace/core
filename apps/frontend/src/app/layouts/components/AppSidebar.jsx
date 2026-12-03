import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { Button } from '@/shared/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { navigationGroups } from '@/app/layouts/navigation'

function SidebarItem({ item, collapsed, onNavigate }) {
  const { icon: Icon, label, to } = item
  const link = (
    <NavLink
      to={to}
      end
      aria-label={collapsed ? label : undefined}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150 hover:bg-surface-alt hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-primary-soft text-primary-deep'
            : 'text-text-secondary',
        )
      }
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />
      <span className={cn('min-w-0 truncate', collapsed && 'sr-only')}>
        {label}
      </span>
    </NavLink>
  )

  if (!collapsed) return link

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

function AppSidebar({
  collapsed = false,
  mobile = false,
  onToggleCollapsed,
  onNavigate,
  onClose,
}) {
  const content = (
    <TooltipProvider>
      <div
        className={cn(
          'flex h-full min-h-0 flex-col bg-surface',
          mobile ? 'w-full px-4 py-5' : 'px-3 py-5',
          !mobile && collapsed && 'px-2',
        )}
      >
        <div
          className={cn(
            'mb-8 flex h-10 shrink-0 items-center',
            collapsed && 'justify-between gap-1',
            !collapsed && 'justify-between',
          )}
        >
          <Link
            to="/dashboard"
            aria-label="AuditTrace, visão geral"
            onClick={onNavigate}
            className={cn(
              'min-w-0 rounded-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
              collapsed && 'w-7 flex-none',
            )}
          >
            <BrandLogo
              className={cn(
                'gap-2.5 transition-[gap] duration-200 motion-reduce:transition-none',
                collapsed && '[&>span]:hidden',
              )}
              symbolClassName={cn('size-9', collapsed && 'size-7')}
            />
          </Link>

          {mobile ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label="Fechar navegação"
            >
              <X aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleCollapsed}
              aria-label={
                collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'
              }
              aria-expanded={!collapsed}
              aria-controls="desktop-sidebar-navigation"
              className={cn('shrink-0', collapsed && 'size-6')}
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" />
              ) : (
                <PanelLeftClose aria-hidden="true" />
              )}
            </Button>
          )}
        </div>

        <nav
          id={
            mobile ? 'mobile-sidebar-navigation' : 'desktop-sidebar-navigation'
          }
          aria-label="Navegação principal"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {navigationGroups.map((group) => (
            <section key={group.label} className="mb-6 last:mb-0">
              <h2
                className={cn(
                  'mb-2 px-3 text-[10px] font-semibold tracking-[0.12em] text-text-secondary uppercase',
                  collapsed && 'sr-only',
                )}
              >
                {group.label}
              </h2>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <SidebarItem
                    key={item.to}
                    item={item}
                    collapsed={collapsed && !mobile}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </section>
          ))}
        </nav>

        <div
          className={cn(
            'mt-5 flex shrink-0 items-center gap-2 border-t pt-4 text-xs text-text-secondary',
            collapsed && 'justify-center',
          )}
        >
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full bg-lime ring-2 ring-lime/20"
          />
          <span className={cn(collapsed && 'sr-only')}>
            Ambiente demonstrativo
          </span>
        </div>
      </div>
    </TooltipProvider>
  )

  if (mobile) {
    return <div className="h-full min-h-0">{content}</div>
  }

  return (
    <aside
      aria-label="Barra lateral de navegação"
      className={cn(
        'sticky top-0 z-20 hidden h-svh shrink-0 flex-col border-r bg-surface transition-[width] duration-300 ease-in-out motion-reduce:transition-none lg:flex',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      {content}
    </aside>
  )
}

export { AppSidebar }
