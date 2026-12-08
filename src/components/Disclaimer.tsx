import { cx } from '@/lib/cx'

/** The "not medical advice" note, shown in onboarding and Settings. */
export function Disclaimer({ className }: { className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-4 text-sm text-ink-2 grid gap-2.5', className)}>
      <p>
        <strong className="text-ink">This app is not medical advice.</strong> It offers general pelvic-floor exercises and does not diagnose or treat any
        condition.
      </p>
      <p>
        See a doctor or pelvic-floor physiotherapist before starting if you are pregnant or recently gave birth, have had pelvic surgery, or have pelvic pain,
        painful sex, constipation, or bladder or bowel symptoms.
      </p>
      <p>Stop and get advice if exercises cause pain, or if your symptoms get worse.</p>
    </div>
  )
}
