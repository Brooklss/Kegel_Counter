import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cx } from '@/lib/cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-accent-gradient text-on-accent shadow-[0_8px_30px_-10px_var(--accent-b)] hover:brightness-110',
  secondary: 'bg-surface-2 text-ink hover:bg-surface border border-line',
  ghost: 'text-ink-2 hover:text-ink hover:bg-surface',
  danger: 'bg-surface-2 text-[#f87171] border border-line hover:bg-surface',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'h-11 px-5 text-[0.95rem] rounded-2xl gap-2',
  lg: 'h-14 px-7 text-base rounded-[1.25rem] gap-2.5',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', block, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center font-medium transition-[filter,background-color,color,transform] duration-200 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    />
  )
})

export function IconButton({ label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  const hasSize = /\bsize-/.test(className ?? '')
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-grid place-items-center rounded-2xl text-ink-2 hover:text-ink hover:bg-surface transition-colors active:scale-95',
        !hasSize && 'size-11',
        className,
      )}
      {...rest}
    />
  )
}
