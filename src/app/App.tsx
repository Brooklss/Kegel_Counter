import { AnimatePresence, MotionConfig } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useAppState } from '@/data/store'
import HomePage from '@/pages/Home'
import { BottomNav } from './BottomNav'
import { useAppearance } from './effects'
import { UpdateBanner } from './UpdateBanner'

const PlayerPage = lazy(() => import('@/player/PlayerPage'))
const OnboardingPage = lazy(() => import('@/pages/Onboarding'))

const FULLSCREEN = ['/play', '/onboarding', '/report/', '/rhythm', '/baseline']

function Shell() {
  useAppearance()
  const location = useLocation()
  const { onboarded } = useAppState()
  const fullscreen = FULLSCREEN.some((p) => location.pathname.startsWith(p))

  if (!onboarded && !location.pathname.startsWith('/onboarding')) return <Navigate to="/onboarding" replace />

  return (
    <>
      <UpdateBanner />
      <Suspense fallback={<div className="min-h-dvh" />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<HomePage />} />
            <Route path="/play" element={<PlayerPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
      {!fullscreen && <BottomNav />}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </MotionConfig>
  )
}
