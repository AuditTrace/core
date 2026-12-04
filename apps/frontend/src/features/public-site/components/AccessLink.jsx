import { Link } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/lib/utils'

function AccessLink({ className }) {
  return (
    <Button asChild className={cn('public-button', className)}>
      <Link to="/acesso">Acessar demonstração</Link>
    </Button>
  )
}

export { AccessLink }
