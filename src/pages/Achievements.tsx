import { motion } from 'framer-motion'
import { Link } from 'react-router'
import { AchievementGlyph } from '@/components/AchievementBadge'
import { QuestsCard, RankCard, StreakCard } from '@/components/game/GameUI'
import { useGame } from '@/components/game/useGame'
import { Card, Icon, Page, PageHeader } from '@/components/ui'
import { useLocked, useRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
import { ACHIEVEMENTS } from '@/domain/achievements'
import { recoveryBadges } from '@/domain/recovery'
import { cx } from '@/lib/cx'

export default function AchievementsPage() {
  const { achievements, settings } = useAppState()
  const recovery = useRecovery()
  const locked = useLocked()
  const earned = ACHIEVEMENTS.filter((a) => achievements[a.id]).length
  const game = useGame()
  const recBadges = recovery.enabled && !locked ? recoveryBadges(recovery) : []
  const recEarned = recBadges.filter((b) => b.earned).length
  return (
    <Page>
      <PageHeader back title="Milestones" subtitle={`${earned} of ${ACHIEVEMENTS.length} reached`} />
      <div className="grid gap-3 lg:grid-cols-3 lg:items-start mb-6">
        <RankCard rank={game.rank} className="lg:col-span-2" />
        <StreakCard streak={game.streak} />
        <div className="lg:col-span-3">
          <QuestsCard quests={game.quests} />
        </div>
        {recovery.enabled && !locked && (
          <Link to="/quit" className="lg:col-span-3 block">
            <Card className="flex items-center justify-between gap-4 hover:bg-surface-2 transition-colors">
              <div className="flex items-center gap-3">
                <span className="size-10 rounded-2xl bg-surface-2 grid place-items-center text-accent">
                  <Icon name="shield" size={20} />
                </span>
                <div>
                  <div className="font-medium">{settings.discreet ? 'Focus milestones' : 'Quit milestones'}</div>
                  <div className="text-xs text-ink-3 mt-0.5">
                    {recEarned} of {recBadges.length} reached · +{game.recovery.total} XP toward your Floor rank
                  </div>
                </div>
              </div>
              <Icon name="chevronRight" className="text-ink-3" />
            </Card>
          </Link>
        )}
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
