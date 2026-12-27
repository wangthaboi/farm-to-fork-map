// The team's marketplace work. English only, like the rest of the admin area.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import ListingForm from '../components/ListingForm'
import { moment, useI18n } from '../i18n'
import { AVAILABILITY, FREQUENCY, REASONS, SALES, TYPES } from '../options'
import { bring, Fields, mayLeave, Notice, useAction, useForm, useLoad, useUnsaved } from '../ui'

const show = (value) => (value == null || value === '' ? '–' : value === true ? 'Yes' : value === false ? 'No' : String(value))
const LISTING = {
  name: 'Product', variety: 'Variety', quantity: 'Quantity', unit: 'Unit', price: 'Price (₹)', min_order: 'Smallest order', availability: 'When', harvest_date: 'Harvest date', sale: 'Who can buy',
  grade: 'Grade', packaging: 'Packaging', certification: 'Certification', quality: 'Quality', pickup: 'Pickup', delivery: 'Delivery', description: 'Description',
}
const words = (key, value) => show(key === 'availability' ? AVAILABILITY[value]?.label : key === 'sale' ? SALES[value]?.label : value)

/** Yes or no with a note. The person hears the note when the answer is no. */
function Decide({ yes, no = 'Do not approve', needNote = true, send, onDone }) {
  const [note, setNote] = useState('')
  useUnsaved(note, '')
  const { run, busy, error } = useAction()
  const go = (approve) => run(async () => { await send(approve, note || null); onDone() })
  return (
    <div className="mt-4 space-y-3">
      <label className="block max-w-xl text-sm font-medium">Note{needNote && ' (needed if you do not approve)'}<input className="input mt-1" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
      <Notice error={error} />
      <div className="flex flex-wrap gap-3"><button type="button" className="btn" disabled={busy} onClick={() => go(true)}>{yes}</button><button type="button" className="btn-quiet" disabled={busy || (needNote && !note.trim())} onClick={() => go(false)}>{no}</button></div>
    </div>
  )
}

function ListingReview({ item, onDone }) {
  const after = item.submission
  const keys = Object.keys(LISTING).filter((k) => (after ? show(after[k]) !== show(item[k]) : item[k] != null && item[k] !== ''))
  const photos = item.photos.filter((p) => !p.approved)
  return (
    <>
      <p><b className="text-lg">{item.name}</b> from {item.producer} {after ? '(changed)' : '(new)'}</p>
      {keys.length > 0 && (
        <div className="overflow-x-auto"><table className="table mt-2">
          <thead><tr><th>Field</th>{after && <th>Buyers see now</th>}<th>{after ? 'Asked for' : 'Given'}</th></tr></thead>
          <tbody>{keys.map((k) => <tr key={k}><td>{LISTING[k]}</td>{after && <td>{words(k, item[k])}</td>}<td className="font-medium">{words(k, (after ?? item)[k])}</td></tr>)}</tbody>
        </table></div>
      )}
      {photos.length > 0 && <ul className="mt-3 flex flex-wrap gap-3">{photos.map((p) => <li key={p.id}><img className="h-28 w-28 rounded-xl object-cover" src={`/media/${p.filename}`} alt={p.caption || 'New photo'} /></li>)}</ul>}
      {!keys.length && !photos.length && <p className="mt-2">No text was changed.</p>}
      <Decide yes="Approve and publish" onDone={onDone} send={(approve, note) => api(`/admin/listings/${item.id}/review`, { method: 'POST', body: { token: item.review_token, approve, note } })} />
    </>
  )
}

function MessageReview({ m, onDone }) {
  const { money } = useI18n()
  const other = m.sender === 'buyer' ? 'producer' : 'buyer'
  const [body, setBody] = useState(m.body)
  useUnsaved(body, m.body)
  const { run, busy, error } = useAction()
  const send = (share) => run(async () => { await api(`/admin/messages/${m.id}/pass-on`, { method: 'POST', body: { share, body: share ? body : null } }); onDone() })
  return (
    <>
      <p><b className="text-lg">{m.sender === 'buyer' ? m.buyer : m.producer}</b> to the {other}, about {m.product}</p>
      {(m.price != null || m.quantity != null) && <p className="font-semibold">New offer: {[m.quantity != null && `quantity ${m.quantity}`, m.price != null && `${money(m.price)} per unit`].filter(Boolean).join(', ')}</p>}
      <label className="mt-3 block max-w-2xl text-sm font-medium">What the {other} will read. Take out phone numbers and emails.<textarea className="input mt-1" rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <Notice error={error} />
      <div className="mt-3 flex flex-wrap gap-3"><button type="button" className="btn" disabled={busy || !body.trim()} onClick={() => send(true)}>Pass on to the {other}</button><button type="button" className="btn-quiet" disabled={busy} onClick={() => send(false)}>Dealt with, do not pass on</button></div>
    </>
  )
}

