import { create } from 'zustand'
import type { ActivityDto } from '@/api/finance'

export type EntryKind = 'expense' | 'income' | 'transfer'

interface EntryState {
  entry: { kind: EntryKind; expenseId?: string; movement?: ActivityDto; salary?: boolean } | null
  open: (entry: NonNullable<EntryState['entry']>) => void
  close: () => void
}

/** What is being entered or corrected, reachable from any screen. */
export const useEntry = create<EntryState>()((set) => ({
  entry: null,
  open: (entry) => set({ entry }),
  close: () => set({ entry: null }),
}))
