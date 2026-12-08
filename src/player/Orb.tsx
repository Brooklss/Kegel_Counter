import { motion, useTransform, type MotionValue } from 'framer-motion'
import type { Step } from '@/domain/types'
import { cx } from '@/lib/cx'

/**
 * The breathing orb. Abstract by design.
 *  • squeeze/exhale → the orb contracts, condenses and glows
 *  • release/inhale → it expands and softens
 *  • drop (reverse Kegel) → it opens wider than rest, with a cool tint
 *  • hold → a subtle pulse; rest → slow breathing
 *  • elevator → concentric floor rings light up level by level
 */
export function Orb({
  intensity,
  stepProgress,
  step,
  reduced,
  children,
}: {
  intensity: MotionValue<number>
  stepProgress: MotionValue<number>
  step: Step | undefined
  reduced: boolean
  children?: React.ReactNode
}) {
  const scale = useTransform(intensity, [-0.6, 0, 1], reduced ? [1, 1, 1] : [1.14, 1, 0.66])
  const glow = useTransform(intensity, [-0.6, 0, 1], [0.25, 0.2, 0.85])
  const haloScale = useTransform(intensity, [-0.6, 0, 1], reduced ? [1, 1, 1] : [1.25, 1.05, 0.8])
  const coolTint = useTransform(intensity, [-0.6, 0], [0.55, 0])
  const fill = useTransform(intensity, [0, 1], ['100%', '0%'])
  const kind = step?.kind
  const levels = step?.exerciseId === 'elevator' ? (step.levels ?? 0) : 0

  return (
    <div className="relative aspect-square w-[min(68vw,36dvh,20rem)] select-none" aria-hidden="true">
      {/* halo */}
      <motion.div
        className="absolute inset-[6%] rounded-full blur-3xl bg-accent-gradient"
        style={{ opacity: glow, scale: haloScale }}
      />
      {/* step progress ring */}
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="48" fill="none" stroke="var(--line)" strokeWidth="0.6" />
        <motion.circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke="url(#orb-ring)"
          strokeWidth="1.1"
          strokeLinecap="round"
          style={{ pathLength: stepProgress }}
        />
        <defs>
          <linearGradient id="orb-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent-a)" />
            <stop offset="1" stopColor="var(--accent-b)" />
          </linearGradient>
        </defs>
      </svg>
      {/* elevator floors */}
      {levels > 0 && <ElevatorRings levels={levels} intensity={intensity} />}
      {/* core */}
      <div className={cx('absolute inset-[16%]', !reduced && kind === 'rest' && 'orb-breathe', !reduced && kind === 'hold' && 'orb-pulse')}>
        <motion.div className="relative size-full rounded-full overflow-hidden" style={{ scale }}>
          <div className="absolute inset-0 bg-accent-gradient" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,rgb(255_255_255/0.45),transparent_55%)]" />
          <motion.div className="absolute inset-0 bg-[#7dd3fc] mix-blend-soft-light" style={{ opacity: coolTint }} />
          {/* reduced motion: show intensity as a fill level instead of size */}
          {reduced && <motion.div className="absolute inset-x-0 top-0 bg-bg/55" style={{ height: fill }} />}
          <div className="absolute inset-[22%] rounded-full border border-white/25" />
        </motion.div>
      </div>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  )
}

function ElevatorRings({ levels, intensity }: { levels: number; intensity: MotionValue<number> }) {
  return (
    <svg className="absolute inset-0" viewBox="0 0 100 100">
      {Array.from({ length: levels }, (_, i) => (
        <Ring key={i} r={44 - i * (22 / levels)} threshold={(i + 1) / levels} intensity={intensity} />
      ))}
    </svg>
  )
}

function Ring({ r, threshold, intensity }: { r: number; threshold: number; intensity: MotionValue<number> }) {
  const opacity = useTransform(intensity, [threshold - 0.08, threshold - 0.01], [0.12, 0.9])
  return <motion.circle cx="50" cy="50" r={r} fill="none" stroke="var(--ink)" strokeWidth="0.5" strokeDasharray="1.5 2.5" style={{ opacity }} />
}
