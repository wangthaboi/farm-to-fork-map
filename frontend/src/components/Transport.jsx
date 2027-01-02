import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import SmallMap from '../map/SmallMap'
import { TYPES } from '../options'
import { bring, Fields, mayLeave, Notice, useAction, useForm, useLoad } from '../ui'

const FLEXIBLE = { 0: { label: 'Only this day' }, 1: { label: '1 day earlier or later' }, 2: { label: '2 days earlier or later' }, 3: { label: '3 days earlier or later' }, 7: { label: 'A week earlier or later' } }
const ENDS = { from: ['Start', 'pin'], to: ['End', 'mandi'] }
const placeOf = (p) => ({ name: p.village || p.name, lat: p.lat, lng: p.lng })
const put = (end, { name, lat, lng }) => ({ [`${end}_name`]: name, [`${end}_lat`]: lat, [`${end}_lng`]: lng })

/** Mandis, stores and buyers on the map: the places a load usually goes to. */
export const knownPlaces = (profiles) => profiles.filter((p) => !TYPES[p.type].producer).map(({ id, name, village, district, lat, lng }) => ({ id, name, where: village || district, lat, lng })).sort((a, b) => a.name.localeCompare(b.name))

function End({ end, form, setForm, places, active, setActive }) {
  const { t } = useI18n()
  const [label] = ENDS[end]
  const placed = form[`${end}_lat`] != null
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 font-semibold">{t(label)}</legend>
      {places.length > 0 && (
        <label className="block text-sm font-medium">{t('A place on our map')}
          <select className="input mt-1 font-normal" value={places.find((p) => p.lat === form[`${end}_lat`] && p.lng === form[`${end}_lng`])?.id ?? ''} onChange={(e) => { const p = places.find((x) => x.id === Number(e.target.value)); if (p) setForm({ ...form, ...put(end, p) }) }}>
            <option value="">{t('Another place')}</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.where}</option>)}
          </select></label>
      )}
      <label className="block text-sm font-medium">{t('Name of the place')} <span aria-hidden="true">*</span><input className="input mt-1" required maxLength={160} value={form[`${end}_name`] ?? ''} onChange={(e) => setForm({ ...form, [`${end}_name`]: e.target.value })} /></label>
      <label className="choose w-fit"><input type="radio" name="end" checked={active === end} onChange={() => setActive(end)} />{t(placed ? 'Move it on the map' : 'Show it on the map')}{placed && <Icon name="check" size={18} className="text-leaf" />}</label>
    </fieldset>
  )
}

/** Free space or a load, from a producer, a business or the team. who: the fields that say whose it is. */
export function HaulForm({ kind, start, who = [], places, profiles = [], onSave }) {
  const { t } = useI18n()
  const [form, setForm, , setSaved] = useForm(() => ({ kind, flexible_days: 0, refrigerated: false, ...start }), 'haul')
  const [active, setActive] = useState(form.from_lat == null ? 'from' : 'to')
  const [back, setBack] = useKept('haul-back', false)
  const { run, busy, error } = useAction()
  const space = kind === 'space'
  const ends = Object.keys(ENDS).filter((end) => form[`${end}_lat`] != null)
  const at = (end) => [form[`${end}_lat`], form[`${end}_lng`]]
  const change = (value, key) => {
    // The journey starts where the new profile is, unless someone chose another place.
    const old = profiles.find((p) => p.id === form.profile_id), next = key === 'profile_id' && profiles.find((p) => p.id === value.profile_id)
    setForm(next && (form.from_lat == null || form.from_lat === old?.lat) ? { ...value, ...put('from', placeOf(next)) } : value)
  }
  const send = (e) => {
    e.preventDefault()
    run(async () => {
      if (ends.length < 2) throw new Error('Show the start and the end on the map first')
      await onSave({ ...form, returns_on: back ? form.returns_on : null })
      setSaved(form)
    })
  }
  return (
    <form ref={bring} className="card max-w-4xl scroll-mt-24 space-y-7 outline-none" onSubmit={send}>
      <h2 className="outline-none">{t(space ? 'A vehicle with free space' : 'A load that needs a vehicle')}</h2>
      <p className="muted !mt-1">{t('Others see the places, the day and the weight. Do not write a phone number: our team connects you.')}</p>
      {who.length > 0 && <Fields fields={who} value={form} onChange={change} />}
      <div className="space-y-4">
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">{Object.keys(ENDS).map((end) => <End key={end} {...{ end, form, setForm, places, active, setActive }} />)}</div>
        <div className="space-y-2">
          <p className="text-sm">{t(active === 'from' ? 'Press the map where the journey starts.' : 'Press the map where the journey ends.')}</p>
          <SmallMap label={t('Start and end of the journey')} closest={8} markers={ends.map((end) => ({ at: at(end), icon: ENDS[end][1], title: form[`${end}_name`] }))} lines={ends.length === 2 ? [{ path: ends.map(at), dashed: true }] : []}
            onPick={(lat, lng) => { setForm({ ...form, [`${active}_lat`]: lat, [`${active}_lng`]: lng }); if (active === 'from' && form.to_lat == null) setActive('to') }} />
        </div>
      </div>
      <Fields value={form} onChange={setForm} fields={[
        { key: 'leave_on', label: space ? 'Day it leaves' : 'Day it should leave', type: 'date', required: true },
        { key: 'flexible_days', label: 'Can the day move?', type: 'select', options: FLEXIBLE, numeric: true, required: true },
        { key: 'kg', label: space ? 'Free space in kg' : 'Weight in kg', type: 'number', required: true },
        ...(space ? [{ key: 'vehicle', label: 'Vehicle', hint: 'For example: pickup' }] : [{ key: 'goods', label: 'What it is', hint: 'For example: ginger in sacks', required: true }]),
        { key: 'refrigerated', label: space ? 'The vehicle is refrigerated' : 'It needs a refrigerated vehicle', type: 'checkbox' },
      ]} />
      {space && (
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={back} onChange={(e) => setBack(e.target.checked)} /><span>{t('It comes back empty')}<span className="muted block">{t('We also look for a load for the way back.')}</span></span></label>
          {back && <div className="max-w-xs"><Fields value={form} onChange={setForm} fields={[{ key: 'returns_on', label: 'Day it comes back', type: 'date', required: true, wide: true }]} /></div>}
        </div>
      )}
      <Fields value={form} onChange={setForm} fields={[{ key: 'note', label: 'Anything else', type: 'textarea' }]} />
      <Notice error={error} />
      <button className="btn" disabled={busy}>{t(space ? 'Share the space' : 'Look for a vehicle')}</button>
    </form>
  )
}

