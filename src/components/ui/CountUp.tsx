import { animate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'

/** Number that counts up from 0 (or its previous value) when it changes. */
export function CountUp({ value, decimals = 0, duration = 1.1, suffix = '' }: { value: number; decimals?: number; duration?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fmt = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
    if (reduce) {
      el.textContent = fmt(value)
      prev.current = value
      return
    }
    const controls = animate(prev.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = fmt(v)),
    })
    prev.current = value
    return () => controls.stop()
  }, [value, decimals, duration, suffix, reduce])
  return (
    <span ref={ref} className="tabular">
      {(0).toFixed(decimals)}
      {suffix}
    </span>
  )
}
