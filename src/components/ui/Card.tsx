import type { HTMLAttributes } from 'react'
import { cx } from '@/lib/cx'

export function Card({ className, tone = 'default', ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: 'default' | 'raised' | 'accent' }) {
  return (
    <div
      className={cx(
        'rounded-[var(--radius-card)] border border-line p-5',
        tone === 'default' && 'bg-surface',
        tone === 'raised' && 'bg-surface-2',
        tone === 'accent' &&
          'bg-[linear-gradient(135deg,color-mix(in_oklab,var(--accent-a)_16%,var(--bg-2)),color-mix(in_oklab,var(--accent-b)_16%,var(--bg-2)))]',
        className,
      )}
      {...rest}
    />
  )
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between mb-3 mt-8 first:mt-0">
      <h2 className="text-[0.8rem] font-semibold tracking-[0.08em] uppercase text-ink-3">{children}</h2>
      {action}
    </div>
  )
}

export function Badge({ children, tone = 'default', className }: { children: React.ReactNode; tone?: 'default' | 'accent' | 'warn' | 'good'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-xs font-medium',
        tone === 'default' && 'bg-surface-2 text-ink-2',
        tone === 'accent' && 'bg-[color-mix(in_oklab,var(--accent-a)_18%,transparent)] text-accent',
        tone === 'warn' && 'bg-[color-mix(in_oklab,var(--warn)_18%,transparent)] text-warn',
        tone === 'good' && 'bg-[color-mix(in_oklab,var(--good)_18%,transparent)] text-good',
        className,
      )}
    >
      {children}
    </span>
  )
}
