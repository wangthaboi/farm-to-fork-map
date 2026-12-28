// Clusters: found from the map, then checked, named and published by the team. English only, like the rest of the admin area.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import SmallMap from '../map/SmallMap'
import { CLUSTERS, TYPES, asOptions } from '../options'
import { bring, Fields, mayLeave, Notice, useAction, useForm, useLoad } from '../ui'

const ENOUGH = 3 // corners that make an area

function ClusterForm({ cluster, profiles, crops, onDone }) {
  const { number } = useI18n()
  const [form, setForm] = useForm(cluster)
  const [drawing, setDrawing] = useState(false)
  const save = useAction()
  const people = form.members.map((id) => profiles.find((p) => p.id === id)).filter(Boolean)
  const others = profiles.filter((p) => p.status === 'published' && !form.members.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const corners = form.boundary.length
  const send = (e) => {
    e.preventDefault()
    save.run(async () => {
      const { published, name, kind, commodity_id, district_id, boundary, note, members } = form
      await api(`/admin/clusters${form.id ? `/${form.id}` : ''}`, { method: form.id ? 'PUT' : 'POST', body: { published, name, kind, commodity_id, district_id, boundary, note, members } })
      onDone()
    })
  }
  return (
    <form ref={bring} className="max-w-4xl scroll-mt-24 space-y-6 outline-none" onSubmit={send}>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="link" onClick={() => mayLeave() && onDone()}>All clusters</button>
        {form.id && cluster.published && <Link className="link" to={`/explore?cluster=${form.id}`}>View on the map</Link>}
        {form.id && <button type="button" className="link ml-auto !text-bad" disabled={save.busy} onClick={() => window.confirm(`Delete ${cluster.name} for good? The profiles in it stay.`) && save.run(async () => { await api(`/admin/clusters/${form.id}`, { method: 'DELETE' }); onDone() })}>Delete</button>}
      </div>
      <h2 className="outline-none">{form.id ? `Edit ${cluster.name}` : 'Check and name this cluster'}</h2>
      <section className="space-y-3">
        <SmallMap label="The cluster's area" areas={corners >= ENOUGH ? [{ id: 0, kind: form.kind, boundary: form.boundary }] : []} lines={drawing && corners === 2 ? [{ path: form.boundary, dashed: true }] : []}
          markers={[...people.map((p) => ({ at: [p.lat, p.lng], icon: p.type, title: p.name })), ...(drawing ? form.boundary.map((at, i) => ({ at, icon: 'plus', title: `Corner ${i + 1}` })) : [])]}
          onPick={drawing ? (lat, lng) => setForm({ ...form, boundary: [...form.boundary, [lat, lng]] }) : undefined} />
        {drawing ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="mr-auto text-sm" aria-live="polite">Press the map at each corner, going round the edge. {number(corners)} so far{corners < ENOUGH && `, at least ${ENOUGH}`}.</p>
            <button type="button" className="btn-quiet" disabled={!corners} onClick={() => setForm({ ...form, boundary: form.boundary.slice(0, -1) })}>Undo the last corner</button>
            <button type="button" className="btn-quiet" onClick={() => { setForm({ ...form, boundary: cluster.boundary }); setDrawing(false) }}>Keep the old area</button>
            <button type="button" className="btn" disabled={corners < ENOUGH} onClick={() => setDrawing(false)}>Use this area</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3"><p className="muted mr-auto">The area does not follow when you change the members. Draw it again if it should.</p>
            <button type="button" className="btn-quiet" onClick={() => { setForm({ ...form, boundary: [] }); setDrawing(true) }}>Draw the area again</button></div>
        )}
      </section>
      <div className="card"><Fields value={form} onChange={setForm} fields={[
        { key: 'name', label: 'Name', required: true }, { key: 'kind', label: 'Kind', type: 'select', options: CLUSTERS, required: true },
        ...(form.kind === 'production' ? [{ key: 'commodity_id', label: 'Product', type: 'select', options: asOptions(crops), numeric: true, required: true }] : []),
        { key: 'district_id', label: 'State and district', type: 'district', required: true },
        { key: 'note', label: 'What visitors should know', type: 'textarea', hint: 'For example what the groups process together. Totals are added up from the profiles.' },
        { key: 'published', label: 'Show on the website', type: 'checkbox' },
      ]} /></div>
      <section className="card space-y-3">
        <h2>Members ({number(people.length)})</h2>
        <ul className="divide-y divide-border">{people.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2"><Icon name={p.type} className="text-forest" /><span className="min-w-0 flex-1"><Link className="link" to={`/profiles/${p.id}`}>{p.name}</Link><span className="muted block">{TYPES[p.type].label}, {p.district}{p.status !== 'published' && ', hidden profile'}</span></span>
            <button type="button" className="link" disabled={people.length === 1} onClick={() => setForm({ ...form, members: form.members.filter((id) => id !== p.id) })}>Remove<span className="sr-only"> {p.name}</span></button></li>
        ))}</ul>
        <label className="block max-w-md text-sm font-medium">Add a member<select className="input mt-1" value="" onChange={(e) => setForm({ ...form, members: [...form.members, Number(e.target.value)] })}><option value="">Choose…</option>{others.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.district}</option>)}</select></label>
      </section>
      <Notice error={save.error} />
      <div className="flex gap-3"><button className="btn" disabled={save.busy || drawing}>Save</button><button type="button" className="btn-quiet" onClick={() => mayLeave() && onDone()}>Cancel</button></div>
    </form>
  )
}

