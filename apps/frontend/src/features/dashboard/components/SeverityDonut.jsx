import { useState } from 'react'
import { getSeverityLabel } from '@/features/alerts/utils/alertPresentation'
import { EmptyState } from '@/shared/components/EmptyState'
import { cn } from '@/lib/utils'
import { severityColors } from '../services/dashboardPresentation.js'

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

function formatAlertCount(count) {
  return `${count} ${count === 1 ? 'alerta' : 'alertas'}`
}

function SeverityDonut({ data, total, scope }) {
  const [selectedSeverity, setSelectedSeverity] = useState(null)
  const [hoveredSeverity, setHoveredSeverity] = useState(null)
  const [focusedSeverity, setFocusedSeverity] = useState(null)

  if (!total) {
    return (
      <EmptyState
        title="Nenhum alerta neste recorte"
        className="min-h-44 border-0 bg-transparent"
      />
    )
  }

  const radius = 54
  const circumference = 2 * Math.PI * radius
  const { segments } = data.reduce(
    (result, item) => {
      const length = (item.count / total) * circumference

      return {
        segments: [
          ...result.segments,
          {
            ...item,
            length,
            offset: result.offset,
            share: item.count / total,
          },
        ],
        offset: result.offset + length,
      }
    },
    { segments: [], offset: 0 },
  )
  const alertsLabel =
    (total === 1 ? 'alerta' : 'alertas') +
    (scope === 'open' ? (total === 1 ? ' aberto' : ' abertos') : '')
  const description = data
    .map(({ severity, count }) => `${getSeverityLabel(severity)} ${count}`)
    .join(', ')
  const activeSeverity = hoveredSeverity ?? focusedSeverity ?? selectedSeverity
  const activeSegment = segments.find(
    ({ severity }) => severity === activeSeverity,
  )

  return (
    <div className="@container">
      <div className="flex flex-col items-center justify-center gap-3 @[22rem]:flex-row @[26rem]:gap-5">
        <div
          className="relative size-40 max-w-full shrink-0 @[26rem]:size-48 @[33rem]:size-52"
          role="img"
          aria-label={`${total} ${alertsLabel}. ${description}`}
        >
          <svg viewBox="0 0 128 128" className="size-full -rotate-90">
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              className="stroke-surface-alt"
              strokeWidth="14"
            />
            {segments.map(({ severity, length, offset: segmentOffset }) => {
              const isActive = severity === activeSeverity

              return (
                <circle
                  key={severity}
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  className={cn(
                    severityColors[severity].stroke,
                    'transition-[stroke-width,opacity] duration-200 motion-reduce:transition-none',
                    activeSeverity && !isActive && 'opacity-45',
                  )}
                  strokeWidth={isActive ? 18 : 14}
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-segmentOffset}
                  strokeLinecap="butt"
                />
              )
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-heading text-3xl font-bold tabular-nums text-primary">
              {total}
            </span>
            <span className="text-xs text-text-secondary">{alertsLabel}</span>
            {activeSegment && (
              <span className="mt-1 text-[11px] font-medium text-text-secondary">
                {getSeverityLabel(activeSegment.severity)} ·{' '}
                {percentFormatter.format(activeSegment.share)}
              </span>
            )}
          </div>
        </div>
        <ul
          aria-label="Legenda de alertas por severidade"
          className="w-full max-w-52 space-y-0.5"
        >
          {segments.map(({ severity, count, share }) => {
            const isActive = severity === activeSeverity
            const percent = percentFormatter.format(share)

            return (
              <li key={severity}>
                <button
                  type="button"
                  aria-label={`${getSeverityLabel(severity)}: ${formatAlertCount(count)}, ${percent}. ${selectedSeverity === severity ? 'Desmarcar' : 'Selecionar'} categoria.`}
                  aria-pressed={selectedSeverity === severity}
                  onMouseEnter={() => setHoveredSeverity(severity)}
                  onMouseLeave={() => setHoveredSeverity(null)}
                  onFocus={() => setFocusedSeverity(severity)}
                  onBlur={() => setFocusedSeverity(null)}
                  onClick={() =>
                    setSelectedSeverity((current) =>
                      current === severity ? null : severity,
                    )
                  }
                  className={cn(
                    'flex w-full items-center justify-between gap-4 rounded-md border border-transparent px-2 py-2 text-sm transition-colors hover:bg-surface-alt/70 focus-visible:border-primary/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 active:bg-surface-alt motion-reduce:transition-none',
                    isActive && 'bg-surface-alt/60',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'size-2.5 rounded-full transition-transform motion-reduce:transition-none',
                        severityColors[severity].fill,
                        isActive && 'scale-125',
                      )}
                    />
                    <span className="text-text-secondary">
                      {getSeverityLabel(severity)}
                    </span>
                  </span>
                  <span className="flex items-baseline gap-2">
                    <span className="font-semibold tabular-nums text-text-primary">
                      {count}
                    </span>
                    <span className="w-12 text-right text-xs tabular-nums text-text-secondary">
                      {percent}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export { SeverityDonut }
