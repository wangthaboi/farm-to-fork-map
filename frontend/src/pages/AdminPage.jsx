// The team's area. English only: it is not part of the public website.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnalysisAdmin } from '../admin/Analysis'
import { Clusters } from '../admin/Clusters'
import { AssistantAdmin } from '../admin/Notes'
import { Opportunities, Production, Reports } from '../admin/Reports'
import { RolesAccess } from '../admin/RolesAccess'
import { TransportAdmin } from '../admin/Transport'
import { Activity, Crops, DealTalk, Market, Queue, VerifyProfile } from '../admin/Work'
import { api, explain } from '../api'
import ProfileForm from '../components/ProfileForm'
import { routeMap } from '../components/SupplyChain'
import Track from '../components/Track'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { saveLook } from '../look'
import SmallMap from '../map/SmallMap'
import { DEAL_STATUS, LEVELS, MODES, ROLES, STOPS, TYPES, UNITS, asOptions } from '../options'
import { bring, districtFile, Fields, inDistrict, mayLeave, Notice, SignOutButton, useAction, useForm, useLoad, useUnsaved } from '../ui'

const today = () => new Date().toLocaleDateString('en-CA')
const STATUS = { draft: { label: 'Draft (hidden)' }, published: { label: 'Published' } }
const show = (value) => (value == null || value === '' ? '–' : typeof value === 'object' ? JSON.stringify(value) : String(value))
// A list of records in a profile, such as its products, in words. Numbers and readings the server adds are no change.
const LISTS = ['products', 'herds', 'trees', 'facilities', 'other'], ADDED = ['id', 'used', 'used_on']
const inWords = (item) => Object.entries(item).filter(([key, value]) => !ADDED.includes(key) && value != null && value !== '' && value !== false && !(Array.isArray(value) && !value.length)).map(([key, value]) => (value === true ? key : `${key.replaceAll('_', ' ')}: ${value}`)).join(', ')
const lines = (key, list) => (list ?? []).map((item) => (key === 'other' ? `${item.label}: ${item.value}` : inWords(key === 'facilities' ? { ...item, unit: null } : item))).join('\n')

// --- Profiles ---

function Review({ profile, onDone }) {
  const { run, busy, error } = useAction()
  const [note, setNote] = useState('')
  const typed = useUnsaved(note || '', '')
  const decide = (approve) => mayLeave(typed) && run(async () => {
    await api(`/admin/profiles/${profile.id}/review`, { method: 'POST', body: { token: profile.review_token, approve, note } })
    onDone()
  })
  const changes = Object.entries(profile.submission ?? {}).map(([key, after]) => {
    const before = profile[key]
    return LISTS.includes(key) ? [key, lines(key, before), lines(key, after)] : [key, before, after]
  }).filter(([, before, after]) => show(before) !== show(after))
  const newPhotos = profile.photos.filter((p) => !p.approved).length
  return (
    <section className="card space-y-3 border-2 border-sun">
      <h2>Waiting for your approval</h2>
      {changes.length > 0
        ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Field</th><th>Now public</th><th>Requested</th></tr></thead><tbody>{changes.map(([key, before, after]) => <tr key={key}><td>{key.replaceAll('_', ' ')}</td><td className="whitespace-pre-line break-words">{show(before)}</td><td className="whitespace-pre-line break-words font-medium">{show(after)}</td></tr>)}</tbody></table></div>
        : <p className="text-sm">{profile.status === 'pending' ? 'This is a new profile. Check the details below.' : 'No text was changed.'}</p>}
      {newPhotos > 0 && <p className="text-sm">{newPhotos} new photo(s), shown at the bottom of this page.</p>}
      <Fields fields={[{ key: 'note', label: 'Note to the owner (needed if you do not approve)', type: 'textarea' }]} value={{ note }} onChange={(v) => setNote(v.note)} />
      <Notice error={error} />
      <div className="flex gap-3"><button type="button" className="btn" disabled={busy} onClick={() => decide(true)}>Approve and publish</button><button type="button" className="btn-quiet" disabled={busy || !note?.trim()} onClick={() => decide(false)}>Do not approve</button></div>
    </section>
  )
}

