import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/hooks/useToast'
import { errorMessage } from '@/lib/format'

/** Saves something and refreshes every figure on screen, since almost any change moves the total. */
export function useSave<T>(save: (input: T) => Promise<unknown>, done: string, options: { onDone?: () => void; toastError?: boolean } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: () => {
      void queryClient.invalidateQueries()
      toast({ title: done })
      options.onDone?.()
    },
    onError: (error) => {
      if (options.toastError) toast({ title: errorMessage(error), variant: 'destructive' })
    },
  })
}
