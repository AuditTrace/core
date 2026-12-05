import { useRef } from 'react'
import { Link } from 'react-router'
import { RiskBadge, StatusBadge } from '@/shared/components'
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/ui'
import { policyModules } from '../data/policyCatalog'

const severityLabels = { high: 'Alta', critical: 'Crítica', medium: 'Moderada' }
const supplierLinks = {
  R03: {
    tab: 'assessments',
    label: 'Ver avaliações de segurança',
  },
  R04: {
    tab: 'dependencies',
    label: 'Ver dependências e riscos',
  },
}

function PolicySeverity({ severity }) {
  return severity ? (
    <RiskBadge tone={severity} label={severityLabels[severity]} />
  ) : (
    <Badge variant="outline">Severidade não informada</Badge>
  )
}

function PolicyStatus({ active }) {
  return (
    <StatusBadge
      tone={active ? 'success' : 'neutral'}
      label={active ? 'Ativa' : 'Inativa'}
    />
  )
}

function PolicyDetailSheet({ policy, onClose, returnFocus }) {
  const titleRef = useRef(null)
  const code = policy?.code?.toUpperCase()
  const supplierLink = supplierLinks[code]
  const hasPurchaseOccurrences = code === 'R01' || code === 'R02'
  const sections = [
    ['Objetivo do controle', policy?.objective],
    ['Condições de identificação', policy?.condition],
    ['Comportamento esperado', policy?.behavior],
    ['Evidências relacionadas', policy?.evidence],
  ]

  return (
    <Sheet open={Boolean(policy)} onOpenChange={(open) => !open && onClose()}>
      {policy && (
        <SheetContent
          className="w-full gap-6 rounded-none p-4 sm:w-[min(32rem,85vw)] sm:rounded-l-xl sm:p-6"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            titleRef.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            returnFocus()
          }}
        >
          <SheetHeader className="pr-8">
            <p className="text-sm font-semibold text-primary">{policy.code}</p>
            <SheetTitle ref={titleRef} tabIndex={-1} className="wrap-anywhere">
              {policy.name}
            </SheetTitle>
            <SheetDescription className="wrap-anywhere">
              {policy.description}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <PolicySeverity severity={policy.severity} />
            {policy.control && (
              <Badge variant="outline">{policy.control}</Badge>
            )}
            <PolicyStatus active={policy.active} />
          </div>
          <dl className="space-y-4">
            {[
              [
                'Módulo responsável',
                policyModules[policy.module] ?? 'Não informado',
              ],
              ...sections,
              [
                'Referências conceituais',
                [...(policy.references ?? []), policy.iso27001Reference].join(
                  ' · ',
                ),
              ],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="border-t pt-3">
                  <dt className="text-sm font-semibold">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
                    {value}
                  </dd>
                </div>
              ))}
          </dl>
          {hasPurchaseOccurrences && (
            <div>
              <Button asChild variant="outline">
                <Link
                  to={'/alertas?aba=todos&politica=' + encodeURIComponent(code)}
                >
                  Ver ocorrências de {code}
                </Link>
              </Button>
            </div>
          )}
          {supplierLink && (
            <div>
              <Button asChild variant="outline">
                <Link to={`/fornecedores?aba=${supplierLink.tab}`}>
                  {supplierLink.label}
                </Link>
              </Button>
            </div>
          )}
        </SheetContent>
      )}
    </Sheet>
  )
}

export { PolicyDetailSheet, PolicySeverity, PolicyStatus }
