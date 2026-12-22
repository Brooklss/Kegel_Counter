import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import './styles/index.css'
import App from './app/App'
import { registerServiceWorker } from './app/pwa'
import { checkAchievements } from './data/actions'
import { initAuth } from './data/auth'
import { store } from './data/store'

await store.hydrate()
// Resolve the signed-in account (and finish an OAuth redirect) before the first render,
// so a returning user never sees a flash of guest onboarding. Capped at a few seconds offline.
await initAuth()
checkAchievements()
registerServiceWorker()
// Ask the browser not to evict offline workouts and progress under storage pressure.
void navigator.storage?.persist?.().catch(() => false)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
