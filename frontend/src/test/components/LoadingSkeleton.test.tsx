import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ListSkeleton, CardSkeleton, StatsSkeleton } from '../../components/LoadingSkeleton'

describe('ListSkeleton', () => {
  it('renders default number of rows', () => {
    const { container } = render(<ListSkeleton />)
    const rows = container.querySelectorAll('.flex.items-center')
    expect(rows.length).toBe(5)
  })

  it('renders custom row count', () => {
    const { container } = render(<ListSkeleton rows={3} />)
    const rows = container.querySelectorAll('.flex.items-center')
    expect(rows.length).toBe(3)
  })
})

describe('CardSkeleton', () => {
  it('renders card skeleton', () => {
    const { container } = render(<CardSkeleton />)
    expect(container.querySelector('.rounded-lg')).toBeInTheDocument()
  })
})

describe('StatsSkeleton', () => {
  it('renders 4 stat cards', () => {
    const { container } = render(<StatsSkeleton />)
    const cards = container.querySelectorAll('.border.rounded-lg')
    expect(cards.length).toBe(4)
  })
})
