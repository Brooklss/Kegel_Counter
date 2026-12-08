import { cx } from '@/lib/cx'

/** The "not medical advice" note, shown in onboarding and Settings. */
export function Disclaimer({ className }: { className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-4 text-sm text-ink-2 grid gap-2.5', className)}>
      <p>
        <strong className="text-ink">This app is not medical advice.</strong> It offers general pelvic-floor exercises for men and does not diagnose or
        treat erectile dysfunction, premature ejaculation or any other condition.
      </p>
      <p>
        See a doctor first, or alongside training, if you have new or worsening erection problems (they can be an early sign of heart or blood-vessel
        disease, diabetes or low testosterone), pelvic, testicular or penile pain, pain on ejaculation, blood in urine or semen, or have had prostate or
        pelvic surgery.
      </p>
      <p>Stop and get advice if the exercises cause pain, or if anything gets worse.</p>
    </div>
  )
}
