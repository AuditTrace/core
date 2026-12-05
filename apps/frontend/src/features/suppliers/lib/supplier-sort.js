const riskPriority = { critical: 4, high: 3, medium: 2, low: 1, unassessed: 0 }

function compareSuppliers(left, right, sortBy) {
  if (sortBy === 'risk') {
    const difference =
      (riskPriority[right.riskLevel] ?? -1) -
      (riskPriority[left.riskLevel] ?? -1)
    if (difference) return difference
  }
  return (
    left.name.localeCompare(right.name, 'pt-BR') ||
    left.id.localeCompare(right.id, 'pt-BR')
  )
}

export { compareSuppliers }
