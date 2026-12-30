// Figures, downloads, production estimates and opportunities. English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { Bars } from '../components/Charts'
import { useI18n } from '../i18n'
import { DEAL_STATUS, ROLES, UNITS, asOptions } from '../options'
import { mayLeave, Notice, useLoad } from '../ui'

const DOWNLOADS = { profiles: 'Profiles', listings: 'Listings', requirements: 'Buyer requirements', deals: 'Deals', prices: 'Prices', users: 'People', estimates: 'Production figures', opportunities: 'Opportunities', soil: 'Soil tests',
  herds: 'Animals', trees: 'Trees', facilities: 'Facilities', facility_use: 'Facility use over time', clusters: 'Clusters', cluster_members: 'Cluster members', hauls: 'Shared journeys', haul_matches: 'Transport matches', combined: 'Combined table for analysis' }
const rows = (counts, label = (key) => key) => Object.entries(counts).map(([key, n]) => ({ key, label: label(key), value: n }))

export function Reports() {
  const { money, number, month } = useI18n()
  const { data, error } = useLoad(() => api('/admin/analytics'))
  if (!data) return <Notice error={error} />
  const waiting = { draft: 'Draft', pending: 'Waiting', published: 'On the site', rejected: 'Not approved', open: 'Open', closed: 'Closed' }
  const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)
  const parts = [
    ['People', rows(data.users, (key) => ROLES[key].label)], ['Profiles', rows(data.profiles, (key) => waiting[key])], ['Listings', rows(data.listings, (key) => waiting[key])],
    ['Buyer requirements', rows(data.requirements, (key) => waiting[key])], ['Deals', rows(data.deals, (key) => DEAL_STATUS[key].label)],
    ['Most asked for', data.products.map((x) => ({ key: x.product, label: x.product, value: x.enquiries }))],
    ['Profiles by district', data.districts.map((x) => ({ key: x.name + x.state, label: `${x.name}, ${x.state}`, value: x.profiles }))],
  ].filter(([, list]) => list.length)
  const facts = [['New people, past 30 days', number(data.new_users)], ['Verified profiles', number(data.verified)], ['All enquiries', number(total(data.deals))], ['Value delivered', money(data.delivered_value)]]
  return (
    <div className="space-y-12">
      <dl className="facts !grid-cols-2 lg:!grid-cols-4">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="text-3xl tabular-nums">{value}</dd></div>)}</dl>
      <section>
        <h2>Month by month</h2>
        <div className="overflow-x-auto"><table className="table mt-2"><thead><tr><th>Month</th><th>Enquiries</th><th>Delivered</th></tr></thead>
          <tbody>{[...data.months].reverse().map((x) => <tr key={x.month}><td>{month(Number(x.month.slice(5)))} {x.month.slice(0, 4)}</td><td>{x.enquiries}</td><td>{x.delivered}</td></tr>)}</tbody></table></div>
      </section>
      <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">{parts.map(([title, list]) => <section key={title}><h2 className="mb-4">{title}</h2><Bars rows={list} /></section>)}</div>
      <section>
        <h2>Downloads</h2>
        <p className="muted mt-1">Files for Excel or another spreadsheet. Several hold private phone numbers and emails, so keep them safe.</p>
        <p className="mt-4 flex flex-wrap gap-3">{Object.entries(DOWNLOADS).map(([key, label]) => <a key={key} className="btn-quiet" href={`/api/admin/export/${key}.csv`} download>{label}</a>)}</p>
      </section>
    </div>
  )
}

// The server sends the crop and district as records; the form needs their numbers.
const unpack = (row) => ({ ...row, commodity_id: row.commodity?.id ?? null, district_id: row.district?.id ?? null })

/** Records: the shared list-and-form screen from AdminPage. */
export function Production({ Records }) {
  const { quantity } = useI18n()
  const { data } = useLoad(() => api('/admin/commodities'))
  return (
    <div className="space-y-5">
      <p className="max-w-2xl">Yearly production of a crop in a district, from a government report, a survey or a study. Every figure shows its source on the site.</p>
      <Records path="estimates" name="a production figure" blank={() => ({ unit: 'kg', verified: false })} unpack={unpack}
        columns={[['Crop', (x) => x.commodity.name], ['District', (x) => x.district.name], ['Year', (x) => x.year], ['Amount', (x) => quantity(x.quantity, x.unit)], ['Shown as', (x) => (x.verified ? 'Verified' : 'Estimated')], ['Source', (x) => x.source]]}
        fields={[
          { key: 'commodity_id', label: 'Crop', type: 'select', options: asOptions(data), numeric: true, required: true }, { key: 'year', label: 'Year', required: true, hint: 'For example 2024-25' },
          { key: 'district_id', label: 'State and district', type: 'district', required: true }, { key: 'quantity', label: 'Amount', type: 'number', required: true }, { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
          { key: 'source', label: 'Source', required: true, hint: 'The report’s name and page' }, { key: 'source_url', label: 'Web address of the source' },
          { key: 'verified', label: 'An official figure that I checked at the source', type: 'checkbox', hint: 'Without this it shows as an estimate.' },
        ]} />
    </div>
  )
}

/** first: a draft from Analysis. */
export function Opportunities({ Records, first = null }) {
  const { data: list } = useLoad(() => api('/admin/commodities'))
  const [turn, setTurn] = useState(0)
  const { data: found, error } = useLoad(() => api('/admin/opportunities/suggestions'), [turn])
  const [draft, setDraft] = useState(first)
  return (
    <div className="space-y-10">
      <Records key={draft?.gap ?? 'list'} path="opportunities" name="an opportunity" blank={() => ({ published: false })} start={draft} unpack={unpack} onSaved={() => { setDraft(null); setTurn(turn + 1) }}
        columns={[['Gap', (x) => x.gap], ['Crop', (x) => x.commodity?.name], ['District', (x) => x.district?.name], ['On the site', (x) => (x.published ? 'Yes' : 'No, draft')]]}
        fields={[
          { key: 'gap', label: 'The gap, in one line', required: true, wide: true }, { key: 'commodity_id', label: 'Crop', type: 'select', options: asOptions(list), numeric: true }, { key: 'district_id', label: 'State and district', type: 'district' },
          { key: 'evidence', label: 'What shows it', type: 'textarea', required: true, hint: 'Only facts you can point to' }, { key: 'stakeholders', label: 'Who could act', type: 'textarea' },
          { key: 'intervention', label: 'What could help', type: 'textarea' }, { key: 'potential', label: 'What it could open up', type: 'textarea', hint: 'Say what is possible. Do not promise a return.' },
          { key: 'published', label: 'Show on the website', type: 'checkbox' },
        ]} />
      {!draft && (
        <section>
          <h2>Found in your records</h2>
          <p className="muted mt-1 max-w-2xl">The site compares producers, processors, prices and requirements. These are only hints: check each one before you write it up.</p>
          <Notice error={error} />
          {found?.length === 0 && <p className="mt-4">Nothing new right now.</p>}
          <ul className="rows">{found?.map((x) => (
            <li key={x.gap} className="flex-wrap"><span className="min-w-0 flex-1 basis-80"><b>{x.gap}</b><span className="block">{x.evidence}</span></span>
              <button type="button" className="btn-quiet" onClick={() => mayLeave() && setDraft({ published: false, commodity_id: x.commodity_id, district_id: x.district_id, gap: x.gap, evidence: x.evidence, stakeholders: x.stakeholders, origin: x.origin })}>Write it up</button></li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}
