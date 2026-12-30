// Shared vehicles: what fits, who said yes, and which loads could travel together. English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { HaulForm, Journey, knownPlaces } from '../components/Transport'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import SmallMap from '../map/SmallMap'
import { asOptions } from '../options'
import { mayLeave, Notice, useAction, useLoad } from '../ui'

const said = (yes) => (yes ? 'said yes' : 'no answer yet')

function Side({ title, h, yes }) {
  const { name, phone, email } = h.contact
  return (
    <div className="min-w-0 flex-1 basis-64">
      <h3 className="mb-1 flex items-center gap-2"><Icon name={h.kind} size={18} className="text-forest" />{title}</h3>
      <Journey h={h} />
      <p className="mt-1 text-sm"><b>{name}</b>, {said(yes)}<span className="block">{[phone, email].filter(Boolean).join(', ') || 'No contact saved'}</span></p>
    </div>
  )
}

/** One load and one vehicle, with both contacts. Also used in the work queue. */
export function Arrange({ m, onDone }) {
  const { number } = useI18n()
  const { run, busy, error } = useAction()
  const post = (word) => run(async () => { await api(`/admin/matches/${m.id}/${word}`, { method: 'POST' }); onDone() })
  const both = m.space_yes && m.load_yes, arranged = m.status === 'arranged'
  return (
    <>
      <div className="flex flex-wrap gap-x-12 gap-y-5"><Side title="The load" h={m.load} yes={m.load_yes} /><Side title="The vehicle" h={m.space} yes={m.space_yes} /></div>
      <p className="muted mt-3">{m.detour_km < 1 ? 'On the way.' : `About ${number(m.detour_km, 0)} km out of the vehicle's way, in a straight line.`}</p>
      <Notice error={error} />
      <div className="mt-3 flex flex-wrap gap-3">
        {!arranged && <button type="button" className={both ? 'btn' : 'btn-quiet'} disabled={busy} onClick={() => (both || window.confirm('One side has not answered on the site. Have you spoken to both?')) && post('arrange')}>Mark as arranged</button>}
        <button type="button" className="btn-quiet" disabled={busy} onClick={() => window.confirm(arranged ? 'Call this trip off? Both sides are told, and the load is open again.' : 'Take this match away?') && post('undo')}>{arranged ? 'Call it off' : 'Not going ahead'}</button>
      </div>
    </>
  )
}

/** Loads for one vehicle, in the order it picks them up. */
function Plan({ plan, open }) {
  const { number, quantity, date } = useI18n()
  const [map, setMap] = useState(false)
  const stops = [...plan.loads.map((h) => ({ at: [h.from_lat, h.from_lng], icon: 'load', title: h.from_name })), { at: plan.finish, icon: 'mandi', title: plan.to }]
  const save = () => mayLeave() && open('Supply chains', {
    profile_id: plan.loads.find((h) => h.profile_id)?.profile_id ?? null, name: `Shared trip to ${plan.to}`, product: [...new Set(plan.loads.map((h) => h.goods).filter(Boolean))].join(', ').slice(0, 100) || null, notes: null,
    stops: [
      ...plan.loads.map((h, i) => ({ kind: 'harvest', profile_id: null, name: h.from_name, lat: h.from_lat, lng: h.from_lng, ...(i && { mode: plan.refrigerated ? 'refrigerated' : 'truck', driver_id: plan.driver?.id ?? null }) })),
      { kind: 'mandi', profile_id: null, name: plan.to, lat: plan.finish[0], lng: plan.finish[1], mode: plan.refrigerated ? 'refrigerated' : 'truck', driver_id: plan.driver?.id ?? null },
    ],
  })
  return (
    <li className="!block space-y-3">
      <p><b className="text-lg">{number(plan.loads.length)} loads to {plan.to}, {quantity(plan.kg, 'kg')}</b><span className="block">{number(plan.km, 0)} km in one vehicle, {number(plan.separate_km, 0)} km in separate ones. Straight lines, so real roads are longer.</span></p>
      <ol className="list-decimal space-y-1 pl-5">{plan.loads.map((h) => <li key={h.id} className="!list-item !py-0"><b>{h.from_name}</b>: {quantity(h.kg, 'kg')}{h.goods && ` ${h.goods}`}, {h.by ?? 'our driver'}, {date(h.leave_on)}</li>)}</ol>
      <p>{plan.driver ? <>Smallest vehicle that takes it all: <b>{plan.driver.name}</b>, {plan.driver.vehicle_type}, {quantity(plan.driver.capacity_kg, 'kg')}{plan.driver.refrigerated && ', refrigerated'}</> : `No driver in your list has a ${plan.refrigerated ? 'refrigerated ' : ''}vehicle large enough.`}</p>
      {map && <SmallMap label={`Pick-ups on the way to ${plan.to}`} markers={stops} lines={[{ path: stops.map((s) => s.at), dashed: true }]} />}
      <p className="flex flex-wrap gap-3"><button type="button" className="btn-quiet" onClick={save}>Save as a route</button><button type="button" className="btn-quiet" aria-expanded={map} onClick={() => setMap(!map)}>{map ? 'Hide the map' : 'Show on the map'}</button></p>
    </li>
  )
}