function EditProfile({ id, onClose }) {
  const { data, error, reload } = useLoad(async () => ({ profile: id === 'new' ? { status: 'draft' } : await api(`/admin/profiles/${id}`), users: await api('/admin/users') }), [id])
  const remove = useAction()
  if (!data) return <Notice error={error} />
  const { profile, users } = data
  const owners = Object.fromEntries(users.filter((u) => ['producer', 'business'].includes(u.role)).map((u) => [u.id, { label: `${u.name} (${u.email})` }]))
  const inReview = !!profile.review_token
  return (
    <div ref={bring} className="scroll-mt-24 space-y-6 outline-none">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="link" onClick={() => mayLeave() && onClose()}>All profiles</button>
        {profile.id && <Link className="link" to={`/profiles/${profile.id}`}>View page</Link>}
        {profile.id && <button type="button" className="link ml-auto !text-bad" onClick={() => window.confirm(`Delete ${profile.name} for good?`) && remove.run(async () => { await api(`/admin/profiles/${profile.id}`, { method: 'DELETE' }); onClose() })}>Delete</button>}
      </div>
      <Notice error={remove.error} />
      {inReview && <Review profile={profile} onDone={() => onClose()} />}
      {profile.id && <VerifyProfile profile={profile} onDone={reload} />}
      <ProfileForm profile={{ ...profile, submission: null }} saveLabel="Save" onPhotos={reload}
        extra={[
          ...(inReview ? [] : [{ key: 'status', label: 'Status', type: 'select', options: STATUS, required: true }]),
          { key: 'owner_id', label: 'Owner account', type: 'select', options: owners, numeric: true, hint: 'The producer or business that may edit this profile' },
          { key: 'source', label: 'Source of this information' },
          { key: 'source_url', label: 'Source web address', type: 'url' },
          { key: 'checked_on', label: 'Last checked on', type: 'date' },
        ]}
        onSave={async (form) => {
          const saved = await api(id === 'new' ? '/admin/profiles' : `/admin/profiles/${id}`, { method: id === 'new' ? 'POST' : 'PUT', body: form })
          if (id === 'new') onClose(saved.id)
          else reload()
        }} />
    </div>
  )
}

