import { Check, CircleCheck } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card'

function App() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10 sm:px-6">
      <Card className="w-full max-w-xl shadow-sm">
        <CardHeader className="gap-4">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <CircleCheck aria-hidden="true" className="size-4 text-primary" />
            AuditTrace · base visual
          </div>
          <div className="space-y-2">
            <CardTitle className="text-2xl">
              Interface pronta para validação
            </CardTitle>
            <CardDescription>
              Tela temporária para conferir Tailwind CSS, aliases e componentes
              compartilhados.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="text-sm font-medium">Tailwind CSS v4</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Utilitários aplicados nesta página.
            </p>
          </div>
          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="text-sm font-medium">shadcn/ui</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Button e Card importados pelo alias @/.
            </p>
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-4 border-t pt-5">
          <span className="text-sm text-muted-foreground">
            Componentes carregados
          </span>
          <Button type="button">
            <Check aria-hidden="true" />
            Button validado
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}

export default App
