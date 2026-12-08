import { useId } from 'react'

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 10,
  step = 1,
  format,
  hint,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  format?: (v: number) => string
  hint?: [string, string]
}) {
  const id = useId()
  const fill = `${((value - min) / (max - min)) * 100}%`
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[0.95rem] text-ink">
          {label}
        </label>
        <span className="tabular text-sm font-semibold text-ink-2">{format ? format(value) : value}</span>
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--fill' as string]: fill }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && (
        <div className="flex justify-between text-xs text-ink-3 -mt-1">
          <span>{hint[0]}</span>
          <span>{hint[1]}</span>
        </div>
      )}
    </div>
  )
}
