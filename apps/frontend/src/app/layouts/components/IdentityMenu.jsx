import { ChevronDown, House } from 'lucide-react'
import { useNavigate } from 'react-router'
import { demoActors } from '@/shared/mocks/demoActors'
import { useIdentityStore } from '@/shared/stores/identityStore'
import { Button } from '@/shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'

function IdentityMenu() {
  const navigate = useNavigate()
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)
  const selectActor = useIdentityStore((state) => state.selectActor)
  const selectedActor =
    demoActors.find(({ id }) => id === selectedActorId) ?? demoActors[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-10 gap-2 px-2 sm:gap-2.5 sm:px-2.5"
          aria-label={`Identidade simulada: ${selectedActor.name}`}
        >
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary-deep"
          >
            {selectedActor.initials}
          </span>
          <span className="hidden min-w-0 text-left sm:flex sm:flex-col">
            <span className="max-w-36 truncate text-xs font-semibold text-text-primary">
              {selectedActor.name}
            </span>
            <span className="text-[11px] text-text-secondary">
              {selectedActor.role}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="hidden size-4 text-text-secondary sm:block"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={8}
        className="max-h-(--radix-dropdown-menu-content-available-height) w-64 max-w-(--radix-dropdown-menu-content-available-width) origin-(--radix-dropdown-menu-content-transform-origin) overflow-y-auto overscroll-contain transition-[opacity,transform] duration-150 data-[state=closed]:scale-95 data-[state=closed]:opacity-0 data-[state=open]:scale-100 data-[state=open]:opacity-100 motion-reduce:transition-none"
      >
        <DropdownMenuLabel className="px-2 pb-2 font-normal">
          <span className="block text-xs font-semibold text-text-primary">
            Trocar identidade simulada
          </span>
          <span className="mt-0.5 block text-xs text-text-secondary">
            A seleção é demonstrativa e não autentica nem autoriza.
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={selectedActorId}
          onValueChange={selectActor}
          aria-label="Identidade simulada"
        >
          {demoActors.map((actor) => (
            <DropdownMenuRadioItem
              key={actor.id}
              value={actor.id}
              className="min-h-11 gap-3 py-2"
            >
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary-deep"
              >
                {actor.initials}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{actor.name}</span>
                <span className="text-xs text-text-secondary">
                  {actor.role} · {actor.id}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" onSelect={() => navigate('/')}>
          <House aria-hidden="true" />
          Voltar à página inicial
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { IdentityMenu }
