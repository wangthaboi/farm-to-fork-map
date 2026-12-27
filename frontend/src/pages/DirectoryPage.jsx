import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { MarketTabs, Pick, SearchBox, Verified } from '../components/Market'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { TYPES } from '../options'
import { useMeaning, withParam } from '../search'
import { Notice, useLoad } from '../ui'

const NONE = []

/** Producers, or everyone who buys, processes, stores or moves produce. */
export default function DirectoryPage({ producers }) {
  const { t, number } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data, error } = useLoad(() => api('/profiles'))
  const [picked, setPicked] = useState([])
  const asked = params.get('q') ?? ''
  const read = useMeaning(asked)
  const get = (key) => params.get(key) ?? ''
  const set = (key) => (value) => setParams(withParam(params, key, value), { replace: true })
  const everyone = useMemo(() => (data ?? NONE).filter((p) => !!TYPES[p.type].producer === producers), [data, producers])
  const crop = params.get('crop') ?? ((producers && read?.crop) || '')
  const area = get('place') ? [Number(get('place'))] : params.has('place') ? null : read?.place?.districts
  const words = (read?.text ?? '').toLowerCase()
  const byName = words && everyone.some((p) => p.name.toLowerCase().includes(words))
  const shown = everyone.filter((p) => (
    (!crop || p.products.some((x) => (x.crop ?? x.name) === crop))
    && (!get('type') || p.type === get('type'))
    && (!area || area.includes(p.district_id))
    && (!get('verified') || p.verified)
    && (!words || (byName ? p.name.toLowerCase().includes(words) : !!read?.purpose))
  ))
  const unique = (pairs) => [...new Map(pairs).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const pick = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(-20))
  return (
    <div className="page">
      <MarketTabs />
      <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
        <h1 className="mr-auto">{t(producers ? 'Farmers and producers' : 'Buyers and businesses')}</h1>
        <div className="w-full lg:w-[27rem]"><SearchBox key={asked} asked={asked} onSearch={(q) => setParams(q ? { q } : {})} placeholder={producers ? 'For example: orange, Kalimpong' : 'For example: exporter, Siliguri'} /></div>
      </div>
      {everyone.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><div className="filters">
          <Pick label="Type" all="All types" value={get('type')} options={unique(everyone.map((p) => [p.type, t(TYPES[p.type].label)]))} onChange={set('type')} />
          <Pick label="Place" all="All places" value={get('place') || (area?.length === 1 ? area[0] : '')} options={unique(everyone.map((p) => [p.district_id, p.district]))} onChange={set('place')} />
          {producers && <Pick label="Product" all="All products" value={crop} options={unique(everyone.flatMap((p) => p.products.map((x) => [x.crop ?? x.name, t(x.crop ?? x.name)])))} onChange={set('crop')} />}
          <button type="button" className="pick" data-on={!!get('verified')} aria-pressed={!!get('verified')} onClick={() => set('verified')(get('verified') ? '' : '1')}>{t('Verified only')}</button></div>
          <p className="font-semibold sm:ml-auto" aria-live="polite">{read && t('{n} found', { n: number(shown.length) })}</p>
          {[...params.keys()].length > 0 && <button type="button" className="link" onClick={() => setParams({})}>{t('Clear')}</button>}
        </div>
      )}
      <Notice error={error} />
      {data && read && shown.length === 0 && (
        <section className="empty">
          <div>
            <h2>{t(everyone.length ? 'Nobody matches this yet' : 'The first profiles are on their way')}</h2>
            <p className="mt-2 max-w-md">{t(producers ? 'Tell us what you need and our team looks for a producer.' : 'Do you buy, process, store or move produce? Add your business.')}</p>
            <p className="mt-5"><Link className="btn" to={producers ? `/requirements/new${crop ? `?crop=${encodeURIComponent(crop)}` : ''}` : '/dashboard?tab=profiles'}>{t(producers ? 'Post what you need' : 'Add your business')}</Link></p>
          </div>
        </section>
      )}
      <ul className="people">
        {shown.map((p) => (
          <li key={p.id}>
            <i><Icon name={p.type} size={22} /></i>
            <span className="min-w-0">
              <Link className="link text-lg" to={`/profiles/${p.id}`}>{p.name}</Link>
              <span className="block">{t(TYPES[p.type].label)}, {[p.village, p.district].filter(Boolean).join(', ')}{p.members != null && ` · ${t('{n} members', { n: number(p.members) })}`}</span>
              {p.products.length > 0 && <span className="block font-medium">{[...new Set(p.products.map((x) => t(x.crop ?? x.name)))].join(', ')}</span>}
            </span>
            <span className="side"><Verified yes={p.verified} />{producers && <label className="choose"><input type="checkbox" checked={picked.includes(p.id)} onChange={() => pick(p.id)} />{t('Ask for a quote')}</label>}</span>
          </li>
        ))}
      </ul>
      {picked.length > 0 && (
        <div className="ask-bar" role="status">
          <span className="font-semibold">{t('{n} chosen', { n: number(picked.length) })}</span>
          <button type="button" className="link !text-white" onClick={() => setPicked([])}>{t('Clear')}</button>
          <Link className="btn-quiet" to={`/requirements/new?${new URLSearchParams({ ask: picked.join(','), ...(crop && { crop }) })}`}>{t('Ask for quotes')}</Link>
        </div>
      )}
    </div>
  )
}
