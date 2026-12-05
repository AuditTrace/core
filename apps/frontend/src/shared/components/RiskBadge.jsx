import { Badge } from '@/shared/components/ui/badge'

const riskVariants = {
  baixo: 'low',
  low: 'low',
  moderado: 'moderate',
  moderate: 'moderate',
  médio: 'moderate',
  medio: 'moderate',
  medium: 'moderate',
  alto: 'high',
  high: 'high',
  crítico: 'critical',
  critico: 'critical',
  critical: 'critical',
  informativo: 'informative',
  informative: 'informative',
  unassessed: 'neutral',
}

function RiskBadge({ label, tone, icon: Icon, className }) {
  const key = tone?.toLocaleLowerCase('pt-BR')
  const variant = Object.hasOwn(riskVariants, key)
    ? riskVariants[key]
    : 'outline'

  return (
    <Badge variant={variant} className={className}>
      {Icon && <Icon aria-hidden="true" />}
      {label}
    </Badge>
  )
}

export { RiskBadge }
