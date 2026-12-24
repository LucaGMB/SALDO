import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'

import LandingPage from '@/pages/LandingPage'
import DocsPage from '@/pages/DocsPage'
import LoginPage from '@/pages/LoginPage'
import AuthCallbackPage from '@/pages/AuthCallbackPage'
import InvitationPreviewPage from '@/pages/InvitationPreviewPage'
import BalancesPage from '@/pages/debts/BalancesPage'
import CardsOverviewPage from '@/pages/cards/CardsOverviewPage'
import SavingsPage from '@/pages/savings/SavingsPage'
import PlanningPage from '@/pages/settings/PlanningPage'
import DashboardPage from '@/pages/DashboardPage'
import AccountsPage from '@/pages/accounts/AccountsPage'
import MovementsPage from '@/pages/movements/MovementsPage'
import InvestmentsPage from '@/pages/investments/InvestmentsPage'
import DebtsPage from '@/pages/DebtsPage'
import DebtDetailPage from '@/pages/DebtDetailPage'
import ContactsPage from '@/pages/ContactsPage'
import ContactDetailPage from '@/pages/ContactDetailPage'
import InvitationsPage from '@/pages/InvitationsPage'
import SettingsPage from '@/pages/settings/SettingsPage'
import ProfilePage from '@/pages/settings/ProfilePage'
import LanguagePage from '@/pages/settings/LanguagePage'
import ThemePage from '@/pages/settings/ThemePage'
import CurrencyPage from '@/pages/settings/CurrencyPage'
import NumberFormatPage from '@/pages/settings/NumberFormatPage'
import CardsPage from '@/pages/settings/CardsPage'
import MigrationPage from '@/pages/settings/MigrationPage'

function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center p-8">
      <h1 className="text-4xl font-bold text-foreground">404</h1>
      <p className="text-muted-foreground">{t('errors.pageNotFound')}</p>
      <a
        href="/"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t('errors.goHome')}
      </a>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          {/* Public routes with layout */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/invitations/preview/:token" element={<InvitationPreviewPage />} />
          </Route>

          {/* Auth callback — no layout */}
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          {/* Protected app routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="accounts" element={<AccountsPage />} />
              <Route path="movements" element={<MovementsPage />} />
              <Route path="investments" element={<InvestmentsPage />} />
              <Route path="debts" element={<BalancesPage />} />
              <Route path="debts/all" element={<DebtsPage />} />
              <Route path="cards" element={<CardsOverviewPage />} />
              <Route path="savings" element={<SavingsPage />} />
              <Route path="debts/:id" element={<DebtDetailPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="contacts/:id" element={<ContactDetailPage />} />
              <Route path="invitations" element={<InvitationsPage />} />
              <Route path="settings" element={<SettingsPage />}>
                <Route index element={<Navigate to="/app/settings/planning" replace />} />
                <Route path="planning" element={<PlanningPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="language" element={<LanguagePage />} />
                <Route path="theme" element={<ThemePage />} />
                <Route path="currency" element={<CurrencyPage />} />
                <Route path="number-format" element={<NumberFormatPage />} />
                <Route path="cards" element={<CardsPage />} />
                <Route path="migration" element={<MigrationPage />} />
              </Route>
            </Route>
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