function Profiles({ first = null }) {
  const { data, error, reload } = useLoad(() => api('/admin/profiles'))
  const [editing, setEditing] = useState(first)
  const [q, setQ] = useState('')
  if (editing) return <EditProfile id={editing} onClose={(next = null) => { setEditing(next); reload() }} />
  if (!data) return <Notice error={error} />
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3"><input type="search" className="input !w-64" aria-label="Find a profile" placeholder="Find a profile" value={q} onChange={(e) => setQ(e.target.value)} /><button type="button" className="btn ml-auto" onClick={() => setEditing('new')}>Add a profile</button></div>
      {data.length === 0 && <p>No profiles yet. Add one, or use the Import tab.</p>}
      {data.length > 0 && (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th>Name</th><th>Type</th><th>District</th><th>Status</th><th>Owner</th></tr></thead>
          <tbody>{data.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).map((p) => (
            <tr key={p.id}><td><button type="button" className="link text-left" onClick={() => setEditing(p.id)}>{p.name}</button></td><td><span className="flex items-center gap-2"><Icon name={p.type} size={18} className="text-leaf" />{TYPES[p.type].label}</span></td><td>{p.district}, {p.state}{p.approximate && <span className="muted block">Pin is approximate</span>}</td>
              <td>{p.status}{p.needs_review && <span className="tag ml-2 !bg-note">Needs review</span>}</td><td>{p.owner ?? 'Our team'}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  )
}

function Import() {
  const { t } = useI18n()
  const { data: districts } = useLoad(districtFile)
  const { run, busy, error, done } = useAction()
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const send = (save) => {
    const body = new FormData()
    body.append('file', file)
    run(async () => { setResult(await api(`/admin/import?save=${save}`, { method: 'POST', body })); if (save) setFile(null) }, save ? 'Imported as drafts. Open each one in Profiles to check and publish it.' : '')
  }
  return (
    <div className="card space-y-4">
      <p className="text-sm">Fill in the <a className="link in-text" href="/api/admin/import/template">template</a>, then upload it. Nothing goes live until you publish it.</p>
      <details className="fold text-sm"><summary>How to fill in the file</summary>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>Needed in every row: type, name, state and district. Leave any other column empty if you do not know it.</li>
          <li>type is one of: {Object.values(TYPES).map((x) => x.label).join(', ')}.</li>
          <li>Write state and district as on the map, for example West Bengal and Darjeeling.</li>
          <li>checked_on is a date with the day first, such as 25-12-2026.</li>
          <li>lat and lng are the position, such as 27.04 and 88.26. Without them the pin goes to the centre of the district and is marked as approximate.</li>
          <li>products: put a semicolon between them, such as Ginger; Cardamom.</li>
          <li>In Excel, save the file as “CSV UTF-8”.</li>
        </ul></details>
      <label className="block text-sm font-medium">CSV file<input key={file ? 'chosen' : 'empty'} type="file" accept=".csv,text/csv" className="mt-1 block font-normal" onChange={(e) => { setResult(null); setFile(e.target.files[0] ?? null) }} /></label>
      {file && <p className="text-sm">Chosen: {file.name}</p>}
      <div className="flex gap-3"><button type="button" className="btn-quiet" disabled={!file || busy} onClick={() => send(false)}>Check the file</button><button type="button" className="btn" disabled={!file || busy || !result?.ready} onClick={() => send(true)}>Import {result?.ready ?? 0} good rows as drafts</button></div>
      <Notice error={error} done={done} />
      {result && <div className="overflow-x-auto"><table className="table"><thead><tr><th>Row</th><th>Name</th><th>Result</th></tr></thead><tbody>{result.rows.map((r) => <tr key={r.row}><td>{r.row}</td><td>{r.name}</td><td>{r.errors.length ? <span className="flex gap-2 text-bad"><Icon name="alert" size={18} />{t(explain(r.errors))}</span>
        : r.at && !inDistrict(districts, r.district_id, Number(r.at[0]), Number(r.at[1])) ? <span className="flex gap-2"><Icon name="alert" size={18} className="text-clay" />Good, but its position is outside the district you gave. Check it before you publish.</span>
        : <span className="flex gap-2"><Icon name="check" size={18} className="text-leaf" />Good{r.approximate && ', approximate pin'}</span>}</td></tr>)}</tbody></table></div>}
    </div>
  )
}

// --- Drivers, prices and soil tests share one list-and-form screen ---

/** start: a new record filled in beforehand. unpack: turns a saved record into what the form needs. */
function Records({ path, name, fields, columns, blank, start = null, unpack = (row) => ({ ...row, district_id: row.district?.id ?? null }), onSaved = () => {} }) {
  const { data, error, reload } = useLoad(() => api(`/admin/${path}`), [path])
  const [form, setForm, open] = useForm(start)
  const { run, busy, error: failed, done } = useAction()
  if (!data) return <Notice error={error} />
  const save = (e) => {
    e.preventDefault()
    run(async () => { await api(`/admin/${path}${form.id ? `/${form.id}` : ''}`, { method: form.id ? 'PUT' : 'POST', body: form }); open(null); reload(); onSaved() }, 'Saved')
  }
  const edit = (row) => mayLeave() && open(unpack(row))
  return (
    <div className="space-y-4">
      {form ? (
        <form key={form.id ?? 'new'} ref={bring} className="card scroll-mt-24 space-y-4" onSubmit={save}><h2 className="outline-none">{form.id ? 'Edit' : 'Add'} {name}</h2><Fields fields={fields} value={form} onChange={setForm} /><Notice error={failed} />
          <div className="flex gap-3"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn-quiet" onClick={() => { open(null); onSaved() }}>Cancel</button></div></form>
      ) : <><button type="button" className="btn" onClick={() => open(blank())}>Add {name}</button><Notice error={failed} done={done} /></>}
      {data.length > 0 && <div className="card overflow-x-auto"><table className="table"><thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{data.map((row) => <tr key={row.id}>{columns.map(([label, get]) => <td key={label}>{show(get(row))}</td>)}<td className="whitespace-nowrap"><button type="button" className="link mr-3" onClick={() => edit(row)}>Edit</button><button type="button" className="link !text-bad" onClick={() => window.confirm('Delete this for good?') && run(async () => { await api(`/admin/${path}/${row.id}`, { method: 'DELETE' }); if (form?.id === row.id) open(null); reload() })}>Delete</button></td></tr>)}</tbody></table></div>}
    </div>
  )
}

const Drivers = () => <Records key="drivers" path="drivers" name="a driver" blank={() => ({ refrigerated: false, consent: false })}
  columns={[['Name', (d) => d.name], ['Vehicle', (d) => d.vehicle_type], ['Phone', (d) => d.phone], ['Public', (d) => (d.consent ? 'Yes' : 'No, consent missing')]]}
  fields={[
    { key: 'name', label: 'Name', required: true }, { key: 'vehicle_type', label: 'Vehicle', required: true }, { key: 'capacity_kg', label: 'Load capacity (kg)', type: 'number' }, { key: 'areas', label: 'Areas served' },
    { key: 'refrigerated', label: 'Refrigerated', type: 'checkbox' }, { key: 'about', label: 'About', type: 'textarea' },
    { key: 'consent', label: 'The driver agreed in writing to a public profile', type: 'checkbox', hint: 'Without this the driver stays hidden from the website.' },
    { key: 'phone', label: 'Phone (private)', type: 'tel' }, { key: 'licence_no', label: 'Licence number (private)' }, { key: 'registration_no', label: 'Vehicle registration (private)' },
  ]} />

const Prices = () => <Records key="prices" path="prices" name="a price" blank={() => ({ unit: 'kg', on_date: today() })}
  columns={[['Date', (p) => p.on_date], ['Product', (p) => p.product], ['Level', (p) => LEVELS[p.level].label], ['Price', (p) => `₹${p.price} / ${p.unit}`], ['Place', (p) => [p.place, p.district?.name].filter(Boolean).join(', ')], ['Source', (p) => p.source]]}
  fields={[
    { key: 'product', label: 'Product', required: true, hint: 'Use the same name as on the profiles, so prices line up' }, { key: 'level', label: 'Level', type: 'select', options: LEVELS, required: true },
    { key: 'price', label: 'Price (₹ per unit)', type: 'number', required: true }, { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true }, { key: 'on_date', label: 'Date', type: 'date', required: true },
    { key: 'district_id', label: 'State and district', type: 'district' }, { key: 'place', label: 'Market or shop' }, { key: 'source', label: 'Source' },
  ]} />

function Soil() {
  const { data } = useLoad(() => api('/admin/profiles'))
  return <Records key="soil" path="soil" name="a soil test" blank={() => ({ tested_on: today() })}
    columns={[['Date', (s) => s.tested_on], ['Place', (s) => [s.village, s.district.name].filter(Boolean).join(', ')], ['pH', (s) => s.ph], ['Organic carbon', (s) => s.organic_carbon], ['N', (s) => s.nitrogen], ['P', (s) => s.phosphorus], ['K', (s) => s.potassium]]}
    fields={[
      { key: 'district_id', label: 'State and district', type: 'district', required: true }, { key: 'village', label: 'Village or town' }, { key: 'profile_id', label: 'Profile', type: 'select', options: asOptions(data), numeric: true, hint: 'Leave empty to show it for the whole district' },
      { key: 'tested_on', label: 'Tested on', type: 'date', required: true }, { key: 'ph', label: 'pH', type: 'number' }, { key: 'organic_carbon', label: 'Organic carbon (%)', type: 'number' },
      { key: 'nitrogen', label: 'Nitrogen (kg/ha)', type: 'number' }, { key: 'phosphorus', label: 'Phosphorus (kg/ha)', type: 'number' }, { key: 'potassium', label: 'Potassium (kg/ha)', type: 'number' }, { key: 'source', label: 'Source' },
    ]} />
}

// --- Supply chain routes ---

function RouteForm({ route, profiles, drivers, onDone }) {
  const [form, setForm] = useForm(route)
  const [active, setActive] = useState(0)
  const { run, busy, error } = useAction()
  const setStop = (i, stop) => setForm({ ...form, stops: form.stops.with(i, stop) })
  const change = (i) => (value, key) => {
    const linked = key === 'profile_id' && profiles.find((p) => p.id === value.profile_id)
    setStop(i, linked ? { ...value, name: linked.name, lat: linked.lat, lng: linked.lng } : value)
  }
  const placed = form.stops.filter((s) => s.kind && s.lat != null && s.lng != null)
  return (
    <form ref={bring} className="scroll-mt-24 space-y-4 outline-none" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/admin/routes${form.id ? `/${form.id}` : ''}`, { method: form.id ? 'PUT' : 'POST', body: form }); onDone() }) }}>
      <div className="card"><Fields value={form} onChange={setForm} fields={[{ key: 'profile_id', label: 'Whose supply chain', type: 'select', options: asOptions(profiles), numeric: true, required: true }, { key: 'name', label: 'Route name', required: true }, { key: 'product', label: 'Product' }, { key: 'notes', label: 'Notes', type: 'textarea' }]} /></div>
      <SmallMap label="Route stops" {...routeMap(placed.map((s) => ({ ...s, path: null })))} onPick={(lat, lng) => setStop(active, { ...form.stops[active], lat, lng })} />
      <p className="muted">Clicking the map places the stop you selected below. Leave distance and time empty to use the road service, if it is connected.</p>
      {form.stops.map((s, i) => (
        <fieldset key={i} className={`card space-y-3 ${active === i ? 'ring-2 ring-forest' : ''}`}>
          <legend className="sr-only">Stop {i + 1}</legend>
          <div className="flex items-center gap-4"><label className="flex items-center gap-2 font-semibold"><input type="radio" name="active" checked={active === i} onChange={() => setActive(i)} />Stop {i + 1}</label>
            {form.stops.length > 2 && <button type="button" className="link ml-auto text-sm" onClick={() => { setActive(0); setForm({ ...form, stops: form.stops.filter((_, n) => n !== i) }) }}>Remove</button>}</div>
          <Fields within="stops" value={s} onChange={change(i)} fields={[
            { key: 'kind', label: 'What happens here', type: 'select', options: STOPS, required: true }, { key: 'profile_id', label: 'Profile on the map (optional)', type: 'select', options: asOptions(profiles), numeric: true },
            { key: 'name', label: 'Place name', required: true, wide: true }, { key: 'lat', label: 'Latitude', type: 'number', required: true }, { key: 'lng', label: 'Longitude', type: 'number', required: true },
            ...(i ? [{ key: 'mode', label: 'Transport to this stop', type: 'select', options: MODES }, { key: 'driver_id', label: 'Driver', type: 'select', options: asOptions(drivers), numeric: true }, { key: 'distance_km', label: 'Distance (km)', type: 'number' }, { key: 'duration_min', label: 'Time (minutes)', type: 'number' }, { key: 'cost', label: 'Transport cost (₹)', type: 'number' }] : []),
          ]} />
        </fieldset>
      ))}
      <Notice error={error} />
      <div className="flex gap-3"><button type="button" className="btn-quiet" disabled={form.stops.length >= 12} onClick={() => { setActive(form.stops.length); setForm({ ...form, stops: [...form.stops, {}] }) }}>+ Add a stop</button><button className="btn" disabled={busy}>Save route</button><button type="button" className="btn-quiet" onClick={() => onDone()}>Cancel</button></div>
    </form>
  )
}

/** first: a route filled in from a shared vehicle plan. */
function RoutesTab({ first = null }) {
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/routes'), api('/admin/profiles'), api('/admin/drivers')]))
  const [editing, setEditing] = useState(first)
  const remove = useAction()
  if (!data) return <Notice error={error} />
  const [routes, profiles, drivers] = data
  if (editing) return <RouteForm route={editing} profiles={profiles} drivers={drivers} onDone={() => { setEditing(null); reload() }} />
  const edit = (r) => setEditing({ ...r, stops: r.stops.map((s) => ({ ...s, distance_km: s.entered_km, duration_min: s.entered_min })) })
  return (
    <div className="space-y-4">
      <button type="button" className="btn" disabled={!profiles.length} onClick={() => setEditing({ stops: [{ kind: 'harvest' }, {}] })}>Add a route</button>
      {!profiles.length && <p>Add a profile first.</p>}
      <Notice error={remove.error} />
      {routes.map((r) => (
        <div key={r.id} className="card flex flex-wrap items-center gap-4 text-sm"><b>{r.name}</b><span className="muted mr-auto">{profiles.find((p) => p.id === r.profile_id)?.name} · {r.stops.map((s) => s.name).join(' → ')}</span>
          <button type="button" className="link" onClick={() => edit(r)}>Edit</button><button type="button" className="link !text-bad" onClick={() => window.confirm('Delete this route?') && remove.run(async () => { await api(`/admin/routes/${r.id}`, { method: 'DELETE' }); reload() })}>Delete</button></div>
      ))}
    </div>
  )
}

// --- Deals ---

function Deal({ deal, drivers, onChange }) {
  const { money, date, quantity } = useI18n()
  const [form, setForm, , setSaved] = useForm({ status: deal.status, final_quantity: deal.final_quantity, final_price: deal.final_price, admin_notes: deal.admin_notes })
  const [driver, setDriver] = useState({ driver_id: null })
  const [link, setLink] = useState('')
  const [track, setTrack] = useState(false)
  const [opened, setOpened] = useState(false)
  const { run, busy, error, done } = useAction()
  const contact = (label, phone, email) => <p>{label}: {[phone, email].filter(Boolean).join(', ') || 'no contact saved'}</p>
  return (
    <details className="card" onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary className="lit cursor-pointer rounded-lg text-sm"><b>{deal.product}, {quantity(deal.quantity, deal.unit)}</b> · {deal.buyer_name} → {deal.profile_name} <span className="tag ml-2">{DEAL_STATUS[deal.status].label}</span> <span className="muted">{date(deal.created_at)}</span></summary>
      <div className="mt-4 space-y-4 text-sm">
        <div>{contact(`Buyer (${ROLES[deal.buyer_type].label})`, deal.buyer_phone, deal.buyer_email)}{contact('Producer', deal.producer_phone, deal.producer_email)}
          <p>Offer: {deal.offer_price != null ? `${money(deal.offer_price)} / ${deal.unit}` : 'none'} · Deliver to: {deal.delivery_place ?? 'not given'}</p>{deal.message && <p>“{deal.message}”</p>}</div>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/admin/deals/${deal.id}`, { method: 'PUT', body: form }); setSaved(form); onChange() }, 'Saved') }}>
          <Fields value={form} onChange={setForm} fields={[{ key: 'status', label: 'Status', type: 'select', options: DEAL_STATUS, required: true, wide: true }, { key: 'final_quantity', label: `Final quantity (${deal.unit})`, type: 'number' }, { key: 'final_price', label: `Final price (₹ per ${deal.unit})`, type: 'number' }, { key: 'admin_notes', label: 'Team notes (private)', type: 'textarea' }]} />
          <Notice error={error} done={done} /><button className="btn" disabled={busy}>Save</button>
        </form>
        {opened && <DealTalk deal={deal} />}
        {deal.status === 'agreed' && (
          <div className="space-y-3 border-t border-ink/10 pt-4"><b>Live tracking</b>
            <Fields value={driver} onChange={setDriver} fields={[{ key: 'driver_id', label: 'Driver', type: 'select', options: asOptions(drivers), numeric: true }]} />
            <button type="button" className="btn-quiet" disabled={busy} onClick={() => run(async () => { setLink((await api(`/admin/deals/${deal.id}/trip`, { method: 'POST', body: driver })).link); onChange() })}>{deal.tracking ? 'Make a new driver link (ends the old one)' : 'Make the driver link'}</button>
            {link && <p>Send this link to the driver only. It is shown once and works for 72 hours: <code className="block break-all rounded-xl bg-muted p-3">{link}</code></p>}</div>
        )}
        {deal.tracking && <><button type="button" className="link" onClick={() => setTrack(!track)}>{track ? 'Hide trip' : 'Show trip'}</button>{track && <Track dealId={deal.id} />}</>}
      </div>
    </details>
  )
}

