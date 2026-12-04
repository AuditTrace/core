import {
  Bell,
  BookOpen,
  LayoutGrid,
  Network,
  NotebookText,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react'

const pillars = [
  {
    icon: ShieldCheck,
    tone: 'primary',
    title: 'Governança e conformidade',
    description:
      'Acompanhe políticas internas, a segregação de funções e a integridade das aprovações.',
  },
  {
    icon: Network,
    tone: 'cyan',
    title: 'Gestão de riscos',
    description:
      'Identifique riscos de fornecedores e dependências críticas na cadeia de fornecimento.',
  },
  {
    icon: NotebookText,
    tone: 'lime',
    title: 'Rastreabilidade',
    description:
      'Consulte eventos, evidências e o histórico de decisões ao longo do processo de compra.',
  },
]

const modules = [
  {
    icon: LayoutGrid,
    title: 'Visão geral',
    description: 'Veja compras, riscos e aprovações pendentes.',
  },
  {
    icon: ShoppingCart,
    title: 'Compras e aprovações',
    description: 'Acompanhe pedidos, alterações e decisões de aprovação.',
  },
  {
    icon: Bell,
    tone: 'cyan',
    title: 'Alertas',
    description: 'Priorize ocorrências e registre o resultado da revisão.',
  },
  {
    icon: NotebookText,
    title: 'Trilha de auditoria',
    description:
      'Consulte quem tomou cada decisão, quando e com quais evidências.',
  },
  {
    icon: BookOpen,
    title: 'Políticas e padrões',
    description: 'Conheça as regras internas consideradas nas verificações.',
  },
]

const steps = [
  {
    title: 'Registrar e acompanhar',
    description: 'Registre pedidos e acompanhe as aprovações.',
  },
  {
    title: 'Identificar riscos',
    description: 'Verifique violações de políticas e riscos de fornecedores.',
  },
  {
    title: 'Gerar e revisar alertas',
    description: 'Encaminhe inconsistências para revisão.',
  },
  {
    title: 'Registrar evidências',
    description: 'Documente as evidências e decisões na trilha de auditoria.',
  },
]

function SectionHeading({ label, id, children }) {
  return (
    <>
      <p className="public-kicker landing-section-kicker">{label}</p>
      <h2 className="landing-section-title" id={id}>
        {children}
      </h2>
    </>
  )
}

function IconTile({ icon: Icon, tone = 'primary' }) {
  return (
    <span className="landing-icon" data-tone={tone}>
      <Icon aria-hidden="true" size={22} strokeWidth={1.65} />
    </span>
  )
}

function SupplierDiagram() {
  return (
    <svg
      className="landing-diagram"
      viewBox="0 0 438 188"
      role="img"
      aria-label="Exemplo: um pedido está ligado ao fornecedor direto, que depende de um terceiro com risco identificado."
    >
      <path
        d="M126 89H145Q159 89 159 75V60Q159 46 173 46H192"
        fill="none"
        stroke="#65c2df"
        strokeWidth="2"
      />
      <path
        d="M296 70V88Q296 97 305 97H313Q322 97 322 106V125"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
      <rect
        x="2"
        y="65"
        width="124"
        height="48"
        rx="9"
        fill="var(--primary-hover)"
        stroke="#706bc2"
      />
      <rect
        x="192"
        y="22"
        width="207"
        height="48"
        rx="9"
        fill="var(--primary-hover)"
        stroke="#706bc2"
      />
      <rect
        x="207"
        y="125"
        width="229"
        height="48"
        rx="9"
        fill="#302a73"
        stroke="var(--lime)"
      />
      <g fontSize="14" fontWeight="630" fill="white">
        <text x="23" y="94">
          Pedido
        </text>
        <text x="210" y="51">
          Fornecedor direto
        </text>
        <text x="227" y="154" fill="#e7f6b8">
          Terceiro com risco indireto
        </text>
      </g>
    </svg>
  )
}

function SolutionSection() {
  return (
    <section
      className="public-wrap landing-section"
      id="solucao"
      aria-labelledby="solution-title"
      tabIndex={-1}
    >
      <SectionHeading label="Solução" id="solution-title">
        Controles que acompanham suas compras
      </SectionHeading>
      <div className="landing-pillars">
        {pillars.map(({ icon, tone, title, description }) => (
          <article key={title} className="landing-pillar">
            <IconTile icon={icon} tone={tone} />
            <h3>{title}</h3>
            <p className="landing-card-description">{description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function FeaturesSection() {
  return (
    <section
      className="landing-section landing-features"
      id="funcionalidades"
      aria-labelledby="features-title"
      tabIndex={-1}
    >
      <div className="public-wrap">
        <SectionHeading label="Funcionalidades" id="features-title">
          Da solicitação à evidência
        </SectionHeading>
        <p className="landing-features-intro">
          Veja como os módulos conectam o trabalho de compras à revisão de
          riscos e decisões.
        </p>
        <div className="landing-bento">
          <article className="landing-feature">
            <div>
              <IconTile icon={Network} tone="dark" />
              <h3>Fornecedores e dependências</h3>
              <p>
                Consulte avaliações de segurança e veja como uma dependência
                indireta pode afetar uma compra.
              </p>
            </div>
            <SupplierDiagram />
          </article>
          <div className="landing-module-list">
            {modules.map(({ icon, tone, title, description }) => (
              <article key={title} className="landing-module">
                <IconTile icon={icon} tone={tone} />
                <div>
                  <h3>{title}</h3>
                  <p className="landing-card-description">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function ProcessSection() {
  return (
    <section
      className="public-wrap landing-section"
      aria-labelledby="process-title"
    >
      <SectionHeading label="Como funciona" id="process-title">
        O fluxo de auditoria de uma compra
      </SectionHeading>
      <ol className="landing-steps" role="list">
        {steps.map(({ title, description }, index) => (
          <li className="landing-step" key={title}>
            <span aria-hidden="true" className="landing-step-dot">
              {index + 1}
            </span>
            <h3>{title}</h3>
            <p className="landing-card-description">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function LandingSections() {
  return (
    <>
      <SolutionSection />
      <FeaturesSection />
      <ProcessSection />
    </>
  )
}

export { LandingSections }
