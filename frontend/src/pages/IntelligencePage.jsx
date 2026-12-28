import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Crop, drawing } from '../crops'
import { Months } from '../components/Charts'
import { Verified } from '../components/Market'
import { Mark, PERIODS, PriceTag, Trend, Wanted } from '../components/Prices'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { LEVELS, SECTORS, TYPES } from '../options'
import { Loading, Notice, useLoad } from '../ui'

const STAGES = {
  nursery: ['Tree nursery', 'nursery'], grow: ['Farmers and groups', 'farmer'], care: ['Veterinary centre', 'veterinary'], chill: ['Milk chilling', 'milk_chilling'], keep: ['Godown', 'godown'], gather: ['Village aggregator', 'aggregator'], collect: ['Collection centre', 'collection'], store: ['Cold storage', 'cold_storage'],
  process: ['Processor', 'processing'], wholesale: ['Wholesaler or mandi', 'wholesaler'], export: ['Exporter', 'exporter'], retail: ['Shop, hotel or canteen', 'retailer'],
}

function Opportunity({ item }) {
  const { t, date } = useI18n()
  const more = [['Who could act', item.stakeholders], ['What could help', item.intervention], ['What it could open up', item.potential]].filter(([, words]) => words)
  return (
    <li className="chance">
      <div>
        <h3>{item.gap}</h3>
        <p className="muted mt-1">{[item.commodity && t(item.commodity.name), item.district?.name, date(item.updated_at)].filter(Boolean).join(' · ')}</p>
      </div>
      <div>
        <p>{item.evidence}</p>
        {more.length > 0 && <dl className="facts mt-5">{more.map(([label, words]) => <div key={label}><dt>{t(label)}</dt><dd className="!font-medium">{words}</dd></div>)}</dl>}
      </div>
    </li>
  )
}

const Honest = () => <p className="max-w-2xl">{useI18n().t('These are gaps worth looking into, written by our team from the records on this site. They are not confirmed investments and nobody promises a return.')}</p>

export default function IntelligencePage() {
  const { t, number } = useI18n()
  const { data, error } = useLoad(() => Promise.all([api('/intelligence'), api('/opportunities')]))
  if (!data) return <Loading error={error} />
  const [crops, chances] = data
  return (
    <div className="page !space-y-14">
      <div>
        <h1>{t('Supply chains, crop by crop')}</h1>
        <p className="mt-3 max-w-2xl text-lg">{t('Who grows it, who moves and processes it, what the price does on the way, and where a link is missing.')}</p>
      </div>
      {Object.entries(SECTORS).map(([key, sector]) => [key, sector, crops.filter((c) => c.category === key)]).filter(([, , list]) => list.length).map(([key, sector, list]) => (
        <section key={key}>
          <h2>{t(sector.label)}</h2>
          <ul className="crops mt-3">
            {list.map((c) => (
              <li key={c.id}><Link to={`/intelligence/${c.id}`}><Crop name={drawing(c.name)} /><span><b>{t(c.name)}</b>
                <span className="muted block">{c.producers + c.businesses ? <>{t(c.producers === 1 ? '1 producer' : '{n} producers', { n: number(c.producers) })}{c.businesses > 0 && ` · ${t(c.businesses === 1 ? '1 business' : '{n} businesses', { n: number(c.businesses) })}`}</> : t('Nobody mapped yet')}</span></span></Link></li>
            ))}
          </ul>
        </section>
      ))}
      <section>
        <h2 className="text-3xl">{t('Opportunities')}</h2>
        <div className="mt-3">{chances.length ? <Honest /> : <p className="max-w-2xl">{t('Our team publishes gaps here once there are enough records to show one.')}</p>}</div>
        {chances.length > 0 && <ul className="chances">{chances.map((x) => <Opportunity key={x.id} item={x} />)}</ul>}
      </section>
      <p><Link className="link text-lg" to="/explore">{t('See everyone on the map')}</Link></p>
    </div>
  )
}

// A price step named in the middle of a sentence.
const inside = (t, level) => t(LEVELS[level].label).toLowerCase()

/** Every recorded price along the chain, each with its rise since the one before it. */
const steps = (page) => page.chain.flatMap((s) => s.prices).map((p, i, all) => ({ ...p, from: all[i - 1]?.level, rise: i ? p.median - all[i - 1].median : 0 }))