const POSTS = { driver: ['Space in a driver’s vehicle', 'space'], space: ['Space for a producer', 'space'], load: ['A load for a producer', 'load'] }

export function TransportAdmin({ open }) {
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/transport'), api('/admin/profiles'), api('/admin/drivers')]))
  const [posting, setPosting] = useState(null)
  const close = useAction()
  if (!data) return <Notice error={error} />
  const [{ hauls, matches, arranged, plans }, profiles, drivers] = data
  if (posting) {
    const [title, kind] = POSTS[posting]
    const who = posting === 'driver' ? { key: 'driver_id', label: 'Driver', type: 'select', options: asOptions(drivers), numeric: true, required: true } : { key: 'profile_id', label: 'Producer or business', type: 'select', options: asOptions(profiles), numeric: true, required: true }
    return (
      <div className="space-y-5">
        <button type="button" className="link" onClick={() => mayLeave() && setPosting(null)}>Back to transport</button>
        <HaulForm key={title} kind={kind} who={[who]} places={knownPlaces(profiles)} profiles={profiles} onSave={async (body) => { await api('/admin/hauls', { method: 'POST', body }); setPosting(null); reload() }} />
      </div>
    )
  }
  const ready = matches.filter((m) => m.space_yes && m.load_yes), others = matches.filter((m) => !ready.includes(m))
  const list = (title, about, items) => items.length > 0 && (
    <section key={title}><h2>{title} <span className="tag ml-1 align-middle">{items.length}</span></h2><p className="muted mt-1">{about}</p><ul className="mt-2 divide-y divide-border">{items.map((m) => <li key={m.id} className="py-6"><Arrange m={m} onDone={reload} /></li>)}</ul></section>
  )
  return (
    <div className="space-y-12">
      <div className="flex flex-wrap gap-3">{Object.entries(POSTS).map(([key, [title]]) => <button key={key} type="button" className="btn-quiet" disabled={!(key === 'driver' ? drivers : profiles).length} onClick={() => setPosting(key)}><Icon name={POSTS[key][1]} size={18} />{title}</button>)}</div>
      {!hauls.length && <section className="empty"><div><h2>Nobody has shared a journey yet</h2><p className="mt-2 max-w-md">Producers and businesses post free space and loads from their dashboard. You can post for a driver, or for someone who calls. The site then finds what fits, on the way there and on the way back.</p></div></section>}
      {list('Both sides said yes', 'Call both, agree the price and the place, then mark it as arranged.', ready)}
      {plans.length > 0 && <section><h2>Loads that could share one vehicle</h2><p className="muted mt-1">They go to the same place within two days. The stops are in the shortest order.</p><ul className="rows">{plans.map((p) => <Plan key={p.loads.map((h) => h.id).join()} plan={p} open={open} />)}</ul></section>}
      {list('Possible matches', 'The site found these. Both sides see them on their dashboard, without a phone number.', others)}
      {list('Arranged', 'The weight is taken off the free space of the vehicle.', arranged)}
      {hauls.length > 0 && (
        <section>
          <h2>All journeys</h2><Notice error={close.error} />
          <ul className="rows">{hauls.map((h) => (
            <li key={h.id} className="flex-wrap"><Icon name={h.kind} size={24} className="mt-1 text-forest" /><div className="min-w-0 flex-1 basis-60"><Journey h={h} /><p className="muted">{h.by}</p></div><span className="tag">{h.past ? 'Past' : { open: 'Open', arranged: 'Arranged', closed: 'Closed' }[h.status]}</span>
              {h.status === 'open' && !h.past && <button type="button" className="link" disabled={close.busy} onClick={() => window.confirm('Take this journey off the site?') && close.run(async () => { await api(`/admin/hauls/${h.id}/close`, { method: 'POST' }); reload() })}>Close it</button>}</li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}