function Deals() {
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/deals'), api('/admin/drivers'), api('/admin/profiles')]))
  const [form, setForm, open] = useForm(null)
  const { run, busy, error: failed } = useAction()
  if (!data) return <Notice error={error} />
  const [deals, drivers, profiles] = data
  return (
    <div className="space-y-4">
      {form ? (
        <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/admin/deals', { method: 'POST', body: form }); open(null); reload() }) }}>
          <h2>Enquiry received by phone or in person</h2>
          <Fields value={form} onChange={setForm} fields={[
            { key: 'profile_id', label: 'Producer', type: 'select', options: asOptions(profiles), numeric: true, required: true }, { key: 'product', label: 'Product', required: true }, { key: 'quantity', label: 'Quantity', type: 'number', required: true }, { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
            { key: 'offer_price', label: 'Offer (₹ per unit)', type: 'number' }, { key: 'delivery_place', label: 'Delivery place' }, { key: 'buyer_name', label: 'Buyer name', required: true }, { key: 'buyer_type', label: 'Buyer type', type: 'select', options: { business: ROLES.business, consumer: ROLES.consumer, producer: ROLES.producer }, required: true },
            { key: 'buyer_phone', label: 'Buyer phone', type: 'tel' }, { key: 'buyer_email', label: 'Buyer email', type: 'email' }, { key: 'message', label: 'Message', type: 'textarea' },
          ]} /><Notice error={failed} />
          <div className="flex gap-3"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn-quiet" onClick={() => open(null)}>Cancel</button></div>
        </form>
      ) : <button type="button" className="btn" disabled={!profiles.length} onClick={() => open({ unit: 'kg', buyer_type: 'business' })}>Enter an enquiry</button>}
      {deals.length === 0 && <p>No enquiries yet.</p>}
      {deals.map((d) => <Deal key={d.id} deal={d} drivers={drivers} onChange={reload} />)}
    </div>
  )
}

// --- People and connections ---

function People() {
  const { data, error, reload } = useLoad(() => api('/admin/users'))
  const { run, busy, error: failed, done } = useAction()
  if (!data) return <Notice error={error} />
  return (
    <div className="card space-y-3 overflow-x-auto">
      <Notice error={failed} done={done} />
      <table className="table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{data.map((u) => <tr key={u.id} className={u.active ? '' : 'opacity-60'}><td>{u.name}{u.organisation && <span className="muted block">{u.organisation}</span>}</td><td>{u.email}</td><td>{show(u.phone)}</td>
          <td>{u.role === 'admin' ? `${ROLES.admin.label}${!u.active ? ' (switched off)' : ''}` : (
            <select className="input !py-1" aria-label={`Role for ${u.name}`} value={u.role} disabled={busy} onChange={(e) => run(async () => { await api(`/admin/users/${u.id}`, { method: 'PUT', body: { role: e.target.value } }); reload() }, `Updated role for ${u.name}`)}>
              {Object.entries(ROLES).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          )}</td>
          <td className="whitespace-nowrap">{u.role !== 'admin' && <><button type="button" className="link mr-3" disabled={busy} onClick={() => window.confirm(`Send a password reset email to ${u.name}?`) && run(() => api(`/admin/users/${u.id}/password`, { method: 'POST' }), `Password reset email sent to ${u.email}`)}>Send reset email</button>
            <button type="button" className="link" disabled={busy} onClick={() => run(async () => { await api(`/admin/users/${u.id}`, { method: 'PUT', body: { active: !u.active } }); reload() })}>{u.active ? 'Switch off' : 'Switch on'}</button></>}</td></tr>)}</tbody></table>
    </div>
  )
}

