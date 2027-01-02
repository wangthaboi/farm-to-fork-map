import { api } from '../api'
import { Crop, drawing } from '../crops'
import { useKept } from '../drafts'
import { useI18n } from '../i18n'
import { FREQUENCY, asOptions } from '../options'
import { Fields, Notice, useAction } from '../ui'

/** own: the buyer's own list. more: goes below, across the full width. */
export function Need({ item, own, more, children }) {
  const { t, date, money, quantity } = useI18n()
  const buyer = !own && (item.buyer ?? t(item.buyer_type === 'consumer' ? 'A consumer' : 'A business'))
  return (
    <li className="need">
      <Crop name={drawing(item.crop)} />
      <div className="min-w-0">
        <h3 className="text-lg">{quantity(item.quantity, item.unit)} {t(item.product)}</h3>
        <p>{[buyer, item.delivery_place ? t('to {place}', { place: item.delivery_place }) : item.district, item.needed_by && t('by {date}', { date: date(item.needed_by) }), item.frequency !== 'once' && t(FREQUENCY[item.frequency].label)].filter(Boolean).join(' · ')}</p>
        {item.quality && <p className="muted mt-1">{item.quality}</p>}
        {item.details && <p className="muted mt-1">{item.details}</p>}
      </div>
      {item.target_price != null && <p className="wanted"><b className="text-lg tabular-nums">{money(item.target_price)}</b> <span className="muted">{t('wanted, per {unit}', { unit: t(item.unit) })}</span></p>}
      {children && <div>{children}</div>}
      {more && <div className="need-more">{more}</div>}
    </li>
  )
}

/** profiles: this producer's own approved profiles. */
function QuoteForm({ need, profiles, offer, onDone }) {
  const { t, money, quantity } = useI18n()
  const { run, busy, error } = useAction()
  const [form, setForm] = useKept(`quote-${need.id}`, () => ({ profile_id: profiles[0].id, quantity: need.quantity, price: need.target_price, delivery: false, ...offer }))
  const send = async (e) => {
    e.preventDefault()
    if (await run(() => api(`/requirements/${need.id}/offers`, { method: 'POST', body: form }))) onDone()
  }
  return (
    <form onSubmit={send} className="mt-5 max-w-xl space-y-4">
      <Fields value={form} onChange={setForm} fields={[
        ...(profiles.length > 1 ? [{ key: 'profile_id', label: 'Quote as', type: 'select', numeric: true, required: true, wide: true, options: asOptions(profiles) }] : []),
        { key: 'price', label: t('Your price (₹ per {unit})', { unit: t(need.unit) }), type: 'number', required: true },
        { key: 'quantity', label: t('How much can you give ({unit})?', { unit: t(need.unit) }), type: 'number', required: true },
        { key: 'grade', label: 'Grade' },
        { key: 'available_from', label: 'Ready from', type: 'date' },
        { key: 'delivery', label: 'I can deliver', type: 'checkbox' },
        { key: 'note', label: 'Note for the buyer', type: 'textarea' },
      ]} />
      {form.price > 0 && form.quantity > 0 && <p>{t('{amount} for {quantity}', { amount: money(form.price * form.quantity), quantity: quantity(form.quantity, need.unit) })}</p>}
      <Notice error={error} />
      <button className="btn" disabled={busy}>{t(offer ? 'Send the changed quote' : 'Send quote')}</button>
      <p className="muted">{t('Our team checks your quote and passes it to the buyer.')}</p>
    </form>
  )
}

const OFFER_STATUS = { pending: 'Our team is checking your quote', shared: 'The buyer has your quote', accepted: 'Accepted', declined: 'Not accepted this time', rejected: 'Please change your quote and send it again' }

/** One requirement with everything a producer can do about it. */
export function NeedForProducer({ item, profiles, onChange }) {
  const { t, money, quantity } = useI18n()
  const [open, setOpen] = useKept(`quote-open-${item.id}`, false)
  const mine = item.my_offers?.[0]
  const locked = mine && ['accepted', 'declined'].includes(mine.status)
  return (
    <Need item={item} more={open && <QuoteForm need={item} profiles={profiles} offer={mine} onDone={() => { setOpen(false); onChange() }} />}>
      {item.asked_you && <p className="tag mt-2">{t('This buyer asked you')}</p>}
      {mine && <p className="mt-2 font-semibold">{t(OFFER_STATUS[mine.status])}: {quantity(mine.quantity, item.unit)}, {money(mine.price)} / {t(item.unit)}</p>}
      {!locked && !open && <button type="button" className={mine ? 'link mt-2' : 'btn mt-3'} onClick={() => setOpen(true)}>{t(mine ? 'Change the quote' : 'Send a quote')}</button>}
    </Need>
  )
}