export function Queue({ open }) {
  const { money, date, quantity } = useI18n()
  const { data, error, reload } = useLoad(() => api('/admin/queue'))
  const close = useAction()
  if (!data) return <Notice error={error} />
  const post = (path) => (approve, note) => api(path, { method: 'POST', body: { approve, note } })
  const parts = [
    ['Messages to pass on', data.messages, (m) => <MessageReview m={m} onDone={reload} />],
    ['New enquiries', data.deals, (d) => <p className="flex flex-wrap items-center gap-x-5 gap-y-2"><span className="min-w-0 flex-1"><b className="text-lg">{d.product}, {quantity(d.quantity, d.unit)}</b><span className="block">{d.buyer_name} to {d.profile_name}, {date(d.created_at)}</span></span><button type="button" className="btn-quiet" onClick={() => open('Deals')}>Open Deals</button></p>],
    ['Quotes to check', data.offers, (o) => (
      <>
        <p><b className="text-lg">{o.producer}</b> offers {quantity(o.quantity, o.unit)} of {o.product} at {money(o.price)} / {o.unit}</p>
        <p>Asked for: {quantity(o.wanted, o.unit)}{o.target_price != null && ` at ${money(o.target_price)}`}. {o.delivery ? 'Delivers.' : 'Buyer collects.'} {o.grade && `Grade ${o.grade}.`} {o.note && `“${o.note}”`}</p>
        <Decide yes="Send to the buyer" no="Ask for a change" onDone={reload} send={post(`/admin/offers/${o.id}/decision`)} />
      </>
    )],
    ['Buyer requirements', data.requirements, (r) => (
      <>
        <p><b className="text-lg">{r.product}, {quantity(r.quantity, r.unit)}</b> for {r.buyer_name} ({r.buyer_type})</p>
        <p>{[r.target_price != null && `Wants to pay ${money(r.target_price)} / ${r.unit}`, FREQUENCY[r.frequency].label, r.needed_by && `by ${date(r.needed_by)}`, r.delivery_place && `to ${r.delivery_place}`, r.quality, r.details].filter(Boolean).join('. ')}.</p>
        <p className="muted">Private contact: {[r.buyer_phone, r.buyer_email].filter(Boolean).join(', ') || 'none'}. {r.invited.length ? `Only for: ${r.invited.join(', ')}` : 'For every producer.'}</p>
        <Decide yes="Show to producers" onDone={reload} send={post(`/admin/requirements/${r.id}/decision`)} />
      </>
    )],
    ['Listings to approve', data.listings, (x) => <ListingReview item={x} onDone={reload} />],
    ['Profiles to approve', data.profiles, (p) => <p className="flex flex-wrap items-center gap-5"><b className="min-w-0 flex-1 text-lg">{p.name}{p.new ? '' : ' (changed)'}</b><button type="button" className="btn-quiet" onClick={() => open('Profiles', p.id)}>Check it</button></p>],
    ['Reviews to check', data.reviews, (r) => <><p><b className="text-lg">{r.rating} of 5</b> for {r.producer}, {r.product}</p>{r.comment && <p>“{r.comment}”</p>}<Decide yes="Publish" no="Do not publish" needNote={false} onDone={reload} send={post(`/admin/reviews/${r.id}/decision`)} /></>],
    ['Reported problems', data.reports, (r) => <><p><b className="text-lg">{REASONS[r.reason].label}</b>: <Link className="link in-text" to={r.listing_id ? `/market/${r.listing_id}` : `/profiles/${r.profile_id}`}>{r.name}</Link>, {date(r.created_at)}</p>{r.details && <p>“{r.details}”</p>}<button type="button" className="btn-quiet mt-3" disabled={close.busy} onClick={() => close.run(async () => { await api(`/admin/reports/${r.id}/close`, { method: 'POST' }); reload() })}>Mark as dealt with</button></>],
  ].filter(([, list]) => list.length)
  if (!parts.length) return <section className="empty"><div><h2>Everything is dealt with</h2><p className="mt-2">New approvals, messages and enquiries appear here.</p></div></section>
  return (
    <div className="space-y-10">
      <Notice error={close.error} />
      {parts.map(([title, list, draw]) => (
        <section key={title}>
          <h2>{title} <span className="tag ml-1 align-middle">{list.length}</span></h2>
          <ul className="mt-3 divide-y divide-border">{list.map((x) => <li key={x.id} className="py-6">{draw(x)}</li>)}</ul>
        </section>
      ))}
    </div>
  )
}

