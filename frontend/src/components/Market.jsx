import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api } from '../api'
import { Crop, drawing } from '../crops'
import { useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { REASONS } from '../options'
import { Fields, Notice, useAction, useLoad } from '../ui'

/** A row of links that keeps the open one in sight on a phone. */
export function Tabs({ label, open, children }) {
  const row = useRef(null)
  useEffect(() => {
    const link = row.current.querySelector('[aria-current=page]')
    if (link) row.current.scrollLeft = link.offsetLeft - (row.current.clientWidth - link.offsetWidth) / 2
  }, [open])
  return <nav ref={row} className="sub-tabs" aria-label={label}>{children}</nav>
}

export function MarketTabs() {
  const { t } = useI18n()
  return (
    <Tabs label={t('Marketplace')}>
      {[['/market', 'For sale'], ['/requirements', 'Buyers need'], ['/producers', 'Producers'], ['/buyers', 'Businesses'], ['/explore', 'Map']].map(([to, label]) => <NavLink key={to} to={to}>{t(label)}</NavLink>)}
    </Tabs>
  )
}

export function SearchBox({ asked, onSearch, placeholder }) {
  const { t } = useI18n()
  const [text, setText] = useState(asked)
  return (
    <form role="search" className="search !mt-0" onSubmit={(e) => { e.preventDefault(); onSearch(text.trim()) }}>
      <input type="search" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} aria-label={t('What agricultural product, supplier, buyer or market are you looking for?')} placeholder={t(placeholder)} />
      <button className="btn" aria-label={t('Search')}><Icon name="search" /></button>
    </form>
  )
}

/** options: [value, words] pairs. The first choice means "no filter". */
export function Pick({ label, all, value, options, onChange }) {
  const { t } = useI18n()
  return (
    <label className="pick" data-on={!!value}>
      <span className="sr-only">{t(label)}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t(all)}</option>
        {options.map(([key, words]) => <option key={key} value={key}>{words}</option>)}
      </select>
    </label>
  )
}

export function Verified({ yes }) {
  const { t } = useI18n()
  return yes
    ? <span className="inline-flex items-center gap-1 font-semibold text-forest"><Icon name="verified" size={17} />{t('Verified')}</span>
    : <span className="text-muted-foreground">{t('Not verified yet')}</span>
}

export function Stars({ rating }) {
  const { t, number } = useI18n()
  if (!rating) return null
  return <span className="inline-flex items-center gap-1 font-semibold"><Icon name="star" size={16} className="fill-sun text-star" />{t('{n} of 5', { n: number(rating.average) })}{rating.count > 0 && <span className="font-normal text-muted-foreground">({number(rating.count)})</span>}</span>
}

export const photoUrl = (photo) => photo?.url ?? ''

export function Picture({ item, className = '', big }) {
  const photo = item.photos[0]
  return (
    <div className={`picture ${className}`}>
      {photo ? <img src={photoUrl(photo)} alt={big ? photo.caption || item.name : ''} loading={big ? 'eager' : 'lazy'} /> : <Crop name={item.art ?? drawing(item.crop)} big />}
    </div>
  )
}

export function Price({ item, className = 'text-xl' }) {
  const { t, money } = useI18n()
  if (item.price == null) return <span className="font-semibold">{t('Ask for the price')}</span>
  return <span className={`font-bold tabular-nums ${className}`}>{money(item.price)}<span className="text-sm font-medium"> / {t(item.unit)}</span></span>
}

export function ListingCard({ item }) {
  const { t, quantity } = useI18n()
  const gone = item.availability === 'sold_out'
  return (
    <Link to={`/market/${item.id}`} className="produce" data-gone={gone}>
      <Picture item={item} />
      <b className="mt-3 block text-lg leading-snug">{t(item.name)}</b>
      {!gone && <Price item={item} className="text-lg" />}
      <span className="block text-[.9375rem]">{gone ? t('Sold out') : item.availability === 'upcoming' ? t('Coming at harvest') : quantity(item.quantity, item.unit)}{!gone && item.min_order > 1 && ` · ${t('from {n}', { n: quantity(item.min_order, item.unit) })}`}</span>
      <span className="muted mt-0.5 flex items-center gap-1.5"><span className="truncate">{item.producer.village ?? item.producer.district}, {item.producer.name}</span>{item.producer.verified && <Icon name="verified" size={16} className="text-forest" />}</span>
    </Link>
  )
}

/** True when the signed-in producer runs this profile: nobody orders from themselves. */
export function useMine(user, profileId) {
  const { data } = useLoad(() => (user?.role === 'producer' ? api('/my/profiles') : Promise.resolve([])), [user?.id])
  return data?.some((p) => p.id === profileId)
}

export function SaveButton({ user, about }) {
  const { t } = useI18n()
  const [saved, setSaved] = useState(null)
  const { run, busy, error } = useAction()
  const [key, id] = Object.entries(about)[0]
  useEffect(() => {
    if (!user) return
    api('/my/favourites').then((list) => setSaved(list[key === 'listing_id' ? 'listings' : 'profiles'].some((x) => x.id === id)), () => setSaved(false))
  }, [user, key, id])
  if (!user || saved === null) return null
  return (
    <>
      <button type="button" className="btn-quiet" aria-pressed={saved} disabled={busy} onClick={() => run(async () => { await api('/my/favourites', { method: 'PUT', body: { ...about, saved: !saved } }); setSaved(!saved) })}>
        <Icon name="heart" size={18} className={saved ? 'fill-clay text-clay' : ''} />{t(saved ? 'Saved' : 'Save')}
      </button>
      <Notice error={error} />
    </>
  )
}

export function ReportForm({ about }) {
  const { t } = useI18n()
  const [form, setForm] = useKept('report', {})
  const [open] = useState(() => Object.keys(form).length > 0) // it holds something kept from before signing in
  const { run, busy, error, done } = useAction()
  const send = async (e) => { e.preventDefault(); if (await run(() => api('/reports', { method: 'POST', body: { ...about, ...form } }), 'Thank you. Our team will look at this.')) setForm({}) }
  return (
    <details className="fold" open={open}>
      <summary><Icon name="flag" size={17} />{t('Report a problem')}</summary>
      {done ? <Notice done={done} /> : (
        <form className="mt-4 max-w-md space-y-4" onSubmit={send}>
          <Fields value={form} onChange={setForm} fields={[{ key: 'reason', label: 'What is wrong?', type: 'select', options: REASONS, required: true, wide: true }, { key: 'details', label: 'Tell us more', type: 'textarea' }]} />
          <Notice error={error} />
          <button className="btn-quiet" disabled={busy}>{t('Send report')}</button>
        </form>
      )}
    </details>
  )
}
