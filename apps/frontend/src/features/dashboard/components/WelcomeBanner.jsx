import { TraceMascot } from '@/shared/components/TraceMascot'
import { describeWorkload } from '../services/dashboardPresentation.js'

const roleLabels = new Map([
  ['Auditora', 'auditora'],
  ['Solicitante', 'solicitante'],
  ['Aprovador', 'aprovador'],
  ['Solicitante e aprovadora', 'solicitante e aprovadora'],
])

function WelcomeBanner({ actor, pendingApprovals, reviewQueueCount }) {
  const firstName = actor?.name?.trim().split(/\s+/, 1)[0]
  const role = roleLabels.get(actor?.role)

  return (
    <section
      aria-labelledby="governance-banner-title"
      className="relative isolate overflow-hidden rounded-xl border border-[#d7e8d8] bg-[linear-gradient(112deg,#e5f6c8,#d9f3e4_48%,#bfe9f0)] px-5 py-4 sm:px-7 sm:py-5 lg:px-9 lg:py-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 right-10 size-52 rounded-full border-[22px] border-white/35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 top-12 size-48 rounded-full border-[18px] border-cyan/20"
      />

      <div className="relative flex flex-col items-center gap-2 text-center sm:flex-row sm:gap-6 sm:text-left lg:gap-9">
        <TraceMascot variant="wave" size="clamp(8rem, 18vw, 11.75rem)" />

        <div className="min-w-0 max-w-xl">
          <p className="mb-0.5 text-[10px] leading-tight font-bold tracking-[0.12em] text-primary uppercase">
            Gestão de riscos e conformidade
          </p>
          <p className="font-heading text-base leading-tight font-semibold tracking-tight text-primary-deep sm:text-lg">
            Governança em cada compra.
          </p>
          <p className="mt-0.5 text-sm leading-tight text-pretty text-text-primary/80">
            Transparência e rastreabilidade em toda a cadeia de fornecimento.
          </p>

          <div className="mt-2.5 lg:mt-3" aria-live="polite" aria-atomic="true">
            <h2
              id="governance-banner-title"
              className="font-heading text-[1.75rem] leading-tight font-bold tracking-tight break-words text-primary-deep sm:text-3xl lg:text-4xl"
            >
              {firstName ? `Olá, ${firstName}!` : 'Olá!'}
            </h2>
            <p className="mt-1 text-sm leading-snug text-pretty text-text-primary/90 sm:text-base">
              {describeWorkload(
                pendingApprovals,
                reviewQueueCount,
                actor?.role,
              )}
              {role && (
                <>
                  {' '}
                  Você está atuando como <strong>{role}</strong>.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export { WelcomeBanner }