/** One journey in words: where, when, how much. */
export function Journey({ h, free = h.free_kg ?? h.kg }) {
  const { t, date, quantity, number } = useI18n()
  const space = h.kind === 'space'
  const amount = quantity(free, 'kg')
  return (
    <div className="min-w-0">
      <b className="block text-lg leading-snug">{t('{from} to {to}', { from: h.from_name, to: h.to_name })}</b>
      <span className="block">{date(h.leave_on)}{h.flexible_days > 0 && ` (${t(h.flexible_days === 1 ? '1 day either way' : '{n} days either way', { n: number(h.flexible_days) })})`}</span>
      <span className="block">{[space ? (free > 0 ? t('{amount} free', { amount }) : t('Full')) : amount, space ? h.vehicle : h.goods, h.refrigerated && t(space ? 'Refrigerated' : 'Needs refrigeration')].filter(Boolean).join(', ')}</span>
      {h.note && <span className="muted block">{h.note}</span>}
    </div>
  )
}

function Match({ m, mine, onChange }) {
  const { t, number } = useI18n()
  const { run, busy, error } = useAction()
  const answer = (yes) => run(async () => { await api(`/my/hauls/${mine.id}/matches/${m.id}`, { method: 'POST', body: { yes } }); onChange() })
  const state = m.status === 'arranged' ? 'Arranged. Our team has the details.' : m.my_answer && m.their_answer ? 'You both said yes. Our team will call you.' : m.my_answer ? 'You said yes. We are waiting for the other side.' : null
  return (
    <li className="flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="muted">{m.other.by ?? t('A driver our team works with')}</p>
        <Journey h={m.other} />
        <p className="muted">{m.detour_km < 1 ? t('Right on the way') : t('About {n} km out of the way', { n: number(m.detour_km, 0) })}{m.their_answer && !m.my_answer && <span className="tag ml-2">{t('They already said yes')}</span>}</p>
      </div>
      {state ? <p className="flex max-w-xs items-start gap-2 font-semibold"><Icon name="check" size={20} className="mt-0.5 text-leaf" />{t(state)}</p>
        : <p className="flex flex-wrap gap-3"><button type="button" className="btn" disabled={busy} onClick={() => answer(true)}>{t('Yes, connect us')}</button><button type="button" className="btn-quiet" disabled={busy} onClick={() => answer(false)}>{t('No, thank you')}</button></p>}
      <div className="basis-full empty:hidden"><Notice error={error} /></div>
    </li>
  )
}

function Mine({ h, onChange }) {
  const { t } = useI18n()
  const { run, busy, error } = useAction()
  const space = h.kind === 'space', open = h.status === 'open' && !h.past
  const arranged = h.status === 'arranged' || h.matches.some((m) => m.status === 'arranged')
  return (
    <li className="!block">
      <div className="flex items-start gap-4">
        <Icon name={h.kind} size={24} className="mt-1 text-forest" />
        <div className="min-w-0 flex-1"><Journey h={h} /></div>
        {arranged ? <span className="tag mt-1">{t('Arranged')}</span>
          : open && <button type="button" className="link" disabled={busy} onClick={() => window.confirm(t('Take this off the site?')) && run(async () => { await api(`/my/hauls/${h.id}/close`, { method: 'POST' }); onChange() })}>{t('Close it')}</button>}
      </div>
      <Notice error={error} />
      {(open || h.matches.length > 0) && (
        <div className="mt-4 sm:ml-10">
          {h.matches.length > 0
            ? <><h3>{t(space ? 'Loads that fit' : 'Vehicles that can take it')}</h3><ul className="divide-y divide-border">{h.matches.map((m) => <Match key={m.id} m={m} mine={h} onChange={onChange} />)}</ul></>
            : <p className="muted">{t(space ? 'No load fits yet. We tell you when one does.' : 'No vehicle fits yet. We tell you when one does.')}</p>}
        </div>
      )}
    </li>
  )
}

