import { useEffect, useState } from 'react'
import {
  BookOpenCheck,
  ExternalLink,
  FileCheck2,
  LoaderCircle,
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'

const controls = [
  {
    code: 'A.5.3',
    name: 'Segregation of duties',
    policy: 'R02',
    description:
      'Reduz o risco de conflito de responsabilidades no fluxo de aprovação de compras.',
  },
  {
    code: 'A.5.15',
    name: 'Access control',
    policy: 'Avaliação de segurança',
    description:
      'Referência para verificar se o fornecedor possui controles de acesso apropriados.',
  },
  {
    code: 'A.5.19',
    name: 'Information security in supplier relationships',
    policy: 'R03',
    description:
      'Base para acompanhar avaliações de segurança de fornecedores críticos.',
  },
  {
    code: 'A.5.21',
    name: 'Managing information security in the ICT supply chain',
    policy: 'R04',
    description:
      'Referência para a análise de riscos diretos e indiretos na cadeia de fornecimento.',
  },
  {
    code: 'A.5.24',
    name: 'Information security incident management planning and preparation',
    policy: 'Avaliação de segurança',
    description:
      'Referência para avaliar preparação e comunicação de incidentes de segurança.',
  },
  {
    code: 'A.8.8',
    name: 'Management of technical vulnerabilities',
    policy: 'Avaliação de segurança',
    description:
      'Referência para avaliar a gestão de vulnerabilidades técnicas do fornecedor.',
  },
]

function PoliciesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('aba')
  const activeTab = requestedTab === 'references' ? 'references' : 'rules'
  const [policies, setPolicies] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/policies', { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json()
        if (!response.ok) {
          throw new Error('Não foi possível carregar as políticas.')
        }
        return payload.data
      })
      .then((data) => {
        setPolicies(data)
        setErrorMessage('')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setErrorMessage(
            'Não foi possível carregar as políticas. Verifique se a API está disponível.',
          )
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [])

  return (
    <div className="space-y-7">
      <header>
        <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpenCheck aria-hidden="true" className="size-4" />
          Governança, riscos e conformidade
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Policies &amp; Standards
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Catálogo consultivo de políticas internas e controles de referência da
          ISO/IEC 27001:2022.
        </p>
      </header>

      <div className="flex gap-1 border-b" role="tablist">
        <button
          aria-selected={activeTab === 'rules'}
          className={`border-b-2 px-3 py-3 text-sm font-medium ${
            activeTab === 'rules'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setSearchParams({ aba: 'rules' })}
          role="tab"
          type="button"
        >
          Políticas internas
        </button>
        <button
          aria-selected={activeTab === 'references'}
          className={`border-b-2 px-3 py-3 text-sm font-medium ${
            activeTab === 'references'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setSearchParams({ aba: 'references' })}
          role="tab"
          type="button"
        >
          Referências GRC
        </button>
      </div>

      {errorMessage && (
        <div
          aria-live="assertive"
          className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          role="alert"
        >
          {errorMessage}
        </div>
      )}
      {isLoading ? (
        <div
          aria-label="Carregando políticas"
          className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
          role="status"
        >
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          Carregando catálogo…
        </div>
      ) : (
        <>
          {activeTab === 'rules' && (
            <section
              aria-label="Políticas internas"
              className="grid gap-4 md:grid-cols-2"
            >
              {policies.map((policy) => (
                <Card className="gap-0 py-0" key={policy.code}>
                  <CardContent className="space-y-4 py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex rounded-md bg-muted px-2 py-1 text-xs font-semibold">
                          {policy.code}
                        </span>
                        <h2 className="mt-3 font-semibold">{policy.name}</h2>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                        {policy.active ? 'Ativa' : 'Inativa'}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {policy.description}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      <span className="text-xs text-muted-foreground">
                        Referência: {policy.iso27001Reference}
                      </span>
                      {(policy.code === 'R03' || policy.code === 'R04') && (
                        <Button asChild size="sm" variant="outline">
                          <a href="/fornecedores?aba=dependencies">
                            Ver fornecedores
                            <ExternalLink aria-hidden="true" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}
          {activeTab === 'references' && (
            <section className="space-y-4">
              <div className="rounded-xl border bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
                Referências selecionadas para apoiar os critérios didáticos do
                projeto. O mapeamento não constitui avaliação de conformidade
                nem certificação ISO.
              </div>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Controle</th>
                      <th className="px-4 py-3 font-medium">Título</th>
                      <th className="px-4 py-3 font-medium">
                        Política / critério
                      </th>
                      <th className="px-4 py-3 font-medium">
                        Aplicação no módulo
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {controls.map((control) => (
                      <tr key={control.code}>
                        <td className="px-4 py-4 font-semibold">
                          {control.code}
                        </td>
                        <td className="px-4 py-4">{control.name}</td>
                        <td className="px-4 py-4">{control.policy}</td>
                        <td className="px-4 py-4 text-muted-foreground">
                          {control.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <FileCheck2 aria-hidden="true" className="size-4 shrink-0" />
                Catálogo somente leitura; as políticas não executam código nem
                substituem controles formais de segurança.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export { PoliciesPage }
