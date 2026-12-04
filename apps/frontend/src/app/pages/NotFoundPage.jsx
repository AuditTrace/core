import { House } from 'lucide-react'
import { Link } from 'react-router'
import { TraceMascot } from '@/shared/components/TraceMascot'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import './not-found-page.css'

function NotFoundPage() {
  return (
    <Card className="not-found-card relative isolate mx-auto w-full max-w-5xl overflow-hidden p-0">
      <div
        aria-hidden="true"
        className="not-found-corners pointer-events-none absolute inset-0 -z-10"
      />
      <CardContent className="grid items-center gap-4 px-6 py-8 text-center sm:gap-8 sm:px-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:py-12 md:text-left">
        <div className="relative isolate mx-auto grid w-full max-w-[22rem] place-items-center py-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
          >
            <span className="absolute inset-x-[9%] top-[12%] bottom-[9%] -rotate-12 rounded-[46%_54%_44%_56%] bg-primary-soft" />
            <span className="absolute inset-x-[15%] top-[24%] bottom-[8%] rotate-16 rounded-[56%_44%_61%_39%] bg-cyan/15" />
          </div>
          <TraceMascot variant="confused" size="clamp(10rem, 36vw, 20rem)" />
        </div>
        <div>
          <h1 className="font-bold text-primary-deep">
            <span className="block text-5xl leading-none tracking-tight sm:text-6xl">
              404
            </span>
            <span className="mt-2 block text-xl text-text-primary sm:text-2xl">
              Página não encontrada
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-text-secondary md:mx-0">
            O endereço acessado não corresponde a um módulo do AuditTrace.
          </p>
          <Button
            asChild
            size="lg"
            className="mt-5 h-auto min-h-10 max-w-full px-4 py-2 whitespace-normal"
          >
            <Link to="/dashboard">
              <House aria-hidden="true" />
              Voltar à visão geral
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export { NotFoundPage }
