import { Link } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { AccessLink } from '../components/AccessLink'
import { DashboardPreview } from '../components/DashboardPreview'
import { LandingHeader } from '../components/LandingHeader'
import { LandingSections } from '../components/LandingSections'
import { PublicBrand } from '../components/PublicBrand'
import './landing-page.css'

function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main id="conteudo-publico" tabIndex={-1}>
        <section
          className="landing-hero relative isolate overflow-hidden border-b"
          aria-labelledby="hero-title"
        >
          <div className="public-arcs" aria-hidden="true" />
          <div className="public-wrap landing-hero-inner grid items-center">
            <div className="min-w-0">
              <p className="public-kicker">Auditoria de compras corporativas</p>
              <h1 id="hero-title" tabIndex={-1}>
                Governança{' '}
                <span className="block text-primary">em cada compra.</span>
              </h1>
              <p className="landing-lead font-heading">
                Transparência, controle e rastreabilidade para decisões mais
                seguras.
              </p>
              <p className="landing-intro">
                O AuditTrace reúne compras, aprovações e riscos de fornecedores
                para ajudar a identificar violações de políticas e acompanhar
                cada decisão.
              </p>
              <div className="landing-actions">
                <AccessLink />
                <Button
                  asChild
                  variant="outline"
                  className="public-button public-button--outline"
                >
                  <a href="#solucao">Conhecer a solução</a>
                </Button>
              </div>
            </div>
            <DashboardPreview />
          </div>
        </section>
        <LandingSections />
        <section
          className="public-wrap landing-invitation-section"
          aria-labelledby="invite-title"
        >
          <div className="landing-invitation public-on-dark">
            <div className="public-arcs" aria-hidden="true" />
            <div>
              <h2 id="invite-title">Conheça a demonstração do AuditTrace</h2>
              <p>
                Escolha uma identidade e veja como cada papel participa do
                processo de compras e auditoria.
              </p>
            </div>
            <AccessLink className="public-button--lime" />
          </div>
        </section>
      </main>
      <footer className="landing-footer" id="sobre" tabIndex={-1}>
        <div className="public-wrap">
          <div className="landing-footer-grid">
            <div>
              <PublicBrand onLanding />
              <p>
                Auditoria de compras corporativas com foco em governança, riscos
                e rastreabilidade.
              </p>
            </div>
            <nav aria-label="Links do rodapé">
              <h2>Explore</h2>
              <a href="#solucao">Solução</a>
              <a href="#funcionalidades">Funcionalidades</a>
              <Link to="/acesso">Demonstração</Link>
            </nav>
            <div className="landing-footer-about">
              <h2>Sobre o projeto</h2>
              <p>
                Projeto acadêmico desenvolvido durante a formação Ada
                DiverseDEV, em parceria com o Mercado Eletrônico no contexto da
                formação.
              </p>
              <p>Inspirado em práticas de GRC e na ISO/IEC 27001:2022.</p>
            </div>
          </div>
          <p className="landing-footer-bottom">
            AuditTrace · Protótipo acadêmico
          </p>
        </div>
      </footer>
    </>
  )
}

export { LandingPage }