const FOR_PRODUCER = { quantity: 'How much do they have?', price: 'Their price (₹ per unit)', delivery: 'The producer can deliver' }

/** Something for sale, entered by our team for a producer. It needs no approval. listing: { id: 'new' } or one from the list. */
function EditListing({ listing, onSaved, onPhotos, onClose }) {
  const { data, error } = useLoad(() => api('/admin/profiles'))
  const remove = useAction()
  if (!data) return <Notice error={error} />
  const fresh = listing.id === 'new'
  const profiles = [...data].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ id: p.id, name: `${p.name}, ${p.district}${p.status === 'published' ? '' : ' (hidden profile)'}` }))
  const hidden = !fresh && data.find((p) => p.id === listing.profile_id)?.status !== 'published'
  return (
    <div ref={bring} className="scroll-mt-24 space-y-5 outline-none">
      <h2 className="outline-none">{fresh ? 'Add a listing' : `Edit ${listing.name}`}</h2>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="link" onClick={() => mayLeave() && onClose()}>All listings</button>
        {!fresh && !hidden && <Link className="link" to={`/market/${listing.id}`}>View page</Link>}
        {!fresh && <button type="button" className="link ml-auto !text-bad" disabled={remove.busy} onClick={() => window.confirm(`Delete ${listing.name} for good?`) && remove.run(async () => { await api(`/listings/${listing.id}`, { method: 'DELETE' }); onClose() })}>Delete</button>}
      </div>
      <Notice error={remove.error} />
      {!data.length ? <p>Add a profile first. A listing belongs to a producer.</p> : (
        <>
          {fresh && <p>This goes on the marketplace as soon as you publish it. Listings of a hidden profile stay hidden until that profile is published.</p>}
          {hidden && <p>Buyers cannot see this yet, because the producer’s profile is hidden. Publish it in Profiles.</p>}
          <ListingForm listing={fresh ? undefined : listing} profiles={profiles} onSaved={onSaved} onPhotos={onPhotos} team={{ send: fresh ? 'Publish listing' : 'Save', sent: 'Saved', labels: FOR_PRODUCER }} />
        </>
      )}
    </div>
  )
}

