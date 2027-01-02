import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { Mark } from '../components/Prices'
import Areas from '../map/Areas'
import LiveMap from '../map/LiveMap'
import { Districts, Focus, Pins } from '../map/Places'
import { CLUSTERS, FACILITIES, SECTORS, TYPES } from '../options'
import { useMeaning, withParam } from '../search'
import { Notice, useLoad } from '../ui'

const NONE = []
const VIEW = { center: [88.42, 27.1], zoom: 7.6, pitch: 45, bearing: 0 }
const KINDS = { producers: { label: 'Producers', test: (x) => x.producer }, buyers: { label: 'Buyers and processors', test: (x) => x.buyer }, services: { label: 'Facilities and services', test: (x) => !x.producer && !x.buyer } }
const PURPOSE_KIND = { producers: 'producers', buyers: 'buyers', buy: 'producers' }
const has = (p, text) => p.name.toLowerCase().includes(text) || p.products.some((x) => `${x.name} ${x.variety ?? ''} ${x.crop ?? ''}`.toLowerCase().includes(text))

/** The list the keyboard was in goes away when a cluster opens, so its name takes the focus. */
const toTitle = (title) => title?.focus({ preventScroll: true })

export default function ExplorePage({ foot }) {
  const { t, number, quantity } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data, error } = useLoad(() => Promise.all([api('/districts'), api('/profiles'), api('/commodities'), api('/clusters')]))
  const [districts, profiles, commodities, clusters] = data ?? [NONE, NONE, NONE, NONE]
  const asked = params.get('q') ?? ''
  const [text, setText] = useState(asked)
  const meaning = useMeaning(asked)
  const read = asked ? meaning : null // the same null every time: a new object would draw the pins again
  const [selected, setSelected] = useState(null)
  const [filtering, setFiltering] = useState(false)
  const [shaded, setShaded] = useState(true)
  const get = (key) => params.get(key) ?? ''
  const set = (key, ...clear) => (e) => {
    setSelected(null)
    setParams((old) => {
      const next = withParam(old, key, e.target.value)
      for (const name of [...clear, 'cluster']) next.delete(name)
      return next
    }, { replace: true })
  }

  useEffect(() => {
    setText(asked)
    setSelected(null)
  }, [asked])

  const crop = params.get('crop') ?? read?.crop ?? ''
  const kind = params.get('kind') ?? PURPOSE_KIND[read?.purpose] ?? ''
  const place = params.has('district') ? null : read?.place
  const area = get('district') ? [Number(get('district'))] : place?.districts
  const words = useDeferredValue((read?.text ?? '').toLowerCase())
  const inCategory = useMemo(() => new Set(commodities.filter((c) => c.category === get('category')).map((c) => c.name)), [commodities, get('category')])
  const found = useMemo(() => {
    const byName = words && profiles.some((p) => has(p, words)) // "Himalaya Growers" is a name; "show me farmers" is not
    return profiles.filter((p) => (
      (!crop || p.products.some((x) => x.crop === crop || x.name.toLowerCase() === crop.toLowerCase()))
      && (!get('category') || p.products.some((x) => inCategory.has(x.crop)))
      && (!kind || KINDS[kind]?.test(TYPES[p.type]))
      && (!get('type') || p.type === get('type'))
      && (!get('facility') || p.facilities.includes(get('facility')))
      && (!area || area.includes(p.district_id))
      && (!get('block') || p.block === get('block'))
      && (!get('village') || p.village === get('village'))
      && (!get('market') || p.markets.includes(get('market')))
      && (!words || (byName ? has(p, words) : !!read?.purpose))
    ))
  }, [profiles, params, read, words, inCategory])
  const cluster = clusters.find((c) => c.id === Number(get('cluster')))
  const shown = useMemo(() => {
    const members = cluster && new Set(cluster.members.map((m) => m.id))
    return members ? found.filter((p) => members.has(p.id)) : found
  }, [found, cluster])
  // The clusters of the people the filters leave on the map.
  const groups = useMemo(() => {
    const here = new Set(found.map((p) => p.id))
    return clusters.filter((c) => (!crop || !c.commodity || c.commodity === crop) && c.members.some((m) => here.has(m.id)))
  }, [clusters, found, crop])
  const chooseCluster = (id) => {
    setSelected(null)
    setParams((old) => withParam(old, 'cluster', id), { replace: true })
    document.getElementById('chosen-cluster')?.scrollIntoView({ block: 'nearest' })
  }

  const { data: detail } = useLoad(() => (selected ? api(`/profiles/${selected.id}`) : Promise.resolve(null)), [selected?.id])
  const choose = (p) => { setSelected(p); document.getElementById('chosen')?.scrollIntoView({ block: 'nearest' }) }
  const local = profiles.filter((p) => !area || area.includes(p.district_id))
  const unique = (list) => [...new Set(list.filter(Boolean))].sort()
  const crops = get('category') ? unique([...inCategory]) : unique([...commodities.map((c) => c.name), ...profiles.flatMap((p) => p.products.map((x) => x.crop ?? x.name))])
  const filters = [
    ['category', 'Sector', Object.entries(SECTORS).filter(([k]) => commodities.some((c) => c.category === k)).map(([k, x]) => [k, t(x.label)]), 'All sectors', ['crop']],
    ['crop', 'Product', crops.map((x) => [x, t(x)]), 'All products', []],
    ['kind', 'Who', Object.entries(KINDS).map(([k, x]) => [k, t(x.label)]), 'Everyone', ['type']],
    ['type', 'Type', Object.entries(TYPES).filter(([, x]) => !kind || KINDS[kind].test(x)).map(([k, x]) => [k, t(x.label)]), 'All types', []],
    ['facility', 'Facility', Object.entries(FACILITIES).filter(([k]) => profiles.some((p) => p.facilities.includes(k))).map(([k, x]) => [k, t(x.label)]), 'Any facility', []],
    ['district', 'District', districts.map((d) => [d.id, d.name]), 'All districts', ['block', 'village']],
    ['block', 'Block', unique(local.map((p) => p.block)).map((x) => [x, x]), 'All blocks', ['village']],
    ['village', 'Village', unique(local.filter((p) => !get('block') || p.block === get('block')).map((p) => p.village)).map((x) => [x, x]), 'All villages', []],
    ['market', 'Sells to', unique(profiles.flatMap((p) => p.markets)).map((x) => [x, x]), 'Any market', []],
  ].filter(([key, , options]) => options.length || get(key))
  const values = { crop, kind, district: area?.length === 1 ? area[0] : '' }
  const active = filters.filter(([key]) => get(key)).length
  const understood = [crop && t(crop), read?.kilos && `${number(read.kilos)} ${t('kg')}`, place && t(place.name)].filter(Boolean)

  return (
    <div className="explore">
      <h1 className="sr-only">{t('Marketplace map')}</h1>
      <LiveMap className="explore-map" label={t('Map of India with producers and their supply chain')} view={VIEW} scroll>
        <Districts districts={districts} />
        {shaded && <Areas areas={cluster ? [cluster] : groups} chosen={cluster} onSelect={chooseCluster} ready={!!data} />}
        <Pins profiles={shown} selected={selected} onSelect={choose} />
        <Focus selected={selected} routes={detail?.id === selected?.id ? detail?.routes : null} area={area} cluster={cluster} ready={!!data} />
      </LiveMap>
      <section aria-label={t('Search')} className="explore-side">
        <form role="search" onSubmit={(e) => { e.preventDefault(); setParams(text.trim() ? { q: text.trim() } : {}) }} className="flex gap-2">
          <input type="search" className="input !rounded-full !px-5" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} aria-label={t('What agricultural product, supplier, buyer or market are you looking for?')} placeholder={t('For example: 500 kg ginger')} />
          <button className="btn !px-4" aria-label={t('Search')}><Icon name="search" /></button>
        </form>
        <div className="flex items-center gap-3">
          <p className="mr-auto font-semibold" aria-live="polite">{data && (understood.length ? t('{n} for {what}', { n: number(shown.length), what: understood.join(', ') }) : t('{n} on the map', { n: number(shown.length) }))}</p>
          {(active > 0 || asked) && <button type="button" className="link text-sm" onClick={() => { setSelected(null); setParams({}) }}>{t('Clear')}</button>}
          <button type="button" className="btn-quiet !min-h-[2.75rem] !px-4" aria-expanded={filtering} aria-controls="filters" onClick={() => setFiltering(!filtering)}><Icon name="filter" size={18} />{t('Filters')}{active > 0 && ` (${number(active)})`}</button>
        </div>
        {filtering && (
          <div id="filters" className="grid grid-cols-2 gap-3">
            {filters.map(([key, label, options, all, clear]) => (
              <label key={key} className="text-sm font-semibold">{t(label)}
                <select className="input mt-1 font-normal" value={values[key] || get(key)} onChange={set(key, ...clear)}>
                  <option value="">{t(all)}</option>
                  {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
        <Notice error={error} />
        {cluster && !selected && (
          <article key={cluster.id} id="chosen-cluster" className="space-y-3 rounded-2xl p-5" style={{ background: 'var(--field)' }}>
            <div className="flex items-start gap-3">
              <h2 ref={toTitle} tabIndex={-1} className="mr-auto outline-none">{cluster.name}</h2>
              <button type="button" className="lit -m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full" aria-label={t('Close')} onClick={() => chooseCluster('')}><Icon name="close" /></button>
            </div>
            <p>{[t(CLUSTERS[cluster.kind].label), cluster.commodity && t(cluster.commodity), cluster.district].filter(Boolean).join(', ')}</p>
            {cluster.note && <p className="whitespace-pre-line">{cluster.note}</p>}
            <dl className="facts !grid-cols-1 !gap-y-3">
              <div><dt>{t('Farmers, with group members')}</dt><dd>{number(cluster.farmers)}</dd></div>
              {cluster.yearly.length > 0 && <div><dt>{t('Yearly production')}</dt><dd>{cluster.yearly.map((y) => quantity(y.quantity, y.unit)).join(', ')} <Mark kind="user" /></dd></div>}
              {cluster.facilities.map((f) => <div key={f.kind}><dt>{t(FACILITIES[f.kind].label)}</dt><dd>{f.capacity ? `${number(f.capacity)} ${t(f.unit)}` : t('Capacity not added yet')}</dd></div>)}
            </dl>
            {cluster.commodity_id && <Link className="link inline-flex min-h-[2.75rem] items-center" to={`/intelligence/${cluster.commodity_id}`}>{t('See the supply chain')}</Link>}
          </article>
        )}
        {selected && (
          <article id="chosen" className="space-y-3 rounded-2xl p-5" style={{ background: 'var(--field)' }} aria-live="polite">
            <div className="flex items-start gap-3">
              <h2 className="mr-auto">{selected.name}</h2>
              <button type="button" className="lit -m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full" aria-label={t('Close')} onClick={() => setSelected(null)}><Icon name="close" /></button>
            </div>
            <p>{t(TYPES[selected.type].label)}, {[selected.village, selected.block, selected.district].filter(Boolean).join(', ')}</p>
            {selected.products.length > 0 && <p className="font-semibold">{[...new Set(selected.products.map((x) => t(x.crop ?? x.name)))].join(', ')}</p>}
            <p className="text-sm">{t(selected.verified ? 'Checked by our team' : 'Not verified yet')}{selected.approximate && ` · ${t('Location is approximate')}`}</p>
            <Link className="btn w-full" to={`/profiles/${selected.id}`}>{t('See full profile')}</Link>
          </article>
        )}
        {data && shown.length === 0 && (
          <div className="space-y-3 py-4">
            {profiles.length === 0
              ? <p>{t('We are adding the first producers in Darjeeling, Kalimpong and Sikkim. Each district lights up when its first profile is published.')}</p>
              : <p>{t('Nobody on the map matches this yet. Try another place, or remove a filter.')}</p>}
            <Link className="link" to="/dashboard?tab=profiles">{t('Do you grow or sell this? Add yourself')}</Link>
          </div>
        )}
        <div className="-mx-2 min-h-0 flex-1 space-y-5 lg:-mx-5 lg:overflow-y-auto lg:px-5 lg:py-3">
          {groups.length > 0 && !cluster && (
            <section>
              <div className="flex flex-wrap items-center gap-3 px-2.5 lg:px-0"><h2 className="mr-auto text-lg">{t('Clusters')}</h2><label className="choose"><input type="checkbox" checked={shaded} onChange={(e) => setShaded(e.target.checked)} />{t('Show on the map')}</label></div>
              <ul className="mt-1 space-y-0.5">{groups.map((c) => (
                <li key={c.id}>
                  <button type="button" className="result" onClick={() => chooseCluster(c.id)}>
                    <i><Icon name={CLUSTERS[c.kind].icon} /></i>
                    <span className="min-w-0"><b className="block font-semibold">{c.name}</b><span className="muted">{t(CLUSTERS[c.kind].label)}, {t(c.members.length === 1 ? '1 member' : '{n} members', { n: number(c.members.length) })}</span></span>
                  </button>
                </li>
              ))}</ul>
            </section>
          )}
          <ul className="space-y-0.5">
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => choose(p)} aria-pressed={selected?.id === p.id} className="result">
                  <i><Icon name={p.type} /></i>
                  <span className="min-w-0"><b className="block font-semibold">{p.name}</b><span className="muted">{t(TYPES[p.type].label)}, {p.district}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {foot}
      </section>
    </div>
  )
}
