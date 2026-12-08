import { CountUp } from './CountUp'
import { cx } from '@/lib/cx'

export function Stat({
  label,
  value,
  unit,
  decimals = 0,
  delta,
  className,
}: {
  label: string
  value: number
  unit?: string
  decimals?: number
  delta?: { value: number; goodWhenUp?: boolean; suffix?: string } | null
  className?: string
}) {
  const up = delta && delta.value > 0
  const good = delta && (delta.goodWhenUp ?? true) ? up : !up
  return (
    <div className={cx('min-w-0', className)}>
      <div className="text-xs text-ink-3 mb-1">{label}</div>
      <div className="flex items-baseline gap-1">
        <span className="font-display text-[1.75rem] leading-none text-ink">
          <CountUp value={value} decimals={decimals} />
        </span>
        {unit && <span className="text-sm text-ink-3">{unit}</span>}
      </div>
      {delta && delta.value !== 0 && (
        <div className={cx('text-xs mt-1 tabular', good ? 'text-good' : 'text-ink-3')}>
          {up ? '▲' : '▼'} {Math.abs(delta.value).toLocaleString(undefined, { maximumFractionDigits: 1 })}
          {delta.suffix ?? ''}
        </div>
      )}
    </div>
  )
}
