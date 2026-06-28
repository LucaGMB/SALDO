import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DebtStatusBadge } from '../../components/DebtStatusBadge'

describe('DebtStatusBadge', () => {
  it('renders with ACTIVA status', () => {
    render(<DebtStatusBadge status="ACTIVA" />)
    expect(screen.getByText('Activa')).toBeInTheDocument()
  })

  it('renders with PAGADA status', () => {
    render(<DebtStatusBadge status="PAGADA" />)
    expect(screen.getByText('Pagada')).toBeInTheDocument()
  })

  it('renders with VENCIDA status', () => {
    render(<DebtStatusBadge status="VENCIDA" />)
    expect(screen.getByText('Vencida')).toBeInTheDocument()
  })

  it('renders with FUTURA status', () => {
    render(<DebtStatusBadge status="FUTURA" />)
    expect(screen.getByText('Futura')).toBeInTheDocument()
  })

  it('renders with PARCIALMENTE_PAGADA status', () => {
    render(<DebtStatusBadge status="PARCIALMENTE_PAGADA" />)
    expect(screen.getByText('Parcialmente Pagada')).toBeInTheDocument()
  })

  it('renders with ARCHIVADA status', () => {
    render(<DebtStatusBadge status="ARCHIVADA" />)
    expect(screen.getByText('Archivada')).toBeInTheDocument()
  })
})
