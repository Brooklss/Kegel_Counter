import { Button } from '@/components/ui'
import { applyUpdate, useUpdateAvailable } from './pwa'

export function UpdateBanner() {
  const available = useUpdateAvailable()
  if (!available) return null
  return (
    <div className="no-print fixed top-0 inset-x-0 z-50 pt-safe px-4">
      <div className="mx-auto max-w-xl glass border border-line rounded-2xl p-3 pl-4 flex items-center justify-between gap-3 mt-2">
        <span className="text-sm">A new version of the app is ready.</span>
        <Button size="sm" onClick={applyUpdate}>
          Reload
        </Button>
      </div>
    </div>
  )
}
