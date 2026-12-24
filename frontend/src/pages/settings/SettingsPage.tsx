import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

const SETTINGS_NAV = [
  { to: '/app/settings/planning', labelKey: 'settings.planning' },
  { to: '/app/settings/cards', labelKey: 'settings.cards' },
  { to: '/app/settings/profile', labelKey: 'settings.profile' },
  { to: '/app/settings/language', labelKey: 'settings.language' },
  { to: '/app/settings/theme', labelKey: 'settings.theme' },
  { to: '/app/settings/currency', labelKey: 'settings.currency' },
  { to: '/app/settings/number-format', labelKey: 'settings.numberFormat' },
  { to: '/app/settings/migration', labelKey: 'settings.migration.nav' },
] as const

export default function SettingsPage() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <nav className="flex flex-row flex-wrap gap-1 lg:flex-col lg:w-48 shrink-0">
        {SETTINGS_NAV.map(({ to, labelKey }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'px-3 py-2 rounded-md text-base transition-colors',
                isActive
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )
            }
          >
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
      <div className="flex-1 min-w-0">
        <Outlet />
      </div>
    </div>
  )
}
