import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { AccessLink } from './AccessLink'
import { PublicBrand } from './PublicBrand'
import { Button } from '@/shared/components/ui/button'

const sectionLinks = [
  { id: 'solucao', label: 'Solução' },
  { id: 'funcionalidades', label: 'Funcionalidades' },
  { id: 'sobre', label: 'Sobre' },
]

function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const MenuIcon = menuOpen ? X : Menu

  useEffect(() => {
    const desktop = window.matchMedia('(width > 760px)')
    const closeMenu = (event) => {
      if (event.matches) setMenuOpen(false)
    }

    desktop.addEventListener('change', closeMenu)
    return () => desktop.removeEventListener('change', closeMenu)
  }, [])

  function handleEscape(event) {
    if (event.key !== 'Escape' || !menuOpen) return
    setMenuOpen(false)
    menuButtonRef.current.focus()
  }

  return (
    <header
      className="landing-header relative z-10 border-b bg-surface"
      id="inicio"
      tabIndex={-1}
      onKeyDown={handleEscape}
    >
      <div className="public-wrap landing-header-inner flex items-center justify-between gap-6">
        <PublicBrand onLanding />
        <Button
          ref={menuButtonRef}
          type="button"
          variant="outline"
          size="icon-lg"
          className="landing-menu-toggle bg-surface text-primary [&_svg]:size-5"
          aria-label={menuOpen ? 'Fechar navegação' : 'Abrir navegação'}
          aria-controls="navegacao-institucional"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <MenuIcon aria-hidden="true" />
        </Button>
        <nav
          aria-label="Navegação institucional"
          id="navegacao-institucional"
          className="landing-nav"
          data-open={menuOpen}
        >
          {sectionLinks.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className="landing-nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}
          <AccessLink className="landing-cta-mobile" />
        </nav>
        <AccessLink className="public-button--compact landing-cta-desktop" />
      </div>
    </header>
  )
}

export { LandingHeader }
