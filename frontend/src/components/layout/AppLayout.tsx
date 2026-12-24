import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { useEntry } from '@/store/entryStore'
import { logout } from '@/api/auth'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CommandPalette } from '@/components/CommandPalette'
import { EntrySheet } from '@/pages/entry/EntrySheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const MAIN = [
  { to: '/app/dashboard', labelKey: 'nav.dashboard' },
  { to: '/app/movements', labelKey: 'nav.movements' },
  { to: '/app/accounts', labelKey: 'nav.accounts' },
  { to: '/app/debts', labelKey: 'nav.debts' },
] as const

const REST = [
  { to: '/app/cards', labelKey: 'nav.cards' },
  { to: '/app/savings', labelKey: 'nav.savings' },
  { to: '/app/investments', labelKey: 'nav.investments' },
] as const

const MENU = [
  { to: '/app/contacts', labelKey: 'nav.contacts' },
  { to: '/app/invitations', labelKey: 'nav.invitations' },
  { to: '/app/settings', labelKey: 'nav.settings' },
  { to: '/docs', labelKey: 'nav.help' },
] as const

export function AppLayout() {
  const { t } = useTranslation()
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const openEntry = useEntry((s) => s.open)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // ignore errors on logout
    }
    clearAuth()
    navigate('/login')
  }

  const initials =
    user?.displayName
      ?.split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase() ?? '?'

  const tab = ({ isActive }: { isActive: boolean }) =>
    cn('px-2.5 py-2', isActive ? 'font-bold text-foreground' : 'text-muted-foreground hover:text-foreground')

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-background lg:bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 lg:h-16">
          <Link to="/app/dashboard" className="mr-auto text-2xl font-bold">{t('common.appName')}</Link>
          <nav aria-label="Secciones" className="hidden items-center lg:flex">
            {[...MAIN, ...REST].map(({ to, labelKey }) => (
              <NavLink key={to} to={to} className={tab}>{t(labelKey)}</NavLink>
            ))}
          </nav>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-11 gap-2 px-2 text-base font-normal text-muted-foreground" aria-label={t('nav.more')}>
                <span>{t('nav.more')}</span>
                <Avatar className="h-7 w-7">
                  <AvatarImage src={user?.avatarUrl ?? undefined} alt="" />
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 text-base">
              <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user?.displayName ?? user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {REST.map(({ to, labelKey }) => (
                <DropdownMenuItem key={to} className="min-h-11 text-base lg:hidden" onClick={() => navigate(to)}>{t(labelKey)}</DropdownMenuItem>
              ))}
              {MENU.map(({ to, labelKey }) => (
                <DropdownMenuItem key={to} className="min-h-11 text-base" onClick={() => navigate(to)}>{t(labelKey)}</DropdownMenuItem>
              ))}
              <DropdownMenuItem className="min-h-11 text-base" onClick={() => setCommandPaletteOpen(true)}>
                {t('commandPalette.trigger')}
                <kbd className="ml-auto hidden text-sm text-muted-foreground lg:inline">Ctrl K</kbd>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 text-base" onClick={() => void handleLogout()}>{t('auth.logout')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button className="hidden h-11 px-5 text-base font-bold lg:inline-flex" onClick={() => openEntry({ kind: 'expense' })}>{t('nav.add')}</Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-2 lg:pb-12 lg:pt-8">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 bg-card px-2 pt-2 lg:hidden"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {MAIN.slice(0, 2).map(({ to, labelKey }) => <MobileTab key={to} to={to} label={t(labelKey)} />)}
        <Button className="h-12 flex-auto px-3 text-base font-bold" onClick={() => openEntry({ kind: 'expense' })}>{t('nav.add')}</Button>
        {MAIN.slice(2).map(({ to, labelKey }) => <MobileTab key={to} to={to} label={t(labelKey)} />)}
      </nav>

      <EntrySheet />
      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
    </div>
  )
}

function MobileTab({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => cn('grid h-12 min-w-0 flex-auto place-items-center px-1 text-center text-[0.9rem]', isActive ? 'font-bold text-foreground' : 'text-muted-foreground')}
    >
      {label}
    </NavLink>
  )
}
