import { Outlet, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'

export function PublicLayout() {
  const { t } = useTranslation()
  const signedIn = useAuthStore((s) => s.isAuthenticated)

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="text-xl font-bold text-foreground">
            {t('common.appName')}
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              to="/docs"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('nav.help')}
            </Link>
            <Link
              to={signedIn ? '/app/dashboard' : '/login'}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {signedIn ? t('nav.dashboard') : t('auth.login')}
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