/** The way a crop travels. Pressing a stage shows who is there. */
function Chain({ page }) {
  const { t, money, number } = useI18n()
  const [open, setOpen] = useState(() => page.chain.find((s) => s.count)?.stage)
  const stage = page.chain.find((s) => s.stage === open)
  const prices = steps(page)
  let seen = 0
  return (
    <>
      {prices.length > 0 && <p className="mt-2">{t(PERIODS[12])} <PriceTag label="indicative" /></p>}
      <ol className="chain">
        {page.chain.map((s, i) => {
          const [label, icon] = STAGES[s.stage]
          const here = prices.slice(seen, seen += s.prices.length)
          const next = page.chain[i + 1]
          return (
            <li key={s.stage} data-empty={!s.count} data-gap={!s.count || (!!next && !next.count)}>
              <button type="button" aria-expanded={open === s.stage} onClick={() => setOpen(s.stage)}>
                <i><Icon name={icon} size={24} /></i>
                <span><b>{t(s.stage === 'process' && page.category === 'tea' ? 'Tea factory' : label)}</b>
                  <span className="muted block">{s.count ? t('{n} mapped', { n: number(s.count) }) : t('Nobody mapped yet')}</span>
                  {here.map((p) => (
                    <span key={p.level} className="chain-price">{here.length > 1 && `${t(LEVELS[p.level].label)} `}<b>{money(p.median)}</b>
                      {p.rise > 0 && <small>{t('{amount} since {step}', { amount: `+${money(p.rise)}`, step: inside(t, p.from) })}</small>}</span>
                  ))}</span>
              </button>
            </li>
          )
        })}
        <li><div><i><Icon name="user" size={24} /></i><span><b>{t('Consumer')}</b></span></div></li>
      </ol>
      {stage && (
        <div className="chain-people" aria-live="polite">
          <h3>{t(STAGES[stage.stage][0])}</h3>
          {stage.people.length > 0 && <ul className="people">{stage.people.map((p) => <li key={p.id}><i><Icon name={p.type} size={22} /></i><span className="min-w-0"><Link className="link" to={`/profiles/${p.id}`}>{p.name}</Link><span className="block text-sm">{t(TYPES[p.type].label)}, {p.district}</span></span><span className="side"><Verified yes={p.verified} /></span></li>)}</ul>}
          {stage.count > stage.people.length && <p className="mt-3"><Link className="link" to={`/explore?crop=${encodeURIComponent(page.name)}`}>{t('See all {n} on the map', { n: number(stage.count) })}</Link></p>}
          {!stage.count && <p className="mt-2 max-w-xl">{t('Nobody at this step is on the map for this crop. They may exist: tell us, or add your own business.')} <Link className="link in-text" to="/dashboard?tab=profiles">{t('Add your business')}</Link></p>}
          {stage.unsaid > 0 && <p className="muted mt-3">{t(stage.unsaid === 1 ? '1 more is mapped at this step, but has not said which crops it handles.' : '{n} more are mapped at this step, but have not said which crops they handle.', { n: number(stage.unsaid) })}</p>}
        </div>
      )}
    </>
  )
}

/** Sentences worked out from the figures on this page, nothing more. */
function Notes({ page }) {
  const { t, money, quantity } = useI18n()
  const missing = page.chain.filter((s) => !s.count)
  const [jump] = steps(page).sort((a, b) => b.rise - a.rise)
  const { wanted, for_sale: sale, unit } = page.market
  const notes = [
    missing.length > 0 && t('Missing from the map: {names}.', { names: missing.map((s) => t(STAGES[s.stage][0])).join(', ') }),
    jump?.rise > 0 && t('The price rises most between {a} and {b}: {amount} a {unit}.', { a: inside(t, jump.from), b: inside(t, jump.level), amount: money(jump.rise), unit: t(page.price.unit) }),
    wanted > sale && t('Buyers want {wanted}. Only {sale} is for sale.', { wanted: quantity(wanted, unit), sale: quantity(sale, unit) }),
  ].filter(Boolean)
  return notes.length > 0 && <ul className="stand-out">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
}

