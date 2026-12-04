import { LayoutGrid } from 'lucide-react'
import dashboardPreview from '../assets/dashboard-preview.webp'

function DashboardPreview() {
  return (
    <figure className="landing-preview min-w-0">
      <div className="landing-preview-frame">
        <div className="landing-preview-image relative">
          <img
            src={dashboardPreview}
            width={1377}
            height={902}
            alt="Prévia do Dashboard com navegação lateral, indicadores de compras e riscos, alertas recentes e linha do tempo de auditoria."
            fetchPriority="high"
          />
        </div>
      </div>
      <figcaption className="mt-3 flex items-center justify-end gap-2 px-0.5 text-xs font-semibold text-[#444667]">
        <LayoutGrid
          aria-hidden="true"
          className="size-4 shrink-0 text-primary-hover"
        />
        Visão geral do ambiente demonstrativo
      </figcaption>
    </figure>
  )
}

export { DashboardPreview }
