import { motion } from 'framer-motion'
import { AchievementGlyph } from '@/components/AchievementBadge'
import { QuestsCard, RankCard, StreakCard } from '@/components/game/GameUI'
import { useGame } from '@/components/game/useGame'
import { Page, PageHeader } from '@/components/ui'
import { useAppState } from '@/data/store'
import { ACHIEVEMENTS } from '@/domain/achievements'
import { cx } from '@/lib/cx'

export default function AchievementsPage() {
  const { achievements } = useAppState()
  const earned = ACHIEVEMENTS.filter((a) => achievements[a.id]).length
  const game = useGame()
  return (
    <Page>
      <PageHeader back title="Milestones" subtitle={`${earned} of ${ACHIEVEMENTS.length} reached`} />
      <div className="grid gap-3 lg:grid-cols-3 lg:items-start mb-6">
        <RankCard rank={game.rank} className="lg:col-span-2" />
        <StreakCard streak={game.streak} />
        <div className="lg:col-span-3">
          <QuestsCard quests={game.quests} />
        </div>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {ACHIEVEMENTS.map((a, i) => {
          const at = achievements[a.id]
          return (
            <motion.li
              key={a.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={cx('rounded-[var(--radius-card)] border border-line p-4 flex flex-col items-center text-center', at ? 'bg-surface' : 'bg-transparent')}
            >
              <AchievementGlyph glyph={a.glyph} earned={!!at} />
              <div className={cx('font-medium mt-3 text-sm', !at && 'text-ink-3')}>{a.title}</div>
              <div className="text-xs text-ink-3 mt-1">{a.description}</div>
              {at && <div className="text-[0.7rem] text-ink-3 mt-2">{new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
            </motion.li>
          )
        })}
      </ul>
    </Page>
  )
}
