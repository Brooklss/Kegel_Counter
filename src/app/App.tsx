import { AnimatePresence, MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from '@/data/auth'
import { useAppState } from '@/data/store'
import { startAutoSync } from '@/data/sync'
import { RestoringAccount } from './RestoringAccount'
import HomePage from '@/pages/Home'
import { BottomNav, SideNav } from './BottomNav'
import { useAppearance } from './effects'
import { UpdateBanner } from './UpdateBanner'

const PlayerPage = lazy(() => import('@/player/PlayerPage'))
const OnboardingPage = lazy(() => import('@/pages/Onboarding'))
const ProgressPage = lazy(() => import('@/pages/Progress'))
const ReportsPage = lazy(() => import('@/pages/Reports'))
const PhysioReportPage = lazy(() => import('@/pages/PhysioReport'))
const SettingsPage = lazy(() => import('@/pages/Settings'))
const ProgramsPage = lazy(() => import('@/pages/Programs'))
const ProgramBuilderPage = lazy(() => import('@/pages/ProgramBuilder'))
const BaselinePage = lazy(() => import('@/pages/Baseline'))
const AchievementsPage = lazy(() => import('@/pages/Achievements'))
const RhythmPage = lazy(() => import('@/pages/Rhythm'))
const QuitPage = lazy(() => import('@/pages/Quit'))
const QuitSosPage = lazy(() => import('@/pages/QuitSos'))
const PracticePage = lazy(() => import('@/pages/Practice'))

const FULLSCREEN = ['/play', '/onboarding', '/report/', '/rhythm', '/baseline', '/quit/sos']

function Shell() {
  useAppearance()
  useEffect(() => startAutoSync(), [])
  const location = useLocation()
  const { onboarded, userId } = useAppState()
  const auth = useAuth()
  const [startFresh, setStartFresh] = useState(false)
  const fullscreen = FULLSCREEN.some((p) => location.pathname.startsWith(p))

  if (!onboarded && !location.pathname.startsWith('/onboarding')) {
    // Signed in, but this device hasn't synced the account yet: wait for it instead of showing
    // first-time onboarding. Returning users go straight to their dashboard once it lands.
    if (auth.user && !auth.cached && userId !== auth.user.id && !startFresh) return <RestoringAccount onStartFresh={() => setStartFresh(true)} />
    return <Navigate to="/onboarding" replace />
  }

  return (
    <>
      <UpdateBanner />
      {!fullscreen && <SideNav />}
      <div className={fullscreen ? undefined : 'lg:pl-60'}>
      <Suspense fallback={<div className="min-h-dvh" />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<HomePage />} />
            <Route path="/play" element={<PlayerPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/report/physio" element={<PhysioReportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/programs" element={<ProgramsPage />} />
            <Route path="/programs/new" element={<ProgramBuilderPage />} />
            <Route path="/programs/:id/edit" element={<ProgramBuilderPage />} />
            <Route path="/baseline" element={<BaselinePage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/rhythm" element={<RhythmPage />} />
            <Route path="/quit" element={<QuitPage />} />
            <Route path="/quit/sos" element={<QuitSosPage />} />
            <Route path="/practice" element={<PracticePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
      </div>
      {!fullscreen && <BottomNav />}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <Shell />
      </BrowserRouter>
    </MotionConfig>
  )
}
