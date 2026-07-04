import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DualCurrencyAmount } from '../../components/DualCurrencyAmount'

describe('DualCurrencyAmount', () => {
  it('shows only the original currency when settlement matches', () => {
    const { container } = render(
      <DualCurrencyAmount amount={1000} originalCurrency="USD" settlementCurrency="USD" exchangeRate={1450} />
    )
    expect(container.textContent).not.toContain('≈')
  })

  it('shows only the original currency when there is no exchange rate', () => {
    const { container } = render(
      <DualCurrencyAmount amount={1000} originalCurrency="USD" settlementCurrency="ARS" exchangeRate={null} />
    )
    expect(container.textContent).not.toContain('≈')
  })

  it('shows both currencies when settlement differs and a rate is present', () => {
    const { container } = render(
      <DualCurrencyAmount amount={1000} originalCurrency="USD" settlementCurrency="ARS" exchangeRate={1450} />
    )
    // Original figure plus the settlement equivalent (1000 * 1450 = 1_450_000).
    expect(container.textContent).toContain('≈')
    const digits = (container.textContent ?? '').replace(/\D/g, '')
    expect(digits).toContain('1450000')
  })

  it('does not show settlement equivalent for a zero or negative rate', () => {
    const { container } = render(
      <DualCurrencyAmount amount={1000} originalCurrency="USD" settlementCurrency="ARS" exchangeRate={0} />
    )
    expect(container.textContent).not.toContain('≈')
  })
})
