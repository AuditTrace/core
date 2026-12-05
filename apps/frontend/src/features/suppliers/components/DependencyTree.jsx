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
      <li className="ml-4 list-none border-l-2 border-amber-400 pl-4 text-sm text-amber-800">
        Ciclo detectado:{' '}
        {path.slice(cycleIndex).concat(supplier.id).join(' → ')}
      </li>
    )
  }

  const nextPath = [...path, supplier.id]
  const risk = riskFindingsById.get(supplier.id)
  const cyclic = cycles.some((cycle) => cycle.includes(supplier.id))

  return (
    <li className="mt-3 list-none border-l-2 border-border pl-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
        <span className="font-medium">{supplier.name}</span>
        <span className="text-xs text-muted-foreground">{supplier.id}</span>
        {risk && (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
            Risco{' '}
            {risk.riskLevel === 'high'
              ? 'alto'
              : risk.riskLevel === 'medium'
                ? 'médio'
                : 'não avaliado'}
          </span>
        )}
        {cyclic && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
            participa de ciclo
          </span>
        )}
      </div>
      {supplier.dependencies.length > 0 && (
        <ul className="ml-2">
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
