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

  it('renders with BORRADOR status', () => {
    render(<DebtStatusBadge status="BORRADOR" />)
    expect(screen.getByText('Borrador')).toBeInTheDocument()
  })

  it('applies status-specific color classes', () => {
    render(<DebtStatusBadge status="VENCIDA" />)
    const badge = screen.getByText('Vencida')
    expect(badge.className).toContain('text-red-700')
    expect(badge.className).toContain('bg-red-100')
  })

  it('merges a custom className with the status styles', () => {
    render(<DebtStatusBadge status="ACTIVA" className="custom-badge" />)
    const badge = screen.getByText('Activa')
    expect(badge.className).toContain('custom-badge')
    expect(badge.className).toContain('text-green-700')
  })

  it('uses distinct styles for different statuses', () => {
    const { rerender } = render(<DebtStatusBadge status="ACTIVA" />)
    const activeClass = screen.getByText('Activa').className
    rerender(<DebtStatusBadge status="VENCIDA" />)
    const overdueClass = screen.getByText('Vencida').className
    expect(activeClass).not.toBe(overdueClass)
  })
})
