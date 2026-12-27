import { LineChart, LINE } from './Charts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { LEVELS } from '../options'

/** What each choice of period covers. Every middle price says which one it is about. */
export const PERIODS = { 3: 'Usual price in the past 3 months', 12: 'Usual price in the past year', 24: 'Usual price in the past 2 years', 60: 'Usual price in the past 5 years' }

const LABELS = { latest: 'Latest mandi price', indicative: 'Indicative', historical: 'Historical' }
const MARKS = { verified: 'Verified', estimated: 'Estimated', user: 'Reported by producers' }

/** How far a price can be trusted. */
export const PriceTag = ({ label }) => <span className="mark" data-mark={label}>{useI18n().t(LABELS[label])}</span>

/** Where a supply chain figure comes from. */
export const Mark = ({ kind }) => <span className="mark" data-mark={kind}>{kind === 'verified' && <Icon name="verified" size={15} />}{useI18n().t(MARKS[kind])}</span>

/** Prices over time for the levels that have a history. */
export function Trend({ data }) {
  const { t, date, month } = useI18n()
  const series = Object.keys(LINE).map((key) => ({ key, label: t(LEVELS[key].label), color: LINE[key], points: data.trend.filter((x) => x.level === key) })).filter((s) => s.points.length > 1)
  if (!series.length) return <p className="muted">{t('A chart appears here once there are prices from two different days.')}</p>
  return <LineChart series={series} label={t('Price over time. Use the arrow keys to read each day.')} day={date} tick={(d) => month(new Date(d).getMonth() + 1)} />
}

/** The usual price at each step from farm to shop, one bar each. The heading above it names the period. */
export function Ladder({ data }) {
  const { t, money, number } = useI18n()
  const top = Math.max(...data.levels.map((l) => l.median))
  return (
    <ol className="ladder">
      {data.levels.map((l) => (
        <li key={l.level}>
          <span className="font-semibold">{t(LEVELS[l.level].label)}</span>
          <span className="track"><i style={{ width: `${(l.median / top) * 100}%` }} /></span>
          <b>{money(l.median)}<small> / {t(data.unit)}</small></b>
          <span className="muted">{l.low < l.high && `${money(l.low)} – ${money(l.high)} · `}{t(l.records === 1 ? '1 record' : '{n} records', { n: number(l.records) })} · {l.sources.map((s) => t(s)).join(', ')} {l.label === 'historical' && <PriceTag label={l.label} />}</span>
        </li>
      ))}
    </ol>
  )
}

export function Wanted({ demand }) {
  const { t, quantity, number } = useI18n()
  const top = Math.max(demand.wanted, demand.for_sale) || 1
  return (
    <ul className="bars">
      <li><span>{t('Buyers want')}</span><b>{quantity(demand.wanted, demand.unit)}</b><i className="want" style={{ width: `${Math.max(1, (demand.wanted / top) * 100)}%` }} /><small>{t(demand.requirements === 1 ? '1 open request' : '{n} open requests', { n: number(demand.requirements) })}</small></li>
      <li><span>{t('For sale now')}</span><b>{quantity(demand.for_sale, demand.unit)}</b><i style={{ width: `${Math.max(1, (demand.for_sale / top) * 100)}%` }} /><small>{t(demand.listings === 1 ? '1 listing' : '{n} listings', { n: number(demand.listings) })}</small></li>
    </ul>
  )
}
