import {
  BookOpen,
  Building2,
  ClipboardCheck,
  Network,
  ShieldCheck,
} from 'lucide-react'

const references = [
  {
    title: 'Governança corporativa',
    icon: Building2,
    description:
      'O fluxo demonstrativo de Compras separa as responsabilidades de solicitação e aprovação e registra as decisões para consulta.',
  },
  {
    title: 'Controles internos',
    icon: ClipboardCheck,
    description:
      'R01 e R02 protegem o fluxo de aprovação. Alterar o valor aprovado exige uma nova decisão, e a tentativa de autoaprovação fica registrada.',
  },
  {
    title: 'Segurança da informação',
    icon: ShieldCheck,
    description:
      'R03 acompanha a situação da avaliação de segurança e sinaliza avaliações ausentes ou vencidas em fornecedores críticos.',
  },
  {
    title: 'Gestão de riscos de terceiros',
    icon: Network,
    description:
      'R04 percorre dependências, trata ciclos e apresenta os caminhos que levam a fornecedores de risco para apoiar a revisão.',
  },
  {
    title: 'ISO/IEC 27001:2022',
    icon: BookOpen,
    description:
      'O projeto acadêmico usa a norma como referência conceitual para segregação de funções, segurança nas relações com fornecedores e análise da cadeia de fornecimento.',
  },
]

const isoControls = [
  ['A.5.3', 'Segregação de funções', 'R02'],
  ['A.5.15', 'Controle de acesso', 'Avaliação de segurança'],
  ['A.5.19', 'Segurança da informação nas relações com fornecedores', 'R03'],
  ['A.5.21', 'Segurança da informação na cadeia de fornecimento de TIC', 'R04'],
  [
    'A.5.24',
    'Planejamento e preparação para incidentes',
    'Avaliação de segurança',
  ],
  ['A.8.8', 'Gestão de vulnerabilidades técnicas', 'Avaliação de segurança'],
]

function PolicyReferences() {
  return (
    <section
      aria-labelledby="policy-reference-title"
      className="overflow-hidden rounded-xl border bg-surface shadow-xs"
    >
      <header className="border-b p-4 sm:p-5">
        <h2 id="policy-reference-title" className="font-heading font-semibold">
          Governança e riscos de terceiros
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Referências usadas como inspiração acadêmica. Avaliação de
          conformidade e certificação ficam fora do escopo do projeto.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          R03 e R04 apresentam achados consultivos no módulo de Fornecedores.
        </p>
      </header>
      <ul className="divide-y">
        {references.map(({ title, icon: Icon, description }) => (
          <li
            key={title}
            className="flex items-start gap-3 p-4 sm:gap-4 sm:px-5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-deep">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t p-4 sm:p-5">
        <h3 className="font-heading text-sm font-semibold">
          Controles da ISO/IEC 27001:2022
        </h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          {isoControls.map(([code, title, context]) => (
            <div key={code} className="min-w-0 rounded-lg border p-3">
              <dt className="text-sm font-medium">
                <span className="mr-2 font-semibold text-primary-deep">
                  {code}
                </span>
                {title}
              </dt>
              <dd className="mt-1 text-sm text-muted-foreground">{context}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export { PolicyReferences }
