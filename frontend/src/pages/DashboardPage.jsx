import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Bars } from '../components/Charts'
import { UsedForm } from '../components/Facilities'
import ListingForm from '../components/ListingForm'
import { ListingCard, Picture, Price, Stars, Tabs, Verified } from '../components/Market'
import ProfileForm from '../components/ProfileForm'
import { Need, NeedForProducer } from '../components/Requirements'
import { Transport } from '../components/Transport'
import { signInPath, useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { AVAILABILITY, GROUPS, ORDER_STEPS, TYPES, UNITS } from '../options'
import { Fields, mayLeave, Notice, SignOutButton, useAction, useLoad } from '../ui'

const REVIEW = { draft: 'Draft', pending: 'Waiting for approval', published: 'On the site', rejected: 'Not approved' }

function Empty({ title, children }) {
  return <section className="empty"><div><h2>{title}</h2>{children}</div></section>
}

function State({ item }) {
  const { t } = useI18n()
  return (
    <>
      <span className="tag">{t(REVIEW[item.status])}</span>
      {item.status === 'published' && item.review_token && <span className="tag !bg-note/50">{t('Your changes are waiting for approval')}</span>}
      {item.review_note && <p className="w-full text-sm">{t('Note from our team')}: {item.review_note}</p>}
    </>
  )
}

// --- A producer's listings ---

function Stock({ item, onChange }) {
  const { t } = useI18n()
  const [form, setForm, , setStart] = useKept(`stock-${item.id}`, { quantity: item.quantity, availability: item.availability })
  const { run, busy, error } = useAction()
  const changed = form.quantity !== item.quantity || form.availability !== item.availability
  return (
    <form className="flex flex-wrap items-end gap-3 max-sm:-ml-20" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/listings/${item.id}/stock`, { method: 'PUT', body: form }); setStart(form); onChange() }) }}>
      <label className="text-sm font-medium">{t('Left now')} ({t(item.unit)})<input className="input mt-1 !w-20 sm:!w-28" type="number" min="0.01" step="any" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></label>
      <label className="min-w-[9.5rem] flex-1 text-sm font-medium sm:flex-none">{t('When')}<select className="input mt-1 sm:!w-48" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>{Object.entries(AVAILABILITY).map(([k, x]) => <option key={k} value={k}>{t(x.label)}</option>)}</select></label>
      {changed && <button className="btn" disabled={busy}>{t('Update')}</button>}
      <Notice error={error} />
    </form>
  )
}

function Listings() {
  const { t, quantity } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/my/listings'), api('/my/profiles')]))
  const [params, setParams] = useSearchParams()
  // A draft from the assistant arrives in the address, so it survives signing in.
  const start = params.get('name') ? { name: params.get('name').slice(0, 100), unit: 'kg', quantity: Number(params.get('quantity')) || null, price: Number(params.get('price')) || null } : undefined
  const [editing, setEditing] = useKept('listing-open', start ? 'new' : null)
  const remove = useAction()
  if (!data) return <Notice error={error} />
  const [listings, profiles] = data
  if (!profiles.length) return <Empty title={t('First, tell buyers who you are')}><p className="mt-2 max-w-md">{t('Add your farm or group once. Then you can list as much produce as you like.')}</p><p className="mt-5"><Link className="btn" to="?tab=profiles">{t('Add a profile')}</Link></p></Empty>
  if (editing) {
    return (
      <div className="space-y-5">
        <button type="button" className="link" onClick={() => mayLeave() && (start ? setParams({ tab: 'listings' }, { replace: true }) : setEditing(null))}>{t('Back to my listings')}</button>
        <ListingForm listing={listings.find((x) => x.id === editing)} profiles={profiles} start={start} onPhotos={reload} onSaved={(saved) => { reload(); setEditing(saved.id) }} />
      </div>
    )
  }
  return (
    <div className="space-y-6">
      <button type="button" className="btn" onClick={() => setEditing('new')}><Icon name="plus" size={18} />{t('Sell something')}</button>
      <Notice error={remove.error} />
      {listings.length === 0 && <p>{t('You have nothing for sale yet.')}</p>}
      <ul className="rows">
        {listings.map((x) => (
          <li key={x.id}>
            <Picture item={{ ...x, crop: x.name }} className="!w-16 shrink-0 !rounded-xl sm:!w-24" />
            <div className="min-w-0 flex-1 space-y-3">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="text-lg">{t(x.name)}</b><span>{quantity(x.quantity, x.unit)}</span><Price item={x} className="text-base" /><State item={x} /></p>
              {x.certification && !x.certification_verified && <p className="muted">{t('Send our team proof of “{claim}”. Buyers see it only after that.', { claim: x.certification })}</p>}
              <Stock key={`${x.quantity}-${x.availability}`} item={x} onChange={reload} />
              <p className="acts max-sm:-ml-20">
                <button type="button" className="link" onClick={() => setEditing(x.id)}>{t('Edit')}</button>
                {x.status === 'published' && <Link className="link" to={`/market/${x.id}`}>{t('View')}</Link>}
                <button type="button" className="link ml-auto !text-bad sm:ml-6" disabled={remove.busy} onClick={() => window.confirm(t('Remove this listing for good?')) && remove.run(async () => { await api(`/listings/${x.id}`, { method: 'DELETE' }); reload() })}>{t('Remove')}</button>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// --- A group's members, and what they have ready together ---

const MEMBER = [{ key: 'name', label: 'Name', required: true }, { key: 'village', label: 'Village or town' }, { key: 'phone', label: 'Phone', type: 'tel' }]

function MemberForm({ member, group, onDone }) {
  const { t } = useI18n()
  const [form, setForm] = useKept('member', { produce: [{ unit: 'kg' }], ...member, profile_id: group })
  const { run, busy, error } = useAction()
  const row = (i, change) => setForm({ ...form, produce: form.produce.with(i, { ...form.produce[i], ...change }) })
  const save = (e) => {
    e.preventDefault()
    run(async () => {
      await api(member.id ? `/my/members/${member.id}` : '/my/members', { method: member.id ? 'PUT' : 'POST', body: { ...form, produce: form.produce.filter((x) => x.name || x.quantity) } })
      onDone()
    })
  }
  return (
    <form className="card max-w-3xl space-y-6" onSubmit={save}>
      <Fields fields={MEMBER} value={form} onChange={setForm} />
      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">{t('Ready to sell')}</legend>
        {form.produce.map((x, i) => (
          <div key={i} className="grid grid-cols-[1fr_7.5rem_6.5rem_auto] items-center gap-2 max-sm:grid-cols-[1fr_1fr_auto]">
            <input className="input max-sm:col-span-3" aria-label={t('Product')} placeholder={t('Product')} value={x.name ?? ''} maxLength={100} onChange={(e) => row(i, { name: e.target.value })} required={!!x.quantity} />
            <input className="input" type="number" min="0.01" step="any" aria-label={t('Amount')} placeholder={t('Amount')} value={x.quantity ?? ''} onChange={(e) => row(i, { quantity: e.target.value === '' ? null : Number(e.target.value) })} required={!!x.name} />
            <select className="input" aria-label={t('Unit')} value={x.unit} onChange={(e) => row(i, { unit: e.target.value })}>{Object.keys(UNITS).map((u) => <option key={u} value={u}>{t(u)}</option>)}</select>
            <button type="button" className="lit grid h-11 w-11 place-items-center rounded-xl text-muted-foreground" aria-label={t('Remove')} onClick={() => setForm({ ...form, produce: form.produce.filter((_, n) => n !== i) })}><Icon name="close" /></button>
          </div>
        ))}
        <button type="button" className="link" onClick={() => setForm({ ...form, produce: [...form.produce, { unit: 'kg' }] })}>{t('Add another product')}</button>
      </fieldset>
      <Notice error={error} />
      <div className="flex gap-3"><button className="btn" disabled={busy}>{t('Save')}</button><button type="button" className="btn-quiet" onClick={onDone}>{t('Cancel')}</button></div>
    </form>
  )
}

function Members() {
  const { t } = useI18n()
  const { data: profiles, error } = useLoad(() => api('/my/profiles'))
  const groups = profiles?.filter((p) => GROUPS.includes(p.type)) ?? []
  const [chosen, setChosen] = useState(null)
  const group = chosen ?? groups[0]?.id
  if (!profiles) return <Notice error={error} />
  if (!groups.length) return <Empty title={t('For groups that sell together')}><p className="mt-2 max-w-md">{t('An FPO, self-help group, PACS or co-operative can keep its member list here and sell everyone’s produce as one lot.')}</p><p className="mt-5"><Link className="btn" to="?tab=profiles">{t('Add your group')}</Link></p></Empty>
  return (
    <div className="space-y-8">
      {groups.length > 1 && <label className="block max-w-sm text-sm font-medium">{t('Group')}<select className="input mt-1" value={group} onChange={(e) => setChosen(Number(e.target.value))}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
      <MemberList key={group} group={group} profiles={groups} />
    </div>
  )
}

function MemberList({ group, profiles }) {
  const { t, quantity, number } = useI18n()
  const { data, error, reload } = useLoad(() => api(`/my/members?profile_id=${group}`))
  const [editing, setEditing] = useKept('member-open', null)
  const [selling, setSelling] = useKept('lot-open', null)
  const remove = useAction()
  if (!data) return <Notice error={error} />
  if (selling) {
    return (
      <div className="space-y-5">
        <button type="button" className="link" onClick={() => mayLeave() && setSelling(null)}>{t('Back to members')}</button>
        <ListingForm profiles={profiles} start={{ profile_id: group, name: selling.name, quantity: selling.quantity, unit: selling.unit, sale: 'bulk' }} onSaved={() => {}} />
      </div>
    )
  }
  if (editing) return <MemberForm member={editing} group={group} onDone={() => { setEditing(null); reload() }} />
  return (
    <>
      {data.combined.length > 0 && (
        <section>
          <h2>{t('Ready together')}</h2>
          <ul className="rows">{data.combined.map((x) => <li key={x.name + x.unit} className="!items-center max-sm:flex-wrap"><Picture item={{ photos: [], crop: x.name }} className="!w-14 shrink-0 !rounded-xl" /><span className="min-w-0 flex-1 max-sm:basis-48"><b className="text-lg">{quantity(x.quantity, x.unit)} {t(x.name)}</b><span className="muted block">{t(x.members === 1 ? 'from 1 member' : 'from {n} members', { n: number(x.members) })}</span></span><button type="button" className="btn-quiet" onClick={() => setSelling(x)}>{t('Sell as one lot')}</button></li>)}</ul>
        </section>
      )}
      <section>
        <div className="flex flex-wrap items-center gap-4"><h2 className="mr-auto">{t('Members')}</h2><button type="button" className="btn" onClick={() => setEditing({})}><Icon name="plus" size={18} />{t('Add a member')}</button></div>
        <p className="muted mt-1">{t('Private. Only you and our team can see this list.')}</p>
        <Notice error={remove.error} />
        {data.members.length === 0 && <p className="mt-5 max-w-md">{t('Add members and what each has ready. The amounts are added up for you.')}</p>}
        <ul className="rows">{data.members.map((m) => (
          <li key={m.id} className="flex-wrap"><span className="min-w-0 flex-1 basis-48"><b>{m.name}</b><span className="muted block">{[m.village, m.phone].filter(Boolean).join(' · ')}</span></span>
            <span className="basis-56 text-[.9375rem]">{m.produce.map((x) => `${quantity(x.quantity, x.unit)} ${t(x.name)}`).join(', ') || <span className="text-muted-foreground">{t('Nothing ready')}</span>}</span>
            <span className="acts max-sm:w-full"><button type="button" className="link" onClick={() => setEditing(m)}>{t('Edit')}</button><button type="button" className="link max-sm:ml-auto !text-bad" disabled={remove.busy} onClick={() => window.confirm(t('Remove this member for good?')) && remove.run(async () => { await api(`/my/members/${m.id}`, { method: 'DELETE' }); reload() })}>{t('Remove')}</button></span></li>
        ))}</ul>
      </section>
    </>
  )
}

function Sales() {
  const { t, money, number, quantity, month } = useI18n()
  const { data, error } = useLoad(() => api('/my/sales'))
  if (!data) return <Notice error={error} />
  const facts = [['Times your profile was opened', data.views], ['Listings on the site', data.listings], ['Quotes sent', data.quotes], ['Quotes accepted', data.quotes_accepted]]
  return (
    <div className="space-y-12">
      <dl className="facts !grid-cols-2 lg:!grid-cols-4">{facts.map(([label, n]) => <div key={label}><dt>{t(label)}</dt><dd className="text-3xl tabular-nums">{number(n)}</dd></div>)}</dl>
      {data.products.length === 0 ? <Empty title={t('No sale yet')}><p className="mt-2 max-w-md">{t('An order counts as a sale once it is delivered.')}</p></Empty> : (
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
          <section><h2 className="mb-4">{t('Sold, by product')}</h2><Bars rows={data.products.map((x) => ({ key: x.product + x.unit, label: `${t(x.product)}, ${quantity(x.quantity, x.unit)}`, value: x.value, words: money(x.value) }))} /></section>
          <section><h2 className="mb-4">{t('Sold, by month')}</h2><Bars rows={data.months.map((x) => ({ key: x.month, label: `${month(Number(x.month.slice(5)))} ${x.month.slice(0, 4)}`, value: x.value, words: money(x.value) }))} /></section>
        </div>
      )}
    </div>
  )
}

function Demand() {
  const { t } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/my/demand'), api('/my/profiles')]))
  if (!data) return <Notice error={error} />
  const profiles = data[1].filter((p) => p.status === 'published')
  if (!data[0].length) return <Empty title={t('No buyer is asking for your crops right now')}><p className="mt-2 max-w-md">{t('Requests for the crops on your profile appear here. You can also look through all of them.')}</p><p className="mt-5"><Link className="link" to="/requirements">{t('See everything buyers need')}</Link></p></Empty>
  return <ul className="needs">{data[0].map((x) => <NeedForProducer key={x.id} item={x} profiles={profiles} onChange={reload} />)}</ul>
}

// --- A buyer's requirements and their quotes ---

const NEED_STATUS = { pending: 'Our team is checking it', open: 'Producers can see it', closed: 'Closed', rejected: 'Not approved' }

function Quotes({ need, onChange }) {
  const { t, date, money, quantity } = useI18n()
  const { run, busy, error } = useAction()
  const answer = (offer, word) => run(async () => { await api(`/offers/${offer.id}/${word}`, { method: 'POST' }); onChange() })
  const cheapest = Math.min(...need.offers.filter((o) => o.quantity >= need.quantity).map((o) => o.price))
  if (!need.offers.length) return need.status === 'open' ? <p className="muted">{t('No quotes yet. We tell you when one arrives.')}</p> : null
  return (
    <div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('Quotes for {what}', { what: need.product })}>
        <table className="table quotes">
          <thead><tr>{['Producer', 'Price', 'Amount', 'In all', 'Ready', 'Delivery', ''].map((h) => <th key={h} scope="col">{h && t(h)}</th>)}</tr></thead>
          <tbody>
            {need.offers.map((o) => (
              <tr key={o.id}>
                <th scope="row"><Link className="link" to={`/profiles/${o.profile_id}`}>{o.producer}</Link><span className="block font-normal">{o.district}</span><span className="block font-normal"><Verified yes={o.verified} /> <Stars rating={o.rating} /></span></th>
                <td data-label={t('Price')} className="whitespace-nowrap"><b className="text-base">{money(o.price)}</b> / {t(need.unit)}{o.price === cheapest && need.offers.length > 1 && <span className="tag mt-1 block w-fit">{t('Lowest for the full amount')}</span>}</td>
                <td data-label={t('Amount')} className="whitespace-nowrap">{quantity(o.quantity, need.unit)}{o.quantity < need.quantity && <span className="muted block">{t('part of it')}</span>}</td>
                <td data-label={t('In all')} className="whitespace-nowrap">{money(o.price * o.quantity)}</td>
                <td data-label={t('Ready')} className="whitespace-nowrap">{o.available_from ? date(o.available_from) : t('Now')}</td>
                <td data-label={t('Delivery')}>{t(o.delivery ? 'Delivers' : 'You collect')}{o.grade && <span className="muted block">{t('Grade')}: {o.grade}</span>}{o.note && <span className="muted block max-w-[16rem]">{o.note}</span>}</td>
                <td className="whitespace-nowrap">{o.status === 'shared' ? <span className="acts !gap-x-4"><button type="button" className="btn !min-h-[2.75rem] !px-4" disabled={busy} onClick={() => answer(o, 'accept')}>{t('Accept')}</button> <button type="button" className="link" disabled={busy} onClick={() => answer(o, 'decline')}>{t('Decline')}</button></span> : <b>{t(o.status === 'accepted' ? 'Accepted' : 'Declined')}</b>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Notice error={error} />
      <p className="muted mt-3">{t('Accepting starts an order. Our team confirms it with the producer before anything moves.')}</p>
    </div>
  )
}

function Requirements() {
  const { t } = useI18n()
  const { data, error: failed, reload } = useLoad(() => api('/my/requirements'))
  const { run, busy, error } = useAction()
  if (!data) return <Notice error={failed} />
  const post = <Link className="btn" to="/requirements/new"><Icon name="plus" size={18} />{t('Post what you need')}</Link>
  if (!data.length) return <Empty title={t('Let producers come to you')}><p className="mt-2 max-w-md">{t('Say what you need, how much and by when. Compare the quotes side by side here.')}</p><p className="mt-5">{post}</p></Empty>
  return (
    <div className="space-y-6">
      {post}
      <Notice error={error} />
      <ul className="needs">
        {data.map((x) => (
          <Need key={x.id} item={x} own more={<Quotes need={x} onChange={reload} />}>
            <p className="acts mt-1 !gap-x-4"><span className="tag">{t(NEED_STATUS[x.status])}</span>{x.invited.length > 0 && <span className="muted">{t('Sent to')}: {x.invited.join(', ')}</span>}{['open', 'pending'].includes(x.status) && <button type="button" className="link" disabled={busy} onClick={() => run(async () => { await api(`/requirements/${x.id}/close`, { method: 'POST' }); reload() })}>{t('Close it')}</button>}</p>
            {x.review_note && <p className="mt-2 text-sm">{t('Note from our team')}: {x.review_note}</p>}
          </Need>
        ))}
      </ul>
    </div>
  )
}

// --- For everyone ---

function Orders() {
  const { t, money, date, quantity } = useI18n()
  const { data, error } = useLoad(() => api('/my/deals'))
  if (!data) return <Notice error={error} />
  if (!data.length) return <Empty title={t('No enquiries yet')}><p className="mt-5"><Link className="btn" to="/market">{t('Browse produce')}</Link></p></Empty>
  return (
    <ul className="rows">
      {data.map((d) => (
        <li key={d.id} className="max-sm:flex-wrap max-sm:!gap-y-2">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <Link className="link text-lg" to={`/deals/${d.id}`}>{quantity(d.final_quantity ?? d.quantity, d.unit)} {t(d.product)}</Link>
            <p>{d.side === 'buyer' ? `${t('From')} ${d.profile_name}` : `${t('Buyer')}: ${d.buyer_name}`} · {date(d.created_at)}</p>
          </div>
          {(d.final_price ?? d.offer_price) != null && <b className="tabular-nums">{money(d.final_price ?? d.offer_price)} / {t(d.unit)}</b>}
          <span className="tag">{t(d.tracking === 'live' ? 'On the way' : ORDER_STEPS[d.status])}</span>
        </li>
      ))}
    </ul>
  )
}

function Saved() {
  const { t } = useI18n()
  const { data, error } = useLoad(() => api('/my/favourites'))
  if (!data) return <Notice error={error} />
  if (!data.listings.length && !data.profiles.length) return <Empty title={t('Nothing saved yet')}><p className="mt-2">{t('Press Save on produce or a producer to find it here again.')}</p><p className="mt-5"><Link className="btn" to="/market">{t('Browse produce')}</Link></p></Empty>
  return (
    <div className="space-y-10">
      {data.listings.length > 0 && <ul className="produce-grid">{data.listings.map((x) => <li key={x.id}><ListingCard item={x} /></li>)}</ul>}
      {data.profiles.length > 0 && <ul className="people">{data.profiles.map((p) => <li key={p.id}><i><Icon name={p.type} size={22} /></i><span className="min-w-0"><Link className="link text-lg" to={`/profiles/${p.id}`}>{p.name}</Link><span className="block">{t(TYPES[p.type].label)}, {p.district}</span></span><span className="side"><Verified yes={p.verified} /></span></li>)}</ul>}
    </div>
  )
}

function Profiles() {
  const { t } = useI18n()
  const { data, error, reload } = useLoad(() => api('/my/profiles'))
  const [editing, setEditing] = useKept('profile-open', null)
  if (!data) return <Notice error={error} />
  if (editing) {
    return (
      <div className="max-w-3xl space-y-4">
        <button type="button" className="link" onClick={() => mayLeave() && setEditing(null)}>{t('Back to my profiles')}</button>
        <ProfileForm profile={editing === 'new' ? null : data.find((p) => p.id === editing)} saveLabel="Send for approval" saved={'Sent. Our team checks it before buyers see it.'} onPhotos={reload}
          onSave={async (form) => {
            const saved = await api(editing === 'new' ? '/my/profiles' : `/my/profiles/${editing}`, { method: editing === 'new' ? 'POST' : 'PUT', body: form })
            reload()
            setEditing(saved.id)
          }} />
      </div>
    )
  }
  return (
    <div className="space-y-6">
      <button type="button" className="btn" onClick={() => setEditing('new')}><Icon name="plus" size={18} />{t('Add a profile')}</button>
      {data.length === 0 && <p className="max-w-md">{t('A profile puts your farm, group or business on the map once our team approves it.')}</p>}
      <ul className="rows">
        {data.map((p) => (
          <li key={p.id} className="flex-wrap">
            <Icon name={p.type} size={24} className="text-forest" /><b className="min-w-0 flex-1 text-lg">{p.name}</b><State item={p} />
            <span className="acts">{p.status === 'published' && <Link className="link" to={`/profiles/${p.id}`}>{t('View')}</Link>}
              <button type="button" className="link" onClick={() => setEditing(p.id)}>{t('Edit')}</button></span>
            {p.status === 'published' && p.facilities.length > 0 && (
              <section className="w-full sm:ml-10">
                <h2 className="text-base">{t('How full is it now?')}</h2>
                <p className="muted">{t('Update this often. It helps others find free space, and our team see what the area lacks.')}</p>
                <ul className="mt-3 max-w-3xl space-y-5">{p.facilities.map((f) => <li key={f.id} className="!block !py-0"><UsedForm key={f.used} f={f} onChange={reload} /></li>)}</ul>
              </section>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function News() {
  const { t, date } = useI18n()
  const { data, error } = useLoad(async () => {
    const list = await api('/my/notices')
    if (list.some((x) => x.new)) api('/my/notices/read', { method: 'POST' }).catch(() => {})
    return list
  })
  if (!data) return <Notice error={error} />
  if (!data.length) return <Empty title={t('Nothing new')}><p className="mt-2 max-w-md">{t('News about your listings, quotes, messages and orders appears here.')}</p></Empty>
  return <ul className="rows">{data.map((x) => <li key={x.id} data-new={x.new}><span className="min-w-0 flex-1">{x.new && <span className="sr-only">{t('New')}: </span>}<b>{x.subject}</b><span className="block">{x.body}</span></span><span className="muted">{date(x.created_at)}</span></li>)}</ul>
}

const PARTS = {
  listings: ['My produce', Listings], demand: ['Buyers need', Demand], requirements: ['My requirements', Requirements], orders: ['Enquiries and orders', Orders], transport: ['Transport', Transport],
  members: ['Members', Members], sales: ['Sales', Sales], saved: ['Saved', Saved], profiles: ['My profiles', Profiles], news: ['News', News],
}
const FOR = { producer: ['listings', 'demand', 'orders', 'transport', 'members', 'sales', 'requirements', 'saved', 'profiles', 'news'], business: ['requirements', 'orders', 'transport', 'saved', 'profiles', 'news'], consumer: ['orders', 'saved', 'requirements', 'news'] }

export default function DashboardPage({ user }) {
  const { t } = useI18n()
  const [params] = useSearchParams()
  if (user === undefined) return null
  if (!user) return <Navigate to={signInPath(`/dashboard?${params}`, ['listings', 'profiles', 'demand', 'members', 'sales'].includes(params.get('tab')) ? '&sell=1' : '')} replace />
  if (user.role === 'admin') return <Navigate to="/admin" replace />
  const tabs = FOR[user.role]
  const tab = tabs.includes(params.get('tab')) ? params.get('tab') : tabs[0]
  const Part = PARTS[tab][1]
  return (
    <div className="page">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto">{user.organisation ?? user.name}</h1>
        <Link className="link" to="/account">{t('Account settings')}</Link>
        <SignOutButton />
      </div>
      <Tabs label={t('Dashboard')} open={tab}>
        {tabs.map((key) => <Link key={key} to={`?tab=${key}`} aria-current={key === tab ? 'page' : undefined}>{t(PARTS[key][0])}</Link>)}
      </Tabs>
      <Part key={[tab, params.get('name'), params.get('quantity'), params.get('price')].join(' ')} />
    </div>
  )
}