const SHOW = { all: 'Everything', space: 'Vehicles with space', load: 'Loads' }

/** Dashboard > Transport. */
export function Transport() {
  const { t } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/my/hauls'), api('/hauls'), api('/my/profiles'), api('/profiles')]))
  const [form, setForm] = useKept('haul-open', null)
  const [show, setShow] = useState('all')
  const [posted, setPosted] = useState(false)
  if (!data) return <Notice error={error} />
  const [mine, board, own, everyone] = data
  const profiles = own.filter((p) => p.status === 'published')
  const about = <p className="mt-2 max-w-md">{t('Say when your vehicle has space, or when a load needs one. We look for what fits on the way and on the way back, and our team connects you.')}</p>
  if (!profiles.length) {
    return <section className="empty"><div><h2>{t('Share vehicles that go the same way')}</h2>{about}<p className="mt-3 max-w-md">{t('You need a profile that our team has approved.')}</p><p className="mt-5"><Link className="btn" to="?tab=profiles">{t(own.length ? 'See my profiles' : 'Add a profile')}</Link></p></div></section>
  }
  const places = knownPlaces(everyone)
  const open = (kind, start = {}) => { setPosted(false); setForm({ kind, start: { profile_id: profiles[0].id, ...(start.from_name ? start : put('from', placeOf(profiles[0]))) } }) }
  /** The other journey's places by name. Their exact points stay private, so only places on our map are filled in. */
  const join = (h) => {
    const known = (name) => places.find((p) => p.name === name) ?? { name }
    open(h.kind === 'space' ? 'load' : 'space', { ...put('from', known(h.from_name)), ...put('to', known(h.to_name)), leave_on: h.leave_on })
  }
  if (form) {
    return (
      <div className="space-y-5">
        <button type="button" className="link" onClick={() => mayLeave() && setForm(null)}>{t('Back to transport')}</button>
        <HaulForm {...form} places={places} profiles={profiles} who={profiles.length > 1 ? [{ key: 'profile_id', label: 'For', type: 'select', options: Object.fromEntries(profiles.map((p) => [p.id, { label: p.name }])), numeric: true, required: true }] : []}
          onSave={async (body) => { await api('/my/hauls', { method: 'POST', body }); setForm(null); setPosted(true); reload() }} />
      </div>
    )
  }
  const live = mine.filter((h) => (h.status === 'open' && !h.past) || h.status === 'arranged').reverse() // the next one first
  const past = mine.filter((h) => !live.includes(h))
  const matched = new Set(live.flatMap((h) => h.matches.map((m) => m.other.id))) // already shown above, with their answers
  const others = board.filter((h) => !matched.has(h.id) && (show === 'all' || h.kind === show))
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={() => open('space')}><Icon name="space" size={18} />{t('I have space')}</button>
          <button type="button" className="btn" onClick={() => open('load')}><Icon name="load" size={18} />{t('I have a load')}</button>
        </div>
        <Notice done={posted && 'It is on the site. Anything that fits already is shown below.'} />
        {live.length === 0 ? <div className="empty"><div><h2>{t('Share vehicles that go the same way')}</h2>{about}</div></div>
          : <div><h2>{t('Your journeys')}</h2><ul className="rows">{live.map((h) => <Mine key={h.id} h={h} onChange={reload} />)}</ul></div>}
      </section>
      <section>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><h2 className="mr-auto">{t('From others')}</h2>
          <label className="pick" data-on={show !== 'all'}><span className="sr-only">{t('Show')}</span><select value={show} onChange={(e) => setShow(e.target.value)}>{Object.entries(SHOW).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label></div>
        {others.length === 0 ? <p className="mt-3">{t('Nobody is sharing a journey right now.')}</p> : (
          <ul className="rows">{others.map((h) => (
            <li key={h.id} className="flex-wrap"><Icon name={h.kind} size={24} className="mt-1 text-forest" />
              <div className="min-w-0 flex-1 basis-52"><Journey h={h} /><p className="muted">{h.by ?? t('A driver our team works with')}</p></div>
              <button type="button" className="btn-quiet max-sm:ml-10" onClick={() => join(h)}>{t(h.kind === 'space' ? 'I have a load for it' : 'I can take it')}</button></li>
          ))}</ul>
        )}
      </section>
      {past.length > 0 && <details className="fold"><summary>{t('Past and closed')}<Icon name="down" size={18} className="turn" /></summary><ul className="rows">{past.map((h) => <Mine key={h.id} h={h} onChange={reload} />)}</ul></details>}
    </div>
  )
}
