import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import Track from '../components/Track'
import { signInPath, useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { ORDER_STEPS } from '../options'
import { Fields, Loading, Notice, useAction, useLoad, useTitle } from '../ui'

const COURSE = ['new', 'contacted', 'agreed', 'delivered']

function Course({ status }) {
  const { t, number } = useI18n()
  if (status === 'cancelled') return <p className="tag">{t('Cancelled')}</p>
  const at = COURSE.indexOf(status)
  return (
    <ol className="course">
      {COURSE.map((key, i) => <li key={key} data-done={i <= at} aria-current={i === at ? 'step' : undefined}><i>{number(i + 1)}</i>{t(ORDER_STEPS[key])}</li>)}
    </ol>
  )
}

function Conversation({ deal, onSent }) {
  const { t, money, quantity, date } = useI18n()
  const [form, setForm] = useKept('message', {})
  const [offering, setOffering] = useKept('offering', false)
  const { run, busy, error } = useAction()
  const who = { you: 'You', team: 'AskKisan', buyer: 'Buyer', producer: 'Producer' }
  const send = async (e) => {
    e.preventDefault()
    if (await run(() => api(`/deals/${deal.id}/messages`, { method: 'POST', body: form }))) { setForm({}); setOffering(false); onSent() }
  }
  return (
    <section>
      <h2>{t('Conversation')}</h2>
      <p className="muted mt-1">{t('Our team reads every message and passes it on. Phone numbers and emails are taken out.')}</p>
      <ul className="talk">
        {deal.messages.map((m) => (
          <li key={m.id} data-mine={m.from === 'you'}>
            <b>{t(who[m.from])}</b>
            <p className="whitespace-pre-line">{m.body}</p>
            {(m.price != null || m.quantity != null) && <p className="mt-1 font-semibold">{t('Offer')}: {[m.quantity != null && quantity(m.quantity, deal.unit), m.price != null && `${money(m.price)} / ${t(deal.unit)}`].filter(Boolean).join(', ')}</p>}
            <small>{date(m.created_at)}{m.from === 'you' && `, ${t(m.passed_on ? 'passed on' : 'with our team')}`}</small>
          </li>
        ))}
        {deal.messages.length === 0 && <li className="!bg-transparent !px-0">{t('No messages yet.')}</li>}
      </ul>
      {deal.status !== 'cancelled' && (
        <form onSubmit={send} className="mt-5 space-y-4">
          <Fields value={form} onChange={setForm} fields={[{ key: 'body', label: 'Your message', type: 'textarea', required: true }, ...(offering ? [{ key: 'price', label: t('Price (₹ per {unit})', { unit: t(deal.unit) }), type: 'number' }, { key: 'quantity', label: 'Quantity', type: 'number' }] : [])]} />
          <Notice error={error} />
          <p className="flex flex-wrap items-center gap-x-6 gap-y-3"><button className="btn" disabled={busy}><Icon name="send" size={18} />{t('Send')}</button>{!offering && <button type="button" className="link" onClick={() => setOffering(true)}>{t('Offer another price or amount')}</button>}</p>
        </form>
      )}
    </section>
  )
}

function Review({ deal, onDone }) {
  const { t, number } = useI18n()
  const [form, setForm] = useKept('review', { rating: 0 })
  const { run, busy, error } = useAction()
  if (deal.review) return <p>{t('You gave {n} of 5.', { n: number(deal.review.rating) })} {deal.review.status === 'pending' && t('It appears after our team checks it.')}</p>
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/deals/${deal.id}/review`, { method: 'POST', body: form }))) { setForm({ rating: 0 }); onDone() } }}>
      <div role="radiogroup" aria-label={t('Your rating')} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => <label key={n} className="star"><input type="radio" name="rating" required className="sr-only" checked={form.rating === n} onChange={() => setForm({ ...form, rating: n })} aria-label={t('{n} of 5', { n: number(n) })} /><Icon name="star" size={32} className={n <= form.rating ? 'fill-sun text-star' : 'text-muted-foreground'} /></label>)}
      </div>
      <Fields value={form} onChange={setForm} fields={[{ key: 'comment', label: 'How was it?', type: 'textarea' }]} />
      <Notice error={error} />
      <button className="btn" disabled={busy || !form.rating}>{t('Send review')}</button>
    </form>
  )
}

export default function DealPage({ user }) {
  const { id } = useParams()
  const { t, money, quantity } = useI18n()
  const { data: d, error, reload } = useLoad(() => (user ? api(`/deals/${id}`) : Promise.resolve(null)), [id, user?.id])
  useTitle(d?.id === Number(id) && t(d.product))
  if (user === undefined) return <Loading />
  if (!user) return <div className="page"><p><Link className="btn" to={signInPath(`/deals/${id}`)}>{t('Sign in to continue')}</Link></p></div>
  if (!d || d.id !== Number(id)) return <Loading error={error} />
  const buying = d.side === 'buyer'
  const amount = d.final_quantity ?? d.quantity, price = d.final_price ?? d.offer_price
  return (
    <div className="page max-w-4xl">
      <p><Link className="link" to="/dashboard?tab=orders">{t('All enquiries and orders')}</Link></p>
      <header>
        <h1>{quantity(amount, d.unit)} {t(d.product)}</h1>
        <p className="mt-2 text-lg">{buying ? <>{t('From')} <Link className="link in-text" to={`/profiles/${d.profile_id}`}>{d.profile_name}</Link></> : `${t('Buyer')}: ${d.buyer_name}`}{d.fulfilment && ` · ${t(d.fulfilment === 'pickup' ? 'Pickup' : 'Delivery')}`}{d.fulfilment !== 'pickup' && d.delivery_place && `, ${d.delivery_place}`}</p>
      </header>
      <Course status={d.status} />
      {price != null && <p className="text-lg">{t(d.final_price != null ? 'Agreed price' : 'Price offered')}: <b className="tabular-nums">{money(price)} / {t(d.unit)}</b>, {t('{amount} in all', { amount: money(price * amount) })}</p>}
      {d.tracking && <section className="space-y-3"><h2>{t('Where it is now')}</h2><Track dealId={d.id} /></section>}
      {buying && d.status === 'delivered' && <section className="card space-y-4"><h2>{t('Review this order')}</h2><Review deal={d} onDone={reload} /></section>}
      <Conversation deal={d} onSent={reload} />
    </div>
  )
}