/** Every listing and requirement, whatever its state. */
export function Market() {
  const { money, date, quantity } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/listings'), api('/admin/requirements')]))
  const { run, busy, error: failed } = useAction()
  const [editing, setEditing] = useState(null)
  if (!data) return <Notice error={error} />
  const [listings, needs] = data
  if (editing) return <EditListing listing={listings.find((x) => x.id === editing.id) ?? editing} onSaved={(saved) => { setEditing(saved); reload() }} onPhotos={reload} onClose={() => { setEditing(null); reload() }} />
  return (
    <div className="space-y-10">
      <Notice error={failed} />
      <section><div className="flex flex-wrap items-center gap-4"><h2>Listings</h2><button type="button" className="btn ml-auto" onClick={() => setEditing({ id: 'new' })}>Add a listing</button></div>
        {listings.length === 0 ? <p className="mt-2">No listings yet.</p> : <div className="mt-3 overflow-x-auto"><table className="table">
          <thead><tr><th>Product</th><th>Producer</th><th>Left</th><th>Price</th><th>Status</th><th>Certification</th><th><span className="sr-only">Edit</span></th></tr></thead>
          <tbody>{listings.map((x) => (
            <tr key={x.id}><td><Link className="link" to={`/market/${x.id}`}>{x.name}</Link></td><td>{x.producer}</td><td>{quantity(x.quantity, x.unit)}<span className="muted block">{AVAILABILITY[x.availability].label}</span></td><td>{x.price == null ? 'Ask' : money(x.price)}</td><td>{x.status}{x.review_token && <span className="tag ml-2 !bg-note">Waiting</span>}</td>
              <td>{x.certification ? <>{x.certification}<button type="button" className="link ml-3" disabled={busy} onClick={() => run(async () => { await api(`/admin/listings/${x.id}/certification`, { method: 'PUT', body: { verified: !x.certification_verified } }); reload() })}>{x.certification_verified ? 'Proof seen. Undo' : 'I have seen the proof'}</button></> : '–'}</td>
              <td>{!x.review_token && <button type="button" className="link" aria-label={`Edit ${x.name} from ${x.producer}`} onClick={() => setEditing(x)}>Edit</button>}</td></tr>
          ))}</tbody></table></div>}
      </section>
      <section><h2>Buyer requirements</h2>
        {needs.length === 0 ? <p className="mt-2">No requirements yet.</p> : <div className="mt-3 overflow-x-auto"><table className="table">
          <thead><tr><th>Needed</th><th>Buyer</th><th>Private contact</th><th>Status</th><th>Quotes</th></tr></thead>
          <tbody>{needs.map((r) => (
            <tr key={r.id}><td><b>{r.product}</b>, {quantity(r.quantity, r.unit)}{r.needed_by && <span className="muted block">by {date(r.needed_by)}</span>}</td><td>{r.buyer_name}</td><td>{[r.buyer_phone, r.buyer_email].filter(Boolean).join(', ') || '–'}</td><td>{r.status}</td>
              <td>{r.offers.length === 0 ? 'None' : r.offers.map((o) => <span key={o.id} className="block">{o.producer}: {money(o.price)} ({o.status})</span>)}</td></tr>
          ))}</tbody></table></div>}
      </section>
    </div>
  )
}

const CATEGORY = { spice: { label: 'Spice' }, fruit: { label: 'Fruit' }, vegetable: { label: 'Vegetable' }, grain: { label: 'Grain' }, tea: { label: 'Tea' }, other: { label: 'Other' } }
const comma = (list) => (list ?? []).join(', ')

/** Crop names in every language. Search and the marketplace use these to understand what people type. */
export function Crops() {
  const { data, error, reload } = useLoad(() => api('/admin/commodities'))
  const [form, setForm, open] = useForm(null)
  const { run, busy, error: failed } = useAction()
  if (!data) return <Notice error={error} />
  const save = (e) => {
    e.preventDefault()
    const { id, name, category, featured, hi, ne, bn, aliases } = form
    const body = { name, category, featured: !!featured, names: Object.fromEntries(Object.entries({ hi, ne, bn }).filter(([, v]) => v)), aliases: (aliases ?? '').split(',').map((x) => x.trim()).filter(Boolean) }
    run(async () => { await api(id ? `/admin/commodities/${id}` : '/admin/commodities', { method: id ? 'PUT' : 'POST', body }); open(null); reload() })
  }
  if (form) {
    return (
      <form ref={bring} className="card max-w-3xl scroll-mt-24 space-y-4" onSubmit={save}>
        <h2 className="outline-none">{form.id ? 'Edit' : 'Add'} a crop</h2>
        <Fields value={form} onChange={setForm} fields={[
          { key: 'name', label: 'Name in English', required: true }, { key: 'category', label: 'Group', type: 'select', options: CATEGORY, required: true },
          { key: 'ne', label: 'Nepali' }, { key: 'hi', label: 'Hindi' }, { key: 'bn', label: 'Bengali' }, { key: 'featured', label: 'Show on the homepage', type: 'checkbox' },
          { key: 'aliases', label: 'Other names people type', type: 'textarea', hint: 'Separate them with commas. For example: badi elaichi, black cardamom' },
        ]} />
        <Notice error={failed} />
        <div className="flex gap-3"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn-quiet" onClick={() => open(null)}>Cancel</button>
          {form.id && <button type="button" className="link ml-auto !text-bad" disabled={busy} onClick={() => window.confirm(`Delete ${form.name} for good?`) && run(async () => { await api(`/admin/commodities/${form.id}`, { method: 'DELETE' }); open(null); reload() })}>Delete</button>}</div>
      </form>
    )
  }
  return (
    <div className="space-y-4">
      <button type="button" className="btn" onClick={() => open({ category: 'other' })}>Add a crop</button>
      <div className="overflow-x-auto"><table className="table">
        <thead><tr><th>Crop</th><th>Group</th><th>Nepali, Hindi, Bengali</th><th>Other names</th></tr></thead>
        <tbody>{data.map((x) => <tr key={x.id}><td><button type="button" className="link" onClick={() => open({ ...x, ...x.names, aliases: comma(x.aliases) })}>{x.name}</button>{x.featured && <span className="tag ml-2">Homepage</span>}</td><td>{CATEGORY[x.category].label}</td><td>{comma([x.names.ne, x.names.hi, x.names.bn].filter(Boolean)) || '–'}</td><td>{comma(x.aliases) || '–'}</td></tr>)}</tbody>
      </table></div>
    </div>
  )
}

