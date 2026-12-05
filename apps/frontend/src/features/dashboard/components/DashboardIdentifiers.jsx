const uuidSuffix = /([0-9a-f]{8})(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function DashboardIdentifiers({ items }) {
  const identifiers = items.filter(([, value]) => value)

  return (
    <details className="text-xs text-text-secondary">
      <summary className="w-fit max-w-full cursor-pointer rounded-sm wrap-anywhere hover:text-primary focus-visible:outline-2">
        <span className="sr-only">Ver identificadores completos: </span>
        {identifiers.map(([label, value], index) => (
          <span key={label}>
            {index > 0 && ' · '}
            {label} {value.replace(uuidSuffix, '$1…')}
          </span>
        ))}
      </summary>
      <dl className="mt-1 space-y-1 rounded-md bg-surface-alt px-2 py-1.5 wrap-anywhere">
        {identifiers.map(([label, value]) => (
          <div key={label}>
            <dt className="inline font-medium text-text-primary">{label}</dt>{' '}
            <dd className="inline select-all">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
