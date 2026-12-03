import { Badge } from '@/shared/components/ui/badge'

function StatusBadge({ label, className }) {
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  )
}

export { StatusBadge }
