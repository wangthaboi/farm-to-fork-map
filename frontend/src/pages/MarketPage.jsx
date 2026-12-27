import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { ListingCard, MarketTabs, Pick, SearchBox } from '../components/Market'
import { Crop, drawing } from '../crops'
import { useI18n } from '../i18n'
import { useMeaning, withParam } from '../search'
import { Notice, useLoad } from '../ui'

const NONE = []
const SORTS = { cheap: ['Lowest price', (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)], most: ['Most available', (a, b) => b.quantity - a.quantity] }

export default function MarketPage() {
  const { t, number, quantity } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data, error } = useLoad(() => api('/listings'))
  const list = data ?? NONE
  const asked = params.get('q') ?? ''
  const read = useMeaning(asked)
  const get = (key) => params.get(key) ?? ''
  const set = (key) => (value) => setParams(withParam(params, key, value), { replace: true })
  const crop = params.get('crop') ?? read?.crop ?? ''
  const words = (read?.text ?? '').toLowerCase()
  const place = params.has('place') ? null : read?.place
  const area = get('place') ? [Number(get('place'))] : place?.districts

  const shown = useMemo(() => {
    const found = list.filter((x) => (
      (!crop || x.crop === crop || x.name === crop)
      && (!area || area.includes(x.producer.district_id))
      && (!get('sale') || x.sale === 'both' || x.sale === get('sale'))
      && (!get('delivery') || x.delivery)
      && (!get('verified') || x.producer.verified)
      && (!words || `${x.name} ${x.variety ?? ''} ${x.producer.name}`.toLowerCase().includes(words))
    ))
    return SORTS[get('sort')] ? [...found].sort(SORTS[get('sort')][1]) : found
  }, [list, params, read])
  const enough = read?.kilos ? shown.filter((x) => x.unit !== 'kg' || x.quantity >= read.kilos) : shown
  const crops = [...new Map(list.map((x) => [x.crop ?? x.name, x.crop])).entries()]
  const places = [...new Map(list.map((x) => [x.producer.district_id, x.producer.district])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const need = `/requirements/new?${new URLSearchParams({ ...(crop && { crop }), ...(read?.kilos && { kg: read.kilos }) })}`
  const meaning = [crop && t(crop), read?.kilos && quantity(read.kilos, 'kg'), place && t(place.name)].filter(Boolean).join(', ')

  return (
    <div className="page">
      <MarketTabs />
      <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
        <h1 className="mr-auto">{t('Produce for sale')}</h1>
        <div className="w-full lg:w-[27rem]"><SearchBox key={asked} asked={asked} onSearch={(q) => setParams(q ? { q } : {})} placeholder="For example: 500 kg ginger" /></div>
      </div>

      {crops.length > 1 && (
        <div className="crop-row" role="group" aria-label={t('Product')}>
          {crops.map(([name, drawn]) => <button key={name} type="button" aria-pressed={crop === name} onClick={() => (crop === name ? setParams({}) : set('crop')(name))}><Crop name={drawing(drawn)} />{t(name)}</button>)}
        </div>
      )}
      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><div className="filters">
          <Pick label="Place" all="All places" value={get('place') || (area?.length === 1 ? area[0] : '')} options={places} onChange={set('place')} />
          <Pick label="Amount" all="Any amount" value={get('sale')} options={[['retail', t('Small amounts')], ['bulk', t('Bulk')]]} onChange={set('sale')} />
          <Pick label="Order by" all="Newest first" value={get('sort')} options={Object.entries(SORTS).map(([k, [label]]) => [k, t(label)])} onChange={set('sort')} />
          <button type="button" className="pick" data-on={!!get('delivery')} aria-pressed={!!get('delivery')} onClick={() => set('delivery')(get('delivery') ? '' : '1')}>{t('Delivers')}</button>
          <button type="button" className="pick" data-on={!!get('verified')} aria-pressed={!!get('verified')} onClick={() => set('verified')(get('verified') ? '' : '1')}>{t('Verified only')}</button></div>
          <p className="font-semibold sm:ml-auto" aria-live="polite">{read && t(meaning ? '{n} for {what}' : '{n} for sale', { n: number(shown.filter((x) => x.availability !== 'sold_out').length), what: meaning })}</p>
          {[...params.keys()].length > 0 && <button type="button" className="link" onClick={() => setParams({})}>{t('Clear')}</button>}
        </div>
      )}

      <Notice error={error} />
      {!data && !error && <ul className="produce-grid" aria-label={t('Loading…')}>{[1, 2, 3, 4].map((n) => <li key={n} className="waiting"><div /></li>)}</ul>}
      {read?.kilos > 0 && shown.length > 0 && enough.length === 0 && <p className="rounded-2xl bg-accent px-5 py-4 font-medium">{t('No single seller has {n} now. You can combine these, or post what you need.', { n: quantity(read.kilos, 'kg') })} <Link className="link in-text" to={need}>{t('Post what you need')}</Link></p>}
      {shown.length > 0 && <ul className="produce-grid">{[...enough, ...shown.filter((x) => !enough.includes(x))].map((x) => <li key={x.id}><ListingCard item={x} /></li>)}</ul>}

      {data && read && shown.length === 0 && (
        <section className="empty">
          <Crop name={drawing(crop)} big />
          <div>
            <h2>{list.length ? t('Nobody is selling this right now') : t('No produce is listed yet')}</h2>
            <p className="mt-2 max-w-md">{t('Tell producers what you need. Our team passes your request on, and you compare the quotes.')}</p>
            <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3"><Link className="btn" to={need}>{t('Post what you need')}</Link><Link className="link" to={`/producers${crop ? `?crop=${encodeURIComponent(crop)}` : ''}`}>{t('See who grows it')}</Link></p>
          </div>
        </section>
      )}
    </div>
  )
}
