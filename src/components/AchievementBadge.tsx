import { ACHIEVEMENTS, type AchievementDef } from '@/domain/achievements'
import { cx } from '@/lib/cx'

export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]))

/** Abstract, tasteful badge art: concentric geometry, no trophies or confetti. */
export function AchievementGlyph({ glyph, earned = true, size = 56 }: { glyph: AchievementDef['glyph']; earned?: boolean; size?: number }) {
  const stroke = earned ? 'url(#badge-g)' : 'var(--line)'
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" className={cx(!earned && 'opacity-60')}>
      <defs>
        <linearGradient id="badge-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-a)" />
          <stop offset="1" stopColor="var(--accent-b)" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="26" fill={earned ? 'color-mix(in oklab, var(--accent-a) 10%, transparent)' : 'var(--surface)'} stroke={stroke} strokeWidth="1.2" />
      {glyph === 'dot' && <circle cx="28" cy="28" r="7" fill={stroke} />}
      {glyph === 'ring' && <circle cx="28" cy="28" r="11" fill="none" stroke={stroke} strokeWidth="2" />}
      {glyph === 'rings' && (
        <>
          <circle cx="28" cy="28" r="14" fill="none" stroke={stroke} strokeWidth="1.6" />
          <circle cx="28" cy="28" r="8" fill="none" stroke={stroke} strokeWidth="1.6" />
          <circle cx="28" cy="28" r="2.5" fill={stroke} />
        </>
      )}
      {glyph === 'wave' && <path d="M12 30c4 0 4-6 8-6s4 6 8 6 4-6 8-6 4 6 8 6" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />}
      {glyph === 'peak' && <path d="M13 37 22 25l6 6 8-13 7 19" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
      {glyph === 'moon' && <path d="M33 16a12 12 0 1 0 7 21 10 10 0 0 1-7-21z" fill={stroke} />}
      {glyph === 'spark' && <path d="M28 14l3 9.5 9.5 3-9.5 3L28 39l-3-9.5-9.5-3 9.5-3z" fill={stroke} />}
    </svg>
  )
}