export function Activity() {
  const { data, error } = useLoad(() => api('/admin/activity'))
  if (!data) return <Notice error={error} />
  if (!data.length) return <p>Nothing has been changed yet.</p>
  return <div className="overflow-x-auto"><table className="table"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>{data.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{moment(a.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td><td>{a.who ?? 'Removed account'}</td><td className="break-words">{a.action}</td></tr>)}</tbody></table></div>
}

/** Inside a deal: what was said, and a message from the team. */
export function DealTalk({ deal }) {
  const { money, date } = useI18n()
  const { data, error, reload } = useLoad(() => api(`/admin/deals/${deal.id}/messages`), [deal.id])
  const [form, setForm, open] = useForm({ to: 'both' })
  const { run, busy, error: failed } = useAction()
  if (!data) return <Notice error={error} />
  return (
    <div className="space-y-3 border-t border-ink/10 pt-4"><b>Messages</b>
      {data.length === 0 && <p>None yet.</p>}
      <ul className="space-y-3">{data.map((m) => (
        <li key={m.id} className="rounded-2xl bg-muted p-4">
          <p><b>{{ buyer: deal.buyer_name, producer: deal.profile_name, team: 'Our team' }[m.sender]}</b>, {date(m.created_at)} <span className="tag ml-1">{!m.handled ? 'Waiting for you' : m.to_buyer && m.to_producer && m.sender === 'team' ? 'Sent to both' : m.sender === 'team' ? `Sent to the ${m.to_buyer ? 'buyer' : 'producer'}` : (m.sender === 'buyer' ? m.to_producer : m.to_buyer) ? 'Passed on' : 'Kept by the team'}</span></p>
          {m.handled ? <p className="whitespace-pre-line">{m.body}{m.price != null && ` (offer: ${money(m.price)})`}{m.shared_body && m.shared_body !== m.body && <span className="muted block">Passed on as: {m.shared_body}</span>}</p> : <MessageReview m={m} onDone={reload} />}
        </li>
      ))}</ul>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/admin/deals/${deal.id}/messages`, { method: 'POST', body: form }); open({ to: form.to }); reload() }) }}>
        <Fields value={form} onChange={setForm} fields={[{ key: 'to', label: 'Write to', type: 'select', required: true, options: { both: { label: 'Both sides' }, buyer: { label: 'The buyer' }, producer: { label: 'The producer' } } }, { key: 'price', label: 'Price, if you are suggesting one (₹)', type: 'number' }, { key: 'body', label: 'Message', type: 'textarea', required: true }]} />
        <Notice error={failed} /><button className="btn-quiet" disabled={busy}>Send</button>
      </form>
    </div>
  )
}

export function VerifyProfile({ profile, onDone }) {
  const { date } = useI18n()
  const { run, busy, error } = useAction()
  const yes = !!profile.verified_on
  return (
    <div className="card flex flex-wrap items-center gap-x-6 gap-y-3">
      <p className="min-w-0 flex-1"><b>{yes ? `Verified on ${date(profile.verified_on)}` : 'Not verified'}</b><span className="muted block">Verify only after you have checked who runs it: {TYPES[profile.type].producer ? 'a visit, a call or its papers.' : 'its papers or a call.'} Buyers see this mark.</span></p>
      <button type="button" className="btn-quiet" disabled={busy} onClick={() => run(async () => { await api(`/admin/profiles/${profile.id}/verified`, { method: 'PUT', body: { verified: !yes } }); onDone() })}>{yes ? 'Remove the mark' : 'Mark as verified'}</button>
      <Notice error={error} />
    </div>
  )
}