export function Clusters() {
  const { number } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/clusters'), api('/admin/profiles'), api('/admin/commodities')]))
  const [editing, setEditing] = useState(null)
  if (!data) return <Notice error={error} />
  const [{ saved, suggested }, profiles, crops] = data
  if (editing) return <ClusterForm cluster={editing} profiles={profiles} crops={crops} onDone={() => { setEditing(null); reload() }} />
  const about = (c) => [CLUSTERS[c.kind].label, c.commodity, `${number(c.members.length)} members`].filter(Boolean).join(', ')
  return (
    <div className="space-y-10">
      <p className="max-w-2xl">A farm cluster is three or more producers of one product within 8 km of each other. A processing cluster is three or more PACS, co-operatives, dairies, processors or stores within 15 km. Profiles with an approximate pin are left out, because they would make false clusters.</p>
      {saved.length + suggested.length > 0 && <SmallMap label="All clusters, saved and found" areas={[...saved, ...suggested.map((c, i) => ({ ...c, id: -1 - i }))]} />}
      <section>
        <h2>Found on the map</h2>
        <p className="muted mt-1">Nobody sees these until you check, name and publish them.</p>
        {suggested.length === 0 ? <p className="mt-3">Nothing new right now. Add more profiles, or put their pins in the exact place.</p> : (
          <ul className="rows">{suggested.map((c, i) => (
            <li key={i} className="flex-wrap !items-center"><Icon name={CLUSTERS[c.kind].icon} size={24} className="text-forest" /><span className="min-w-0 flex-1 basis-64"><b>{c.name}</b><span className="block text-sm">{about(c)}</span><span className="muted block">{c.members.slice(0, 4).map((m) => m.name).join(', ')}{c.members.length > 4 && ` and ${number(c.members.length - 4)} more`}</span></span>
              <button type="button" className="btn-quiet" onClick={() => setEditing({ published: false, note: null, kind: c.kind, commodity_id: c.commodity_id, name: c.name, district_id: c.district_id, boundary: c.boundary, members: c.members.map((m) => m.id) })}>Check and name it</button></li>
          ))}</ul>
        )}
      </section>
      <section>
        <h2>Saved</h2>
        {saved.length === 0 ? <p className="mt-2">None yet.</p> : (
          <div className="mt-3 overflow-x-auto"><table className="table">
            <thead><tr><th>Name</th><th>Kind</th><th>District</th><th>Members</th><th>On the site</th></tr></thead>
            <tbody>{saved.map((c) => <tr key={c.id}><td><button type="button" className="link text-left" onClick={() => setEditing({ ...c, members: c.member_ids })}>{c.name}</button></td><td>{CLUSTERS[c.kind].label}{c.commodity && `, ${c.commodity}`}</td><td>{c.district}</td><td>{number(c.members.length)}</td><td>{c.published ? 'Yes' : 'No, draft'}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </div>
  )
}
