import { Badge } from '@/shared/components/ui/badge'

const riskVariants = {
  baixo: 'low',
  low: 'low',
  moderado: 'moderate',
  moderate: 'moderate',
  alto: 'high',
  high: 'high',
  crítico: 'critical',
  critico: 'critical',
  critical: 'critical',
  informativo: 'informative',
  informative: 'informative',
}

function RiskBadge({ label, tone, className }) {
  const variant = riskVariants[tone?.toLocaleLowerCase('pt-BR')] ?? 'outline'

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  )
}

export { RiskBadge }
