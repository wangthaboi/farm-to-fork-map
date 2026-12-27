import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Crop, drawing } from '../crops'
import { Bars, LineChart, Months } from '../components/Charts'
import { Pick } from '../components/Market'
import { Ladder, PERIODS, PriceTag, Trend, Wanted } from '../components/Prices'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { LEVELS, ROLES } from '../options'
import { withParam } from '../search'
import { Notice, useLoad } from '../ui'

function Product({ name, months }) {
  const [all, setAll] = useState(false)
  const { t, money, number, date, month } = useI18n()
  const { data, error } = useLoad(() => api(`/prices?product=${encodeURIComponent(name)}&months=${months}`), [name, months])
  if (!data) return <Notice error={error} />
  if (!data.levels.length) return <p>{t('No prices in this period. Choose a longer one.')}</p>
  const at = (level) => data.levels.find((l) => l.level === level)
  const [farm, shop] = [at('farm_gate'), at('retail')]
  const lead = data.markets.find((m) => m.level === 'mandi') ?? data.latest[0]
  const crop = encodeURIComponent(name)
  return (
    <>
      <section className="price-top">
        <div>
          <Crop name={drawing(name)} />
          {lead
            ? <><p className="big-price">{money(lead.price)}<small> / {t(lead.unit)}</small></p><p>{t(LEVELS[lead.level].label)}{lead.place && `, ${lead.place}`}</p><p className="muted">{date(lead.on_date)}{lead.source && ` · ${lead.source}`}</p><p className="mt-2"><PriceTag label={lead.label} /></p></>
            : <><p className="big-price">{money(data.levels[0].median)}<small> / {t(data.unit)}</small></p><p>{t(LEVELS[data.levels[0].level].label)}</p><p className="muted">{t(PERIODS[months])}</p><p className="mt-2"><PriceTag label={data.levels[0].label} /></p></>}
        </div>
        <div className="min-w-0"><Trend data={data} /></div>
      </section>
      <HowToRead />

      <section className="grid gap-x-16 gap-y-10 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <h2>{t('From farm to shop')}</h2>
          <p className="mt-1 font-semibold">{t(PERIODS[months])} <PriceTag label="indicative" /></p>
          {farm && shop && <p className="mb-5 mt-1 max-w-lg">{t('Shoppers usually paid {retail}. The farmer got {farm}, which is {share}% of that.', { retail: money(shop.median), farm: money(farm.median), share: number((farm.median / shop.median) * 100, 0) })}</p>}
          <Ladder data={data} />
        </div>
        {data.demand && (
          <div>
            <h2>{t('Wanted against for sale')}</h2>
            <div className="mt-5"><Wanted demand={data.demand} /></div>
            <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2"><Link className="link" to={`/requirements?crop=${crop}`}>{t('What buyers need')}</Link><Link className="link" to={`/market?crop=${crop}`}>{t('Produce for sale')}</Link></p>
          </div>
        )}
      </section>

      {data.seasons && (
        <section>
          <h2>{t('Through the year')}</h2>
          <p className="muted mb-4">{t('Usual price in each month, {level}, {from} to {to}', { level: t(LEVELS[data.seasons.level].label), from: date(data.seasons.from), to: date(data.seasons.to) })}</p>
          <LineChart height={220} label={t('Usual price in each month')} day={(d) => month(Number(d.slice(5, 7)))} tick={(d) => month(Number(d.slice(5, 7)))}
            series={[{ key: 'usual', label: '', color: 'var(--mandi)', points: data.seasons.months.map((price, i) => ({ date: `2001-${String(i + 1).padStart(2, '0')}-01`, price })).filter((p) => p.price !== null) }]} />
        </section>
      )}

      {data.markets.length > 0 && (
        <section>
          <h2>{t('Market by market')}</h2>
          <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={t('Market by market')}>
            <table className="table quotes">
              <thead><tr>{['Market', 'Level', 'Price', 'Date', 'Source'].map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
              <tbody>{data.markets.slice(0, all ? undefined : 6).map((m) => <tr key={m.id}><th scope="row">{m.place}{m.district && <span className="block font-normal text-muted-foreground">{m.district.name}</span>}</th><td data-label={t('Level')}>{t(LEVELS[m.level].label)}</td><td data-label={t('Price')} className="whitespace-nowrap"><b className="text-base">{money(m.price)}</b> / {t(m.unit)}</td><td data-label={t('Date')} className="whitespace-nowrap">{date(m.on_date)}</td><td>{m.source}<span className="block"><PriceTag label={m.label} /></span></td></tr>)}</tbody>
            </table>
          </div>
          {!all && data.markets.length > 6 && <button type="button" className="link mt-4" onClick={() => setAll(true)}>{t('Show all {n}', { n: number(data.markets.length) })}</button>}
        </section>
      )}
    </>
  )
}

/** What the three labels mean, before the first of them is needed. */
function HowToRead() {
  const { t } = useI18n()
  return (
    <details className="fold !mt-6"><summary>{t('How to read these prices')}<Icon name="down" size={18} className="turn" /></summary>
      <dl className="mt-2 max-w-2xl space-y-3">
        <div><dt><PriceTag label="latest" /></dt><dd className="mt-1">{t('Reported by the government’s Agmarknet service in the past 7 days.')}</dd></div>
        <div><dt><PriceTag label="indicative" /></dt><dd className="mt-1">{t('A guide: written down by our team or a producer, a mandi price older than 7 days, or the usual price over a longer time.')}</dd></div>
        <div><dt><PriceTag label="historical" /></dt><dd className="mt-1">{t('More than 90 days old.')}</dd></div>
        <div><dd>{t('Demand and searches are shown only when they rest on at least 3 records, so no single buyer can be identified.')}</dd></div>
      </dl>
    </details>
  )
}

/** What buyers ask for, look for and pay across the whole site. Each part shows only when it rests on real records. */
function Everything() {
  const { t, number, quantity } = useI18n()
  const { data: x } = useLoad(() => api('/insights'))
  if (!x) return null
  const lists = [
    ['Wanted, but nobody on the map sells it', x.unmet_searches.map((s) => ({ key: s.term, label: s.term, value: s.searches }))],
    ['Most searched', x.top_searches.map((s) => ({ key: s.term, label: s.term, value: s.searches }))],
    ['Most viewed profiles', x.most_viewed.map((v) => ({ key: v.id, label: <Link className="link tap" to={`/profiles/${v.id}`}>{v.name}</Link>, value: v.views }))],
    ['Who is asking', Object.entries(x.buyers).map(([key, n]) => ({ key, label: t(ROLES[key].label), value: n }))],
  ].filter(([, rows]) => rows.length)
  const { deals } = x
  const facts = [
    ['Closed deals that were delivered', deals.delivered_share != null && `${number(deals.delivered_share * 100, 0)}% (${number(deals.closed)})`],
    ['Average days from enquiry to agreement', deals.days_to_agree != null && number(deals.days_to_agree)],
    ['Agreed price against first offer', deals.price_against_offer != null && `${number(deals.price_against_offer * 100, 0)}%`],
  ].filter(([, value]) => value)
  if (!x.season.length && !x.demand.length && !lists.length) return null
  return (
    <>
      {x.season.length > 0 && (
        <section><h2>{t('When produce is available')}</h2><p className="muted mb-4">{t('Numbers show how many producers have it that month.')}</p><Months rows={x.season.map((s) => ({ key: s.product, label: t(s.product), values: s.months }))} /></section>
      )}
      {x.demand.length > 0 && (
        <section>
          <h2>{t('Demand against production')}</h2>
          <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={t('Demand against production')}>
            <table className="table quotes">
              <thead><tr>{['Product', 'Asked for', 'Enquiries', 'Yearly production on the map'].map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
              <tbody>{x.demand.map((d) => <tr key={d.product + d.unit}><th scope="row">{t(d.product)}</th><td data-label={t('Asked for')}>{quantity(d.wanted, d.unit)}</td><td data-label={t('Enquiries')}>{number(d.enquiries)}</td><td data-label={t('Yearly production on the map')}>{d.capacity != null ? quantity(d.capacity, d.unit) : t('Not added yet')}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
      {facts.length > 0 && <section><h2>{t('How deals go')}</h2><dl className="facts mt-4 sm:!grid-cols-3">{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd className="text-2xl">{value}</dd></div>)}</dl></section>}
      {lists.length > 0 && <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">{lists.map(([title, rows]) => <section key={title}><h2 className="mb-4">{t(title)}</h2><Bars rows={rows} /></section>)}</div>}
    </>
  )
}

export default function PricesPage() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data: products, error } = useLoad(() => api('/prices/products'))
  const months = PERIODS[params.get('months')] ? Number(params.get('months')) : 12
  const set = (key, value) => setParams(withParam(params, key, value), { replace: true })
  const name = params.get('crop') || products?.[0]
  return (
    <div className="page !space-y-12">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="mr-auto">{t('Prices')}</h1>
          <Pick label="Period" all="Past year" value={months === 12 ? '' : months} options={[[3, t('Past 3 months')], [24, t('Past 2 years')], [60, t('Past 5 years')]]} onChange={(v) => set('months', v)} />
        </div>
        {products?.length > 0 && <div className="crop-row" role="group" aria-label={t('Product')}>{products.slice(0, 24).map((p) => <button key={p} type="button" aria-pressed={p === name} onClick={() => set('crop', p)}><Crop name={drawing(p)} />{t(p)}</button>)}</div>}
      </div>
      <Notice error={error} />
      {products?.length === 0 && <section className="empty"><div><h2>{t('No prices recorded yet')}</h2><p className="mt-2 max-w-md">{t('Mandi prices and the prices producers share appear here, each with its source and date.')}</p></div></section>}
      {name && <Product key={name} name={name} months={months} />}
      <Everything />
    </div>
  )
}
