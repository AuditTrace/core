import { Outlet } from 'react-router'
import './public-site.css'

function PublicLayout() {
  return (
    <div className="public-site min-h-svh bg-surface">
      <a
        href="#conteudo-publico"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-20 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-primary"
      >
        Pular para o conteúdo
      </a>
      <Outlet />
    </div>
  )
}

export { PublicLayout }
