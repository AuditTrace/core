import { X } from 'lucide-react'
import { NavLink } from 'react-router'
import { navigationGroups } from '@/app/layouts/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/shared/components/ui/button'
import { SheetClose } from '@/shared/components/ui/sheet'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/ui/tooltip'
import './app-sidebar.css'

function SidebarItem({ item, collapsed, onNavigate }) {
  const { icon: Icon, label, to } = item
  const link = (
    <NavLink
      to={to}
      end
      onClick={onNavigate}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime motion-reduce:transition-none aria-[current=page]:bg-white/25 aria-[current=page]:font-semibold aria-[current=page]:hover:bg-white/30 [&[aria-current=page]>svg]:text-lime',
        collapsed && 'mx-auto w-full max-w-11 justify-center px-0',
      )}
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

function AppSidebar({ collapsed = false, mobile = false, onNavigate }) {
  const Container = mobile ? 'div' : 'aside'

  return (
    <Container
      aria-label={mobile ? undefined : 'Barra lateral de navegação'}
      className={cn(
        'app-sidebar isolate min-h-0 flex-col overflow-hidden text-primary-foreground',
        mobile
          ? 'relative flex h-full w-full'
          : 'sticky top-(--app-header-height) hidden h-[calc(100svh-var(--app-header-height))] shrink-0 self-start transition-[width] duration-300 ease-in-out motion-reduce:transition-none lg:flex',
        !mobile && (collapsed ? 'w-20' : 'w-64'),
      )}
    >
      <div
        aria-hidden="true"
        data-collapsed={collapsed}
        className="app-sidebar-arcs pointer-events-none absolute inset-0 -z-10"
      />

      <div
        className={cn(
          'flex shrink-0 items-center border-b border-white/20 pt-6 pb-5',
          collapsed ? 'mx-4 justify-center' : 'mx-5 gap-2 sm:mx-6 sm:gap-3',
        )}
        title={
          collapsed
            ? 'Mercado Eletrônico · Ambiente de demonstração'
            : undefined
        }
      >
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface font-heading text-base font-extrabold text-primary-deep"
        >
          ME
        </span>
        <div className={collapsed ? 'sr-only' : 'min-w-0 flex-1'}>
          <p className="text-sm leading-tight font-semibold">
            Mercado Eletrônico
          </p>
          <p className="mt-1 text-xs leading-tight text-white/85">
            Ambiente de demonstração
          </p>
        </div>
        {mobile && (
          <SheetClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fechar navegação"
              className="hover:bg-white/15 hover:text-white focus-visible:ring-lime"
            >
              <X aria-hidden="true" className="size-5" />
            </Button>
          </SheetClose>
        )}
      </div>

      <TooltipProvider>
        <nav
          id={
            mobile ? 'mobile-sidebar-navigation' : 'desktop-sidebar-navigation'
          }
          aria-label="Navegação principal"
          className={cn(
            'min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pt-5 pb-3 [scrollbar-width:thin]',
            collapsed
              ? 'space-y-3 px-2 [scrollbar-gutter:stable_both-edges]'
              : 'space-y-6 px-4 sm:px-5',
          )}
        >
          {navigationGroups.map((group) => (
            <section
              key={group.label}
              className={
                collapsed
                  ? 'not-first:border-t not-first:border-white/20 not-first:pt-4'
                  : undefined
              }
            >
              <h2
                className={
                  collapsed
                    ? 'sr-only'
                    : 'mb-2 px-1 text-[11px] font-semibold tracking-wide text-white/85 uppercase'
                }
              >
                {group.label}
              </h2>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <SidebarItem
                    key={item.to}
                    item={item}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </section>
          ))}
        </nav>
      </TooltipProvider>
    </Container>
  )
}

export { AppSidebar }
