import { useLocation, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Home } from 'lucide-react'
import { cn } from '@/lib/utils'

const SEGMENT_LABELS: Record<string, string> = {
  app: 'nav.app',
  dashboard: 'nav.dashboard',
  debts: 'nav.debts',
  contacts: 'nav.contacts',
  invitations: 'nav.invitations',
  settings: 'nav.settings',
  profile: 'settings.profile',
  language: 'settings.language',
  theme: 'settings.theme',
  currency: 'settings.currency',
  'number-format': 'settings.numberFormat',
}

export function Breadcrumb({ className }: { className?: string }) {
  const location = useLocation()
  const { t } = useTranslation()

  const segments = location.pathname.split('/').filter(Boolean)

  const crumbs = segments.map((segment, index) => {
    const path = '/' + segments.slice(0, index + 1).join('/')
    const labelKey = SEGMENT_LABELS[segment]
    const label = labelKey ? t(labelKey) : segment
    const isLast = index === segments.length - 1
    return { path, label, isLast }
  })

  if (crumbs.length === 0) return null

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn('flex items-center gap-1 text-sm text-muted-foreground', className)}
    >
      <Link
        to="/app/dashboard"
        className="hover:text-foreground transition-colors"
        aria-label="Home"
      >
        <Home className="h-4 w-4" />
      </Link>
      {crumbs.map(({ path, label, isLast }) => (
        <span key={path} className="flex items-center gap-1">
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          {isLast ? (
            <span className="text-foreground font-medium">{label}</span>
          ) : (
            <Link to={path} className="hover:text-foreground transition-colors">
              {label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  )
}
