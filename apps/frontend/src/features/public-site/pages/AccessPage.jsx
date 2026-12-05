import { useState } from 'react'
import { ArrowLeft, Check, Info } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { TraceMascot } from '@/shared/components/TraceMascot'
import { Button } from '@/shared/components/ui/button'
import { demoActors } from '@/shared/mocks/demoActors'
import { useIdentityStore } from '@/shared/stores/identityStore'
import { PublicBrand } from '../components/PublicBrand'
import './access-page.css'

const roleDetails = {
  Solicitante: {
    order: 1,
    tone: 'primary',
    description: 'Registra pedidos e acompanha suas aprovações.',
  },
  Aprovador: {
    order: 2,
    tone: 'cyan',
    description: 'Analisa pedidos e decide sobre as aprovações.',
  },
  'Solicitante e aprovadora': {
    order: 4,
    tone: 'primary',
    description: 'Cria pedidos e demonstra o bloqueio de autoaprovação (R02).',
  },
  Auditora: {
    order: 3,
    tone: 'lime',
    description:
      'Revisa alertas, evidências e registros da trilha de auditoria.',
  },
}

const accessActors = demoActors.toSorted(
  (first, second) =>
    (roleDetails[first.role]?.order ?? Infinity) -
    (roleDetails[second.role]?.order ?? Infinity),
)

function AccessStory() {
  return (
    <aside
      className="access-story public-on-dark"
      aria-label="Sobre a demonstração"
    >
      <div className="public-arcs" aria-hidden="true" />
      <PublicBrand />
      <div className="access-story-copy">
        <p className="public-kicker">Demonstração acadêmica</p>
        <h2>Governança em cada compra.</h2>
        <p className="access-story-intro">
          Explore o fluxo de compras pela perspectiva de quem solicita, aprova
          ou audita.
        </p>
      </div>
      <div className="access-mascot">
        <TraceMascot variant="neutral" size="100%" />
      </div>
      <p className="access-caption">Ada DiverseDEV · Projeto acadêmico</p>
    </aside>
  )
}

function IdentityOption({ actor, selectedId, onSelect }) {
  const { id, name, role, initials } = actor
  const details = roleDetails[role]

  return (
    <label className="access-profile">
      <input
        type="radio"
        name="identity"
        value={id}
        checked={selectedId === id}
        onChange={() => onSelect(id)}
        aria-labelledby={`${id}-name ${id}-role`}
        aria-describedby={details ? `${id}-description` : undefined}
        required
      />
      <span
        className="access-avatar"
        data-tone={details?.tone}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span>
        <strong className="access-profile-name">
          <span id={`${id}-name`}>{name}</span>
          <span className="access-role" id={`${id}-role`}>
            {role}
          </span>
        </strong>
        {details && (
          <span className="access-profile-description" id={`${id}-description`}>
            {details.description}
          </span>
        )}
      </span>
      <span className="access-check" aria-hidden="true">
        <Check size={13} strokeWidth={2.15} />
      </span>
    </label>
  )
}

function IdentityForm() {
  const selectedActorId = useIdentityStore((state) => state.selectedActorId)
  const selectActor = useIdentityStore((state) => state.selectActor)
  const [draftActorId, setDraftActorId] = useState(selectedActorId)
  const navigate = useNavigate()

  function handleSubmit(event) {
    event.preventDefault()
    selectActor(draftActorId)
    navigate('/dashboard')
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset className="access-identities">
        <legend>Escolha uma identidade</legend>
        <div className="access-profiles">
          {accessActors.map((actor) => (
            <IdentityOption
              key={actor.id}
              actor={actor}
              selectedId={draftActorId}
              onSelect={setDraftActorId}
            />
          ))}
        </div>
      </fieldset>
      <Button type="submit" className="public-button access-submit">
        Acessar ambiente de demonstração
      </Button>
    </form>
  )
}

function AccessPage() {
  return (
    <main className="access-page" id="conteudo-publico" tabIndex={-1}>
      <AccessStory />
      <section aria-labelledby="access-title" className="access-content">
        <div className="access-inner">
          <Link to="/" className="access-return">
            <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.75} />
            Voltar à página inicial
          </Link>
          <h1 id="access-title" tabIndex={-1}>
            Bem-vindo ao AuditTrace
          </h1>
          <p className="access-intro">
            Selecione uma identidade demonstrativa para conhecer seu papel no
            fluxo de compras e auditoria.
          </p>
          <IdentityForm />
          <p className="access-note">
            <Info aria-hidden="true" size={16} />
            <span>
              Ambiente demonstrativo compartilhado, com dados e identidades
              fictícios. Não insira informações reais.
            </span>
          </p>
        </div>
      </section>
    </main>
  )
}

export { AccessPage }
