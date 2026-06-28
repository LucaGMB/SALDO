import { forwardRef } from 'react'
import { Input } from '@/components/ui/input'
import type { InputProps } from '@/components/ui/input'

interface NumberInputProps extends Omit<InputProps, 'type' | 'value' | 'onChange'> {
  value: number | undefined | null
  onChange: (value: number | undefined) => void
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput({ value, onChange, ...props }, ref) {
    return (
      <Input
        type="number"
        ref={ref}
        value={value == null || Number.isNaN(value) ? '' : value}
        onChange={(e) => {
          const val = e.target.valueAsNumber
          onChange(Number.isNaN(val) ? undefined : val)
        }}
        {...props}
      />
    )
  }
)
