import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'

// Checked for colour-blind readers in this order. A level keeps its colour whatever else is shown, and each line is named too.
export const LINE = { mandi: 'var(--mandi)', wholesale: 'var(--wholesale)', retail: 'var(--retail)' }

function useWidth() {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  return [box, width]
}

/** Round steps that cover low to high in about four lines. */
function scale(low, high) {
  const rough = (high - low || high || 1) / 4
  const ten = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough)
  const from = Math.max(0, Math.floor(low / step) * step), to = Math.ceil(high / step) * step
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step)
}

/** series: [{ key, label, color, points: [{ date, price }] }]. Point at it, or focus it and use the arrow keys, to read one day. */
export function LineChart({ series, label, day, tick, height = 270 }) {
  const { money } = useI18n()
  const [box, width] = useWidth()
  const [at, setAt] = useState(null)
  const days = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort()
  const times = days.map((d) => +new Date(d))
  const prices = series.flatMap((s) => s.points.map((p) => p.price))
  const lines = scale(Math.min(...prices), Math.max(...prices))
  const named = series.length > 1 && width > 560
  const pad = { left: 58, right: named ? 116 : 14, top: 12, bottom: 30 }
  const x = (time) => pad.left + ((time - times[0]) / (times.at(-1) - times[0] || 1)) * (width - pad.left - pad.right)
  const y = (price) => pad.top + (1 - (price - lines[0]) / (lines.at(-1) - lines[0] || 1)) * (height - pad.top - pad.bottom)
  const every = Math.max(1, Math.ceil(days.length / (width < 560 ? 4 : 7)))
  const nearest = (event) => {
    const time = event.clientX - box.current.getBoundingClientRect().left
    setAt(times.reduce((best, _, i) => (Math.abs(x(times[i]) - time) < Math.abs(x(times[best]) - time) ? i : best), 0))
  }
  const keys = (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setAt(Math.min(days.length - 1, Math.max(0, (at ?? (move > 0 ? -1 : days.length)) + move)))
  }
  // Names at the line ends, pushed apart when the lines finish close together.
  const ends = series.map((s) => ({ ...s, y: y(s.points.at(-1).price) })).sort((a, b) => a.y - b.y)
  ends.forEach((end, i) => { if (i) end.y = Math.max(end.y, ends[i - 1].y + 19) })
  const shown = at !== null && series.map((s) => [s, s.points.find((p) => p.date === days[at])]).filter(([, p]) => p)
  return (
    <figure className="chart">
      {series.length > 1 && <figcaption className="chart-key">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}</figcaption>}
      <div ref={box} className="relative" style={{ height }} tabIndex={0} role="group" aria-label={label} onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setAt(null)} onKeyDown={keys} onBlur={() => setAt(null)}>
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            {lines.map((v) => <g key={v}><line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} className="chart-line" /><text x={pad.left - 10} y={y(v) + 4} textAnchor="end">{money(v)}</text></g>)}
            {days.map((d, i) => (i % every === 0 && x(times[i]) < width - pad.right - 14) && <text key={d} x={x(times[i])} y={height - 8} textAnchor={i ? 'middle' : 'start'}>{tick(d)}</text>)}
            {at !== null && <line x1={x(times[at])} x2={x(times[at])} y1={pad.top} y2={height - pad.bottom} className="chart-cross" />}
            {series.map((s) => <polyline key={s.key} points={s.points.map((p) => `${x(+new Date(p.date))},${y(p.price)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />)}
            {shown && shown.map(([s, p]) => <circle key={s.key} cx={x(times[at])} cy={y(p.price)} r="5" fill={s.color} stroke="rgb(var(--c-surface))" strokeWidth="2" />)}
            {named && ends.map((s) => <g key={s.key}><line x1={width - pad.right + 6} x2={width - pad.right + 16} y1={s.y} y2={s.y} stroke={s.color} strokeWidth="3" strokeLinecap="round" /><text x={width - pad.right + 22} y={s.y + 5} className="chart-name">{s.label}</text></g>)}
          </svg>
        )}
        {shown && (
          <div className="chart-tip" aria-live="polite" style={{ left: Math.min(Math.max(x(times[at]), 84), width - 84) }}>
            <span>{day(days[at])}</span>
            {shown.map(([s, p]) => <span key={s.key}><i style={{ background: s.color }} /><b>{money(p.price)}</b> {series.length > 1 && s.label}</span>)}
          </div>
        )}
      </div>
    </figure>
  )
}

/** rows: [{ key, label, value, words }]. words: the amount as people read it. */
export function Bars({ rows }) {
  const { number } = useI18n()
  const top = Math.max(...rows.map((r) => r.value)) || 1
  return (
    <ul className="bars">
      {rows.map((r) => <li key={r.key}><span>{r.label}</span><b>{r.words ?? number(r.value)}</b><i style={{ width: `${Math.max(1, (r.value / top) * 100)}%` }} aria-hidden="true" /></li>)}
    </ul>
  )
}

/** Twelve months. values: a number for each; 0 means nothing. */
export function Months({ rows }) {
  const { t, month, number } = useI18n()
  const top = Math.max(1, ...rows.flatMap((r) => r.values))
  const now = new Date().getMonth()
  return (
    <div className="relative">
      <table className="months" aria-label={t('Month by month')}>
        <thead><tr><td />{rows[0].values.map((_, i) => <th key={i} scope="col" aria-label={month(i + 1, 'long')} aria-current={i === now ? 'date' : undefined}><span className="max-sm:hidden">{month(i + 1)}</span><span className="sm:hidden">{month(i + 1, 'narrow')}</span></th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.label}</th>{r.values.map((n, i) => <td key={i} data-strong={n / top > 0.75} style={n ? { background: `rgb(var(--c-heat) / ${n / top > 0.75 ? 0.92 : 0.15 + 0.45 * (n / top)})` } : undefined}>{n ? number(n) : <span className="sr-only">{number(0)}</span>}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
