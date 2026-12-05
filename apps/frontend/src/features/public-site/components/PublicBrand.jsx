import { Link } from 'react-router'
import { BrandLogo } from '@/shared/components/BrandLogo'

function PublicBrand({ onLanding = false }) {
  const logo = (
    <BrandLogo
      className="public-brand"
      subtitle="Procurement Risk & Compliance"
    />
  )

  return onLanding ? (
    <a href="#inicio" aria-label="AuditTrace, início">
      {logo}
    </a>
  ) : (
    <Link to="/" aria-label="AuditTrace, início">
      {logo}
    </Link>
  )
}

export { PublicBrand }