export function CropPage() {
  const { id } = useParams()
  const { t, number, quantity, money } = useI18n()
  const { data: page, error } = useLoad(() => api(`/intelligence/${id}`), [id])
  if (!page || page.id !== Number(id)) return <Loading error={error} />
  const crop = encodeURIComponent(page.name)
  const growers = page.regions.reduce((n, r) => n + r.producers, 0)
  const newest = new Map()
  for (const e of page.estimates) if (!newest.has(e.district.name)) newest.set(e.district.name, e)
  const places = [...new Set([...page.regions.map((r) => r.district), ...newest.keys()])].map((name) => ({ name, own: page.regions.find((r) => r.district === name), official: newest.get(name) }))
  const seasons = [['harvest', 'Harvest', page.harvest], ['sowing', 'Sowing', page.sowing]].filter(([, , values]) => values.some(Boolean)).map(([key, label, values]) => ({ key, label: t(label), values }))
  return (
    <div className="page !space-y-14">
      <div className="crop-head">
        <Crop name={drawing(page.name)} big />
        <div>
          <p><Link className="link" to="/intelligence">{t('All crops')}</Link></p>
          <h1 className="mt-2">{t(page.name)}</h1>
          <p className="mt-2 text-lg">{growers ? t(growers === 1 ? '1 producer mapped, in {d} districts' : '{n} producers mapped, in {d} districts', { n: number(growers), d: number(page.regions.length) }) : t('No producer of this crop is on the map yet.')}</p>
        </div>
      </div>

      <section>
        <h2 className="text-3xl">{t('From farm to consumer')}</h2>
        <Chain page={page} />
        <Notes page={page} />
      </section>

      {places.length > 0 && (
        <section>
          <h2>{t('Where it grows')}</h2>
          <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={t('Where it grows')}>
            <table className="table quotes">
              <thead><tr>{['District', 'Producers on the map', 'Their yearly harvest', 'Whole district'].map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
              <tbody>
                {places.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">{p.name}</th>
                    <td data-label={t('Producers on the map')}>{number(p.own?.producers ?? 0)}</td>
                    <td data-label={t('Their yearly harvest')}>{p.own?.quantity ? <>{quantity(p.own.quantity, p.own.unit)} <Mark kind="user" /></> : t('Not added yet')}</td>
                    <td data-label={t('Whole district')}>{p.official ? <>{quantity(p.official.quantity, p.official.unit)} <Mark kind={p.official.verified ? 'verified' : 'estimated'} /><span className="muted block">{p.official.year}, {p.official.source_url ? <a className="link in-text" href={p.official.source_url} target="_blank" rel="noreferrer">{p.official.source}</a> : p.official.source}</span></> : t('Not added yet')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {page.clusters.length > 0 && (
        <section>
          <h2>{t('Clusters')}</h2>
          <ul className="rows">{page.clusters.map((c) => (
            <li key={c.id} className="!py-4"><Icon name="cluster" size={22} className="mt-0.5 text-forest" /><span className="min-w-0"><Link className="link" to={`/explore?cluster=${c.id}`}>{c.name}</Link>
              <span className="block text-sm">{[c.district, t(c.members.length === 1 ? '1 member' : '{n} members', { n: number(c.members.length) }), ...c.yearly.map((y) => t('{amount} a year', { amount: quantity(y.quantity, y.unit) }))].join(' · ')}</span></span></li>
          ))}</ul>
        </section>
      )}

      {seasons.length > 0 && <section><h2>{t('When')}</h2><p className="muted mb-4">{t('Numbers show how many producers sow or harvest that month.')}</p><Months rows={seasons} /></section>}

      <section>
        <div className="mb-5 flex flex-wrap items-baseline gap-x-6 gap-y-1"><h2 className="mr-auto">{t('Price over the past year')}</h2><Link className="link tap" to={`/prices?crop=${crop}`}>{t('All prices for this crop')}</Link></div>
        <Trend data={page.price} />
      </section>

      <section className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <div>
          <h2>{t('Wanted against for sale')}</h2>
          <div className="mt-5"><Wanted demand={page.market} /></div>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2"><Link className="link" to={`/requirements?crop=${crop}`}>{t('What buyers need')}</Link><Link className="link" to={`/market?crop=${crop}`}>{t('Produce for sale')}</Link></p>
        </div>
        <div>
          <h2>{t('Where it goes')}</h2>
          {page.destinations.length > 0 ? <ul className="mt-4 flex flex-wrap gap-2">{page.destinations.map((d) => <li key={d.name} className="tag !px-4 !py-2 !text-sm">{d.name}</li>)}</ul> : <p className="muted mt-3">{t('No destination recorded yet.')}</p>}
          {page.routes.length > 0 && (
            <ul className="rows mt-4">{page.routes.map((r) => (
              <li key={r.id} className="!py-4"><Icon name="transport" size={22} className="mt-0.5 text-clay" /><span className="min-w-0"><Link className="link" to={`/profiles/${r.profile_id}`}>{r.name}</Link>
                <span className="block text-sm">{r.stops.map((s) => s.name).join(' → ')}</span>
                <span className="muted block">{[r.km && `${number(r.km)} ${t('km')}`, r.cost ? `${t('Transport cost')} ${money(r.cost)}` : t('Transport cost not recorded')].filter(Boolean).join(' · ')}</span></span></li>
            ))}</ul>
          )}
        </div>
      </section>

      {page.opportunities.length > 0 && <section><h2 className="text-3xl">{t('Opportunities')}</h2><div className="mt-3"><Honest /></div><ul className="chances">{page.opportunities.map((x) => <Opportunity key={x.id} item={x} />)}</ul></section>}
      <Notice error={error} />
      <p><Link className="link text-lg" to={`/explore?crop=${crop}`}>{t('See this crop on the map')}</Link></p>
    </div>
  )
}
