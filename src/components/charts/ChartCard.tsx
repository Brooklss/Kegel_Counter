import { useState } from 'react'
import { Card } from '@/components/ui'

export interface TableColumn<T> {
  key: keyof T & string
  label: string
  format?: (v: T[keyof T]) => string
}

/** Card wrapper for every chart: title, optional legend, and an accessible table view. */
export function ChartCard<T extends object>({
  title,
  subtitle,
  legend,
  rows,
  columns,
  children,
  empty,
}: {
  title: string
  subtitle?: string
  legend?: Array<{ label: string; color: string }>
  rows: T[]
  columns: TableColumn<T>[]
  children: React.ReactNode
  empty?: string
}) {
  const [table, setTable] = useState(false)
  const hasData = rows.length > 0
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="font-medium">{title}</h3>
          {subtitle && <p className="text-xs text-ink-3 mt-0.5">{subtitle}</p>}
        </div>
        {hasData && (
          <button type="button" onClick={() => setTable(!table)} className="text-xs text-ink-3 hover:text-ink-2 shrink-0 h-7 px-2 rounded-lg hover:bg-surface-2">
            {table ? 'Chart' : 'Table'}
          </button>
        )}
      </div>
      {legend && legend.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-2 text-xs text-ink-2">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: l.color }} aria-hidden="true" />
              {l.label}
            </li>
          ))}
        </ul>
      )}
      {!hasData ? (
        <div className="h-40 grid place-items-center text-sm text-ink-3 text-center px-6">{empty ?? 'No data yet. Finish a session to see this fill in.'}</div>
      ) : table ? (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-sm tabular">
            <thead className="text-ink-3 text-xs text-left sticky top-0 bg-bg-2">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="py-1.5 font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  {columns.map((c) => (
                    <td key={c.key} className="py-1.5 text-ink-2">
                      {c.format ? c.format(r[c.key]) : String(r[c.key] ?? '–')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </Card>
  )
}
