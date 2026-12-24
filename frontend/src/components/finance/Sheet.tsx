import type { ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/format'
import { cn } from '@/lib/utils'

interface SheetProps {
  title: string
  onClose: () => void
  onSubmit: () => void
  submit: string
  busy?: boolean
  disabled?: boolean
  error?: unknown
  /** What will change, right above the button. */
  effect?: ReactNode
  onDelete?: () => void
  deleteLabel?: string
  tall?: boolean
  children: ReactNode
}

/** Full screen on the phone, a window on the desktop. */
export function Sheet({ title, onClose, onSubmit, submit, busy, disabled, error, effect, onDelete, deleteLabel = 'Borrar', tall, children }: SheetProps) {
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="sheet-overlay" />
        <DialogPrimitive.Content className={cn('sheet', tall && 'tall')} aria-describedby={undefined}>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              if (!busy && !disabled) onSubmit()
            }}
          >
            <div className="sheet-head">
              <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
              <DialogPrimitive.Close className="link soft">Cancelar</DialogPrimitive.Close>
            </div>
            {children}
            {onDelete && (
              <div>
                <button type="button" className="link bad" disabled={busy} onClick={onDelete}>{deleteLabel}</button>
              </div>
            )}
            <div className="sheet-foot">
              {effect && <div aria-live="polite">{effect}</div>}
              {error != null && <p role="alert" className="bad font-bold">{errorMessage(error)}</p>}
              <Button type="submit" size="lg" className="mt-2 h-12 w-full text-xl font-bold" disabled={busy || disabled}>
                {busy ? 'Guardando…' : submit}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
