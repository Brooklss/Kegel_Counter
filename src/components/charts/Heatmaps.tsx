import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { heatLevel, parseDay, type DayTotals } from '@/domain/stats'
import { cx } from '@/lib/cx'

// Sequential single-hue scale: the accent at rising strength on the surface.
const LEVEL_BG = [
  'var(--surface-2)',
  'color-mix(in oklab, var(--chart-1) 30%, var(--bg-2))',
  'color-mix(in oklab, var(--chart-1) 55%, var(--bg-2))',
  'color-mix(in oklab, var(--chart-1) 80%, var(--bg-2))',
  'var(--chart-1)',
]

const fmtDay = (k: string) => parseDay(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const describe = (k: string, t?: DayTotals) => `${fmtDay(k)}: ${t?.sessions ? `${t.sessions} session${t.sessions > 1 ? 's' : ''}, ${Math.round(t.minutes)} min` : 'no sessions'}`

export function HeatLegend() {
  return (
    <div className="flex items-center gap-1.5 text-[0.7rem] text-ink-3 mt-3">
      Less
      {LEVEL_BG.map((bg, i) => (
        <span key={i} className="size-3 rounded-[3px]" style={{ background: bg }} />
      ))}
      More
    </div>
  )
}

export function MonthHeatmap({ grid, totals, target, frozen, today }: { grid: Array<Array<string | null>>; totals: Map<string, DayTotals>; target: number; frozen: string[]; today: string }) {
  const [hover, setHover] = useState<string | null>(null)
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[0.7rem] text-ink-3 mb-1.5">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid gap-1.5" role="grid" aria-label="Sessions per day this month">
        {grid.map((row, r) => (
          <div key={r} className="grid grid-cols-7 gap-1.5" role="row">
            {row.map((k, c) => {
              if (!k) return <span key={c} />
              const t = totals.get(k)
              const lvl = heatLevel(t?.sessions ?? 0, target)
              const future = k > today
              return (
                <motion.button
                  type="button"
                  role="gridcell"
                  key={k}
                  aria-label={describe(k, t)}
                  onMouseEnter={() => setHover(k)}
                  onFocus={() => setHover(k)}
                  onMouseLeave={() => setHover(null)}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: future ? 0.35 : 1, scale: 1 }}
                  transition={{ delay: (r * 7 + c) * 0.008 }}
                  className={cx('aspect-square rounded-lg text-[0.7rem] tabular relative', k === today && 'ring-2 ring-ink/60', lvl >= 3 ? 'text-on-accent' : 'text-ink-3')}
                  style={{ background: LEVEL_BG[lvl] }}
                >
                  {parseDay(k).getDate()}
                  {frozen.includes(k) && <span className="absolute top-0.5 right-1 text-[0.55rem] text-[#7dd3fc]" aria-hidden="true">❄</span>}
                </motion.button>
              )
            })}
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-2 h-5 mt-2" aria-live="polite">
        {hover ? describe(hover, totals.get(hover)) : ''}
      </p>
      <HeatLegend />
    </div>
  )
}

export function YearGrid({ cols, totals, target }: { cols: Array<Array<string | null>>; totals: Map<string, DayTotals>; target: number }) {
  const [hover, setHover] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // Open on the most recent weeks; older weeks scroll in from the left.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [])
  return (
    <div>
      <div ref={scroller} className="overflow-x-auto -mx-1 px-1 pb-1">
        <div className="flex gap-[3px] w-max" role="grid" aria-label="Sessions per day over the past year">
          {cols.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-[3px]" role="row">
              {col.map((k, ri) =>
                k ? (
                  <motion.span
                    key={k}
                    role="gridcell"
                    tabIndex={-1}
                    aria-label={describe(k, totals.get(k))}
                    onMouseEnter={() => setHover(k)}
                    onMouseLeave={() => setHover(null)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: ci * 0.012 }}
                    className="size-[11px] rounded-[3px]"
                    style={{ background: LEVEL_BG[heatLevel(totals.get(k)?.sessions ?? 0, target)] }}
                  />
                ) : (
                  <span key={ri} className="size-[11px]" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-ink-2 h-5 mt-2" aria-live="polite">
        {hover ? describe(hover, totals.get(hover)) : ''}
      </p>
      <HeatLegend />
    </div>
  )
}
