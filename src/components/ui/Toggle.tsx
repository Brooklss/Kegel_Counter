import { useId } from 'react'
import { cx } from '@/lib/cx'

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: React.ReactNode
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className={cx('flex items-center justify-between gap-4 py-3', disabled && 'opacity-50')}>
      <div className="min-w-0">
        <label htmlFor={id} className="block text-[0.95rem] text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-ink-3 mt-0.5">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative shrink-0 w-12 h-7 rounded-full transition-colors duration-200',
          checked ? 'bg-accent-gradient' : 'bg-surface-2 border border-line',
        )}
      >
        <span
          className={cx(
            'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-200',
            checked && 'translate-x-5',
          )}
        />
      </button>
    </div>
  )
}
