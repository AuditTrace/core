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
          R03 e R04 descrevem a implementação de Fornecedores, ainda em
          integração.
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
    </section>
  )
}

export { PolicyReferences }
