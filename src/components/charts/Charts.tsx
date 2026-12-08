import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

// Thin wrappers around Recharts with the app's chart conventions:
// one y-axis, recessive grid, 2px lines, rounded bar ends, hover tooltip, animated entry.

const AXIS = { stroke: 'var(--ink-3)', fontSize: 11, tickLine: false, axisLine: false } as const

type Row = Record<string, string | number | null | undefined>

interface TipProps {
  active?: boolean
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown; color?: string; name?: unknown }>
  label?: unknown
  unit?: string
  labelFormat?: (l: string) => string
}

function TooltipBox({ active, payload, label, unit, labelFormat }: TipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass border border-line rounded-xl px-3 py-2 text-xs shadow-lg">
      <div className="text-ink-3 mb-1">{labelFormat ? labelFormat(String(label)) : String(label)}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-2 text-ink">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="tabular">
            {p.value == null ? '–' : Number(p.value).toLocaleString(undefined, { maximumFractionDigits: 1 })}
            {unit ? ` ${unit}` : ''}
          </span>
          {payload.length > 1 && <span className="text-ink-3">{String(p.name)}</span>}
        </div>
      ))}
    </div>
  )
}

interface Common {
  data: Row[]
  x: string
  unit?: string
  height?: number
  xFormat?: (v: string) => string
  labelFormat?: (v: string) => string
  yDomain?: [number | 'auto', number | 'auto']
}

export function BarSeries({ data, x, y, color = 'var(--chart-1)', unit, height = 170, xFormat, labelFormat, name }: Common & { y: string; color?: string; name?: string }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey={x} {...AXIS} tickFormatter={xFormat} interval="preserveStartEnd" minTickGap={14} />
          <YAxis {...AXIS} width={44} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => <TooltipBox active={p.active} payload={p.payload} label={p.label} unit={unit} labelFormat={labelFormat} />} />
          <Bar dataKey={y} name={name ?? y} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={900} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function TrendLine({
  data,
  x,
  y,
  color = 'var(--chart-1)',
  unit,
  height = 170,
  xFormat,
  labelFormat,
  yDomain,
  area = true,
  step,
  name,
}: Common & { y: string; color?: string; area?: boolean; step?: boolean; name?: string }) {
  const id = `g-${y}-${color.replace(/[^a-z0-9]/gi, '')}`
  const Chart = area ? AreaChart : LineChart
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={0.28} />
              <stop offset="1" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey={x} {...AXIS} tickFormatter={xFormat} interval="preserveStartEnd" minTickGap={18} />
          <YAxis {...AXIS} width={44} domain={yDomain ?? [0, 'auto']} allowDecimals={false} />
          <Tooltip cursor={{ stroke: 'var(--ink-3)', strokeDasharray: '3 3' }} content={(p) => <TooltipBox active={p.active} payload={p.payload} label={p.label} unit={unit} labelFormat={labelFormat} />} />
          {area ? (
            <Area
              type={step ? 'stepAfter' : 'monotone'}
              dataKey={y}
              name={name ?? y}
              stroke={color}
              strokeWidth={2}
              fill={`url(#${id})`}
              dot={data.length < 16 ? { r: 3, fill: color, stroke: 'var(--bg-2)', strokeWidth: 2 } : false}
              activeDot={{ r: 5, stroke: 'var(--bg-2)', strokeWidth: 2 }}
              connectNulls
              animationDuration={1000}
            />
          ) : (
            <Line
              type={step ? 'stepAfter' : 'monotone'}
              dataKey={y}
              name={name ?? y}
              stroke={color}
              strokeWidth={2}
              dot={data.length < 16 ? { r: 3, fill: color, stroke: 'var(--bg-2)', strokeWidth: 2 } : false}
              activeDot={{ r: 5 }}
              connectNulls
              animationDuration={1000}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  )
}

/** Several series sharing ONE axis and unit (e.g. hold seconds per exercise). */
export function MultiLine({ data, x, series, unit, height = 190, xFormat, labelFormat, yDomain }: Common & { series: Array<{ key: string; label: string; color: string }> }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey={x} {...AXIS} tickFormatter={xFormat} interval="preserveStartEnd" minTickGap={18} />
          <YAxis {...AXIS} width={44} domain={yDomain ?? [0, 'auto']} allowDecimals={false} />
          <Tooltip cursor={{ stroke: 'var(--ink-3)', strokeDasharray: '3 3' }} content={(p) => <TooltipBox active={p.active} payload={p.payload} label={p.label} unit={unit} labelFormat={labelFormat} />} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={{ r: 3, fill: s.color, stroke: 'var(--bg-2)', strokeWidth: 2 }}
              activeDot={{ r: 5 }}
              connectNulls
              animationDuration={1000}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
