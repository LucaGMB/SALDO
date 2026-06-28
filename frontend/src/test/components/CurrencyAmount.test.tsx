import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CurrencyAmount } from '../../components/CurrencyAmount'

describe('CurrencyAmount', () => {
  it('renders amount with USD currency', () => {
    const { container } = render(<CurrencyAmount amount={100} currency="USD" />)
    expect(container.querySelector('span')).toBeInTheDocument()
    expect(container.textContent).toContain('100')
  })

  it('renders negative amount', () => {
    const { container } = render(<CurrencyAmount amount={-50} currency="USD" />)
    expect(container.textContent).toContain('50')
    expect(container.textContent).toContain('-')
  })

  it('renders zero amount', () => {
    const { container } = render(<CurrencyAmount amount={0} currency="USD" />)
    expect(container.textContent).toContain('0')
  })

  it('renders with EUR currency', () => {
    const { container } = render(<CurrencyAmount amount={200} currency="EUR" />)
    expect(container.textContent).toContain('200')
  })

  it('renders with large amount', () => {
    const { container } = render(<CurrencyAmount amount={1234567.89} currency="USD" />)
    expect(container.textContent).toContain('1.234.567')
  })
})
