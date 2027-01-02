import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { MarketTabs, Picture, Price, ReportForm, SaveButton, Stars, Verified, photoUrl, useMine } from '../components/Market'
import { signInPath, useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { TYPES } from '../options'
import { Fields, Loading, Notice, useAction, useLoad, useTitle } from '../ui'

function Order({ item, user, mine }) {
  const { t } = useI18n()
  const [sent, setSent] = useState(null)
  if (mine) return <><p>{t('This is your own listing.')}</p><Link className="btn w-full" to="/dashboard?tab=listings">{t('My produce')}</Link></>
  if (item.availability === 'sold_out') return <p>{t('This is sold out.')} <Link className="link in-text" to={`/requirements/new?crop=${encodeURIComponent(item.crop ?? item.name)}`}>{t('Post what you need')}</Link></p>
  if (!user) return <><Link className="btn w-full" to={signInPath(`/market/${item.id}`)}>{t('Sign in to order')}</Link><p className="muted mt-3">{t('You talk to our team. Your phone number is not shown to the seller.')}</p></>
  if (sent) return <div className="space-y-3" role="status"><h2 className="flex items-center gap-2"><Icon name="check" />{t('Enquiry sent')}</h2><p>{t('This is not an order yet. Our team checks it with the producer and writes back to you.')}</p><Link className="btn w-full" to={`/deals/${sent.id}`}>{t('Open the conversation')}</Link></div>
  return <OrderForm item={item} onSent={setSent} />
}

/** Mounted only for someone who is signed in, so that what they typed before comes back to them alone. */
function OrderForm({ item, onSent }) {
  const { t, money, quantity } = useI18n()
  const { run, busy, error } = useAction()
  const [form, setForm] = useKept('order', { quantity: item.min_order ?? null, fulfilment: item.pickup ? 'pickup' : 'delivery' })
  const send = async (e) => {
    e.preventDefault()
    const deal = await run(() => api('/deals', { method: 'POST', body: { ...form, profile_id: item.producer.id, listing_id: item.id, product: item.name, unit: item.unit } }))
    if (deal) onSent(deal)
  }
  const price = form.offer_price ?? item.price
  return (
    <form onSubmit={send} className="space-y-4">
      {item.pickup && item.delivery && (
        <div className="two-way" role="radiogroup" aria-label={t('Pickup or delivery')}>
          {[['pickup', 'Pickup'], ['delivery', 'Delivery']].map(([key, label]) => <label key={key}><input type="radio" name="fulfilment" checked={form.fulfilment === key} onChange={() => setForm({ ...form, fulfilment: key })} />{t(label)}</label>)}
        </div>
      )}
      <Fields value={form} onChange={setForm} fields={[
        { key: 'quantity', label: 'How much?', type: 'number', required: true, hint: t(item.min_order ? 'From {a} to {b}' : 'Up to {b}', { a: item.min_order && quantity(item.min_order, item.unit), b: quantity(item.quantity, item.unit) }) },
        { key: 'offer_price', label: 'Your price, if different', type: 'number', hint: t('₹ per {unit}', { unit: t(item.unit) }) },
        ...(form.fulfilment === 'delivery' ? [{ key: 'delivery_place', label: 'Deliver to', required: true, wide: true, hint: 'Town or village is enough for now' }] : []),
        { key: 'message', label: 'Message', type: 'textarea' },
      ]} />
      {form.quantity > 0 && price > 0 && <p className="flex items-baseline justify-between border-t border-border pt-4"><span>{t('Estimated total')}</span><b className="text-xl tabular-nums">{money(form.quantity * price)}</b></p>}
      <Notice error={error} />
      <button className="btn w-full" disabled={busy}>{t('Send enquiry')}</button>
      <p className="muted">{t('You pay nothing now. Our team agrees the price and transport with both sides.')}</p>
    </form>
  )
}

export default function ListingPage({ user }) {
  const { id } = useParams()
  const { t, date, quantity } = useI18n()
  const { data: x, error } = useLoad(() => api(`/listings/${id}`), [id])
  const { data: reviews } = useLoad(() => (x ? api(`/profiles/${x.producer.id}/reviews`) : Promise.resolve([])), [x?.producer.id])
  const [photo, setPhoto] = useState(0)
  useEffect(() => setPhoto(0), [id])
  const mine = useMine(user, x?.producer.id)
  useTitle(x?.id === Number(id) && t(x.name))
  if (!x || x.id !== Number(id)) return <Loading error={error} />
  const p = x.producer
  const facts = [
    ['Variety', x.variety], ['Grade', x.grade], ['Quality', x.quality], ['Packaging', x.packaging], ['Harvest date', x.harvest_date && date(x.harvest_date)],
    ['Smallest order', x.min_order && quantity(x.min_order, x.unit)], ['Pickup or delivery', [x.pickup && t('Pickup'), x.delivery && t('Delivery')].filter(Boolean).join(', ')], ['Certified', x.certification && `${x.certification}, ${t('proof seen by our team')}`],
  ].filter(([, value]) => value)
  return (
    <div className="page">
      <MarketTabs />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_24rem] lg:gap-12">
        <div className="min-w-0">
            <Picture item={{ ...x, photos: x.photos.slice(photo) }} big className="!aspect-[3/2]" />
            {x.photos.length > 1 && <ul className="mt-3 flex flex-wrap gap-2">{x.photos.map((f, i) => <li key={f.id}><button type="button" aria-pressed={i === photo} aria-label={t('Photo {n}', { n: i + 1 })} onClick={() => setPhoto(i)} className="lit block h-16 w-20 overflow-hidden rounded-xl aria-pressed:outline aria-pressed:outline-[3px] aria-pressed:outline-forest"><img src={photoUrl(f)} alt="" className="h-full w-full object-cover" /></button></li>)}</ul>}
        </div>
        <div className="min-w-0 space-y-9 max-lg:order-last">
          {x.description && <p className="max-w-[65ch] whitespace-pre-line text-lg">{x.description}</p>}
          {facts.length > 0 && <dl className="facts">{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>}
          <section>
            <h2>{t('Who sells it')}</h2>
            <p className="mt-3 flex items-start gap-3"><Icon name={p.type} size={24} className="mt-0.5 text-forest" /><span><Link className="link text-lg" to={`/profiles/${p.id}`}>{p.name}</Link><span className="block">{t(TYPES[p.type].label)}, {[p.village, p.district, p.state].filter(Boolean).join(', ')}</span><span className="mt-1 flex flex-wrap gap-x-4"><Verified yes={p.verified} /><Stars rating={p.rating} /></span></span></p>
            {reviews?.length > 0 && <h3 className="mt-8">{t('Reviews')}</h3>}
            {reviews?.length > 0 && <ul className="max-w-[65ch] divide-y divide-border">{reviews.slice(0, 5).map((r) => <li key={r.id} className="py-4"><Stars rating={{ average: r.rating }} />{r.comment && <p className="mt-1">{r.comment}</p>}<p className="muted mt-1">{r.product}, {date(r.on)}</p></li>)}</ul>}
          </section>
          <ReportForm key={`${x.id} ${user?.id}`} about={{ listing_id: x.id }} />
        </div>
        <aside className="card space-y-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div>
            <h1 className="!text-3xl">{t(x.name)}</h1>
            <p className="mt-3"><Price item={x} className="text-[clamp(1.25rem,10vw,2rem)] tracking-[-.02em]" /></p>
            <p className="mt-1">{x.availability === 'upcoming' ? t('Coming at harvest') : quantity(x.quantity, x.unit)}<span className="muted"> · {t('updated {date}', { date: date(x.updated_at) })}</span></p>
          </div>
          <Order key={x.id} item={x} user={user} mine={mine} />
          {!mine && <SaveButton key={`save-${x.id}`} user={user} about={{ listing_id: x.id }} />}
        </aside>
      </div>
    </div>
  )
}
