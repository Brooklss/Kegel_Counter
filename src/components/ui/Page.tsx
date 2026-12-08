import { motion, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router'
import { IconButton } from './Button'
import { Icon } from './Icon'
import { cx } from '@/lib/cx'
import { AccountBadge } from '../AccountBadge'

/** Animated page wrapper with consistent mobile-first padding. */
export function Page({ children, className, wide }: { children: React.ReactNode; className?: string; wide?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.main
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -6 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={cx('mx-auto w-full px-5 pt-safe pb-32', wide ? 'max-w-3xl' : 'max-w-xl', className)}
    >
      {children}
    </motion.main>
  )
}

export function PageHeader({ title, subtitle, back, action }: { title: React.ReactNode; subtitle?: React.ReactNode; back?: boolean; action?: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="pt-4 pb-6">
      <div className="flex items-center justify-between min-h-11 -mx-2">
        {back ? (
          <IconButton label="Back" onClick={() => navigate(-1)}>
            <Icon name="chevronLeft" />
          </IconButton>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {action}
          <AccountBadge />
        </div>
      </div>
      <h1 className="font-display text-[2.1rem] leading-[1.1] tracking-[-0.01em] mt-2">{title}</h1>
      {subtitle && <p className="text-ink-2 mt-2 text-[0.95rem]">{subtitle}</p>}
    </header>
  )
}