const DESIGNS = { green: 'Green', paper: 'Paper' }

/** Both designs are complete and stay on the site. This only says which one visitors get. */
function Design({ now }) {
  const { run, busy, error } = useAction()
  const [pressed, setPressed] = useState('')
  // The design is fixed when a page loads, so load this one again. look=off also ends a preview in this tab.
  const use = (key) => { setPressed(key); if (mayLeave()) run(async () => { await api('/admin/connections/look', { method: 'PUT', body: { look: key } }); saveLook(key); window.location.assign('/admin?look=off#Settings') }) }
  return (
    <section className="card space-y-4"><h2>Design</h2>
      <p className="muted max-w-2xl">Two designs are saved here, and you can change between them at any time. Records, prices, accounts and words stay as they are.</p>
      {!now && <Notice error="An older copy of the site is still running, so the design cannot be changed yet. Start the site again with the file Start AskKisan, which closes the older copy, then refresh this page." />}
      <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
        {Object.entries(DESIGNS).map(([key, name]) => (
          <li key={key}>
            <img src={`/art/looks/${key}.webp`} width="720" height="480" alt="" loading="lazy" className="h-auto w-full rounded-xl border border-border" />
            <h3 className="mt-3 text-lg">{name}</h3>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              {now === key ? <b className="flex min-h-[2.875rem] items-center gap-2"><Icon name="check" size={18} />In use. Every visitor sees this design.</b>
                : <button type="button" className="btn" disabled={busy || !now} onClick={() => use(key)}>Use this design<span className="sr-only">: {name}</span></button>}
              <a className="btn-quiet" href={`/?look=${key}`} target="_blank" rel="noreferrer">Preview<span className="sr-only"> {name} in a new tab</span></a>
            </p>
            {pressed === key && <Notice error={error} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Connections() {
  const { data, error, reload } = useLoad(() => api('/admin/connections'))
  const [message, setMessage] = useState('')
  const [area, setArea] = useState({})
  const mandi = useAction()
  const district = useAction()
  if (!data) return <Notice error={error} />
  const rows = [['Road routing', data.routing, 'ORS_API_KEY'], ['Email alerts', data.email, 'SMTP_HOST and the other SMTP lines'], ['Mandi prices', data.mandi_key, 'DATA_GOV_API_KEY']]
  const mark = (id, mapping) => district.run(async () => { await api(`/admin/districts/${id}`, { method: 'PUT', body: { mapping } }); setArea({}); reload() }, mapping ? 'Marked' : 'Mark removed')
  return (
    <div className="space-y-6">
      <Design now={data.look} />
      <section className="card space-y-2 text-sm"><h2>Outside services</h2>
        {rows.map(([name, on, key]) => <p key={name} className="flex gap-2"><Icon name={on ? 'check' : 'minus'} size={18} className={on ? 'text-leaf' : 'text-clay'} /><span><b>{name}</b>: {on ? 'key added' : `not connected. Add ${key} to backend/.env and restart`}</span></p>)}
        <p className="flex gap-2"><Icon name="minus" size={18} className="text-clay" /><span><b>SMS alerts</b>: not built in yet. Needs your DLT registration and a chosen SMS provider</span></p>
        <p className="muted">Alerts so far: {Object.entries(data.alerts).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}</p></section>
      <section className="card space-y-3 text-sm"><h2>Automatic mandi prices</h2>
        <p>{data.mandi_on ? 'On. Prices are checked every 6 hours.' : 'Off.'} {data.mandi_last_result && `Last result: ${data.mandi_last_result}.`}</p>
        <Notice error={mandi.error} />{message && <p>{message}</p>}
        <button type="button" className="btn" disabled={mandi.busy || !data.mandi_key} onClick={() => mandi.run(async () => { setMessage((await api('/admin/connections/mandi', { method: 'PUT', body: { on: !data.mandi_on } })).message); reload() })}>{data.mandi_on ? 'Switch off' : 'Switch on and fetch now'}</button></section>
      <section className="card space-y-3"><h2>Districts being mapped now</h2><p className="muted">These glow on the map before they have a profile, and mandi prices are fetched for them.</p>
        {data.mapping.length ? <ul className="divide-y divide-border">{data.mapping.map((d) => <li key={d.id} className="flex items-center gap-4 py-2 text-sm"><span className="flex-1"><b>{d.name}</b>, {d.state}</span><button type="button" className="link" disabled={district.busy} onClick={() => mark(d.id, false)}>Remove<span className="sr-only"> {d.name}</span></button></li>)}</ul> : <p className="text-sm">None marked.</p>}
        <Fields value={area} onChange={setArea} fields={[{ key: 'id', label: 'Add a district', type: 'district', wide: true }]} /><Notice error={district.error} done={district.done} />
        <button type="button" className="btn-quiet" disabled={!area.id || district.busy} onClick={() => mark(area.id, true)}>Mark as being mapped</button></section>
    </div>
  )
}

const TABS = { 'Work queue': Queue, Analysis: AnalysisAdmin, Profiles, Clusters, Marketplace: Market, Deals, Transport: TransportAdmin, Import, 'Supply chains': RoutesTab, Drivers, Prices, Production: () => <Production Records={Records} />, Opportunities: ({ first }) => <Opportunities Records={Records} first={first} />, Crops, 'Soil tests': Soil, Assistant: AssistantAdmin, Reports, People, 'Roles & access': RolesAccess, Activity, Settings: Connections }

export default function AdminPage() {
  const [{ tab, first, turn }, setTab] = useState(() => { const asked = decodeURIComponent(window.location.hash.slice(1)); return { tab: Object.hasOwn(TABS, asked) ? asked : 'Work queue', turn: 0 } }) // /admin#Analysis opens that part
  const Tab = TABS[tab]
  // Pressing the open section again loads it afresh.
  const go = (name, id) => mayLeave() && setTab({ tab: name, first: id, turn: turn + 1 })
  return (
    <div className="page" lang="en">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto">Admin</h1>
        <SignOutButton />
      </div>
      <nav aria-label="Admin sections" className="flex flex-wrap gap-x-1 gap-y-2">
        {Object.keys(TABS).map((name) => <button key={name} type="button" aria-current={tab === name ? 'page' : undefined} className={`tab ${tab === name ? 'on' : ''}`} onClick={() => go(name)}>{name}</button>)}
      </nav>
      <Tab key={turn} first={first} open={go} />
    </div>
  )
}
