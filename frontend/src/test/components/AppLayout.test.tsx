import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, test } from 'vitest'
import { AppLayout } from '../../components/layout/AppLayout'
import { useAuthStore } from '../../store/authStore'

const testUser = {
  id: 'user-1',
  email: 'lucas@example.com',
  displayName: 'Lucas Gomez',
  avatarUrl: null,
  preferredCurrency: 'ARS',
  numberFormat: null,
  installmentsExpandedDefault: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

function renderLayout(initialEntry = '/app/dashboard') {
  useAuthStore.setState({ user: testUser })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="*" element={<div>Page content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

afterEach(() => {
  useAuthStore.setState({ user: null })
})

describe('AppLayout', () => {
  test('renders navigation links', () => {
    renderLayout()

    for (const path of ['/app/dashboard', '/app/accounts', '/app/movements', '/app/investments', '/app/debts']) {
      expect(document.querySelector(`a[href="${path}"]`)).toBeInTheDocument()
    }
  })

  test('renders user avatar initials', () => {
    renderLayout()

    expect(screen.getByText('LG')).toBeInTheDocument()
  })

  test('renders mobile navigation items', () => {
    renderLayout()

    const mobileNavigation = screen.getByRole('navigation', { name: 'Mobile navigation' })
    expect(mobileNavigation).toBeInTheDocument()
    expect(mobileNavigation.querySelectorAll('a')).toHaveLength(4)
    expect(mobileNavigation.querySelector('a[href="/app/dashboard"]')).toBeInTheDocument()
    expect(mobileNavigation.querySelector('a[href="/app/accounts"]')).toBeInTheDocument()
    expect(mobileNavigation.querySelector('a[href="/app/movements"]')).toBeInTheDocument()
    expect(within(mobileNavigation).getByRole('button', { name: 'nav.add' })).toBeInTheDocument()
    expect(mobileNavigation.querySelector('a[href="/app/debts"]')).toBeInTheDocument()
  })
})
