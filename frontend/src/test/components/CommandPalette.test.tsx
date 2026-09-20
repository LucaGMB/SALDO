import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { CommandPalette } from '../../components/CommandPalette'

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>
}

function renderPalette(open = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/app/settings']}>
        <CommandPalette defaultOpen={open} trigger={<button>Open palette</button>} />
        <Routes>
          <Route path="*" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('CommandPalette', () => {
  test('renders the trigger and dialog when opened', () => {
    renderPalette()

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Open palette')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Escribe un comando o busca...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Panel' })).toBeInTheDocument()
  })

  test('filters navigation items while typing', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.type(screen.getByPlaceholderText('Escribe un comando o busca...'), 'accounts')

    expect(screen.getByRole('button', { name: 'Cuentas' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Panel' })).not.toBeInTheDocument()
  })

  test('closes on Escape', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('navigates when a navigation item is selected', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.click(screen.getByRole('button', { name: 'Cuentas' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/app/accounts')
  })
})
