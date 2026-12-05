import { Badge } from '@/shared/components/ui/badge'

const statusVariants = {
  neutral: 'neutral',
  success: 'low',
  warning: 'moderate',
  danger: 'critical',
  info: 'informative',
}

function StatusBadge({ label, tone = 'neutral', icon: Icon, className }) {
  return (
    <Badge variant={statusVariants[tone] ?? 'neutral'} className={className}>
      {Icon && <Icon aria-hidden="true" />}
      {label}
    </Badge>
  )
}

export { StatusBadge }
