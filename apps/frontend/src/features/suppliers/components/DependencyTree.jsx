import { RiskBadge, StatusBadge } from '@/shared/components'

const treeIndent = 'pl-[clamp(0rem,calc(100%_-_10rem),1rem)]'
const treeBadge = 'min-w-0 max-w-full shrink whitespace-normal wrap-anywhere'

function DependencyTree({
  supplier,
  suppliersById,
  riskFindingsById,
  cycles,
  path = [],
}) {
  const cycleIndex = path.indexOf(supplier.id)
  if (cycleIndex >= 0) {
    return (
      <li
        className={`list-none border-l-2 border-amber-400 ${treeIndent} text-sm wrap-anywhere text-amber-800`}
      >
        Ciclo detectado:{' '}
        {path.slice(cycleIndex).concat(supplier.id).join(' → ')}
      </li>
    )
  }

  const nextPath = [...path, supplier.id]
  const risk = riskFindingsById.get(supplier.id)
  const cyclic = cycles.some((cycle) => cycle.includes(supplier.id))

  return (
    <li className={`mt-3 list-none border-l-2 border-border ${treeIndent}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2 wrap-anywhere">
        <span className="font-medium">{supplier.name}</span>
        <span className="text-xs text-muted-foreground">{supplier.id}</span>
        {risk && (
          <RiskBadge
            className={treeBadge}
            tone={risk.riskLevel}
            label={
              risk.riskLevel === 'high'
                ? 'Risco alto'
                : risk.riskLevel === 'medium'
                  ? 'Risco médio'
                  : 'Risco não avaliado'
            }
          />
        )}
        {cyclic && (
          <StatusBadge
            className={treeBadge}
            tone="warning"
            label="participa de ciclo"
          />
        )}
      </div>
      {supplier.dependencies.length > 0 && (
        <ul className="ml-[clamp(0rem,calc(100%_-_10rem),0.5rem)]">
          {supplier.dependencies.map((relatedId) => {
            const relatedSupplier = suppliersById.get(relatedId)
            if (!relatedSupplier) return null
            return (
              <DependencyTree
                cycles={cycles}
                key={relatedId}
                path={nextPath}
                riskFindingsById={riskFindingsById}
                supplier={relatedSupplier}
                suppliersById={suppliersById}
              />
            )
          })}
        </ul>
      )}
    </li>
  )
}

export { DependencyTree }
