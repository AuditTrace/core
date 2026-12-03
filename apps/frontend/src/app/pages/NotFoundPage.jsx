import { Link } from 'react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/shared/components/ui/card'

function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <h1 className="text-2xl leading-none font-semibold">
          Página não encontrada
        </h1>
        <CardDescription>
          O endereço acessado não corresponde a um módulo do AuditTrace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          className="text-sm font-medium text-primary underline underline-offset-4"
          to="/dashboard"
        >
          Ir para o Dashboard
        </Link>
      </CardContent>
    </Card>
  )
}

export { NotFoundPage }
