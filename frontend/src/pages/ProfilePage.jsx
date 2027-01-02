import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Facilities, Herds, Trees } from '../components/Facilities'
import { Mark } from '../components/Prices'
import { ListingCard, SaveButton, Stars, Verified, photoUrl, useMine } from '../components/Market'
import SupplyChain from '../components/SupplyChain'
import { signInPath, useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { MONTHS, TYPES, UNITS } from '../options'
import { Fields, Loading, Notice, useAction, useLoad, useTitle } from '../ui'

function Enquiry({ profile, user }) {
  const { t } = useI18n()
  if (!user) {
    return <p className="text-sm">{t('Sign in to ask about price and quantity.')} <Link className="link in-text" to={signInPath(`/profiles/${profile.id}`)}>{t('Sign in or register')}</Link></p>
  }
  return <EnquiryForm profile={profile} />
}

function EnquiryForm({ profile }) {
  const { t } = useI18n()
  const { run, busy, error, done } = useAction()
  const blank = { product: profile.products[0]?.name ?? null, unit: profile.products[0]?.unit ?? 'kg' }
  const [form, setForm] = useKept('enquiry', blank)
  const send = async (e) => {
    e.preventDefault()
    if (await run(() => api('/deals', { method: 'POST', body: { ...form, profile_id: profile.id } }), 'Enquiry sent. Our team will contact you. You can follow it in your dashboard.')) setForm(blank)
  }
  return (
    <form onSubmit={send} className="space-y-4">
      <Fields value={form} onChange={setForm} fields={[
        { key: 'product', label: 'Product', required: true, wide: true },
        { key: 'quantity', label: 'Quantity', type: 'number', required: true },
        { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
        { key: 'offer_price', label: 'Your offer (₹ per unit)', type: 'number' },
        { key: 'delivery_place', label: 'Delivery place' },
        { key: 'message', label: 'Message', type: 'textarea' },
      ]} />
      <Notice error={error} done={done} />
      <button className="btn w-full" disabled={busy}>{t('Send enquiry')}</button>
    </form>
  )
}

/** What this producer sells now, and what buyers said after a delivered order. */
function Selling({ profile }) {
  const { t, date } = useI18n()
  const { data } = useLoad(() => Promise.all([api('/listings'), api(`/profiles/${profile.id}/reviews`)]), [profile.id])
  const listings = (data?.[0] ?? []).filter((x) => x.producer.id === profile.id)
  const reviews = data?.[1] ?? []
  return (
    <>
      {listings.length > 0 && <section><h2>{t('For sale now')}</h2><ul className="produce-grid mt-5">{listings.map((x) => <li key={x.id}><ListingCard item={x} /></li>)}</ul></section>}
      {reviews.length > 0 && (
        <section className="card"><h2>{t('Reviews')}</h2>
          <p className="muted mt-1">{t('Only buyers with a delivered order can write one.')}</p>
          <ul className="mt-3 divide-y divide-border">{reviews.map((r) => <li key={r.id} className="py-4"><p className="flex flex-wrap items-center gap-x-4"><Stars rating={{ average: r.rating, count: 0 }} /><span className="muted">{[r.product && t(r.product), date(r.on)].filter(Boolean).join(', ')}</span></p>{r.comment && <p className="mt-1">{r.comment}</p>}</li>)}</ul>
        </section>
      )}
    </>
  )
}

function Cycle({ product }) {
  const { t, month } = useI18n()
  const names = (list) => list.map((m) => month(m, 'long')).join(', ')
  if (!product.sowing_months.length && !product.harvest_months.length) return <span className="muted">{t('Not added yet')}</span>
  return (
    <div>
      <div className="flex gap-0.5" aria-hidden="true">
        {MONTHS.map((m) => {
          const harvest = product.harvest_months.includes(m)
          const sowing = product.sowing_months.includes(m)
          return <span key={m} title={month(m, 'long')} className={`grid h-6 w-6 place-items-center rounded text-[10px] ${harvest ? 'bg-fill text-on' : sowing ? 'border-2 border-forest' : 'bg-ink/5 text-muted-foreground'}`}>{month(m, 'narrow')}</span>
        })}
      </div>
      <p className="sr-only">{t('Sowing')}: {names(product.sowing_months)}. {t('Harvest or available')}: {names(product.harvest_months)}.</p>
    </div>
  )
}

export default function ProfilePage({ user }) {
  const { id } = useParams()
  const { t, number, money, date, quantity } = useI18n()
  const { data: p, error } = useLoad(() => api(`/profiles/${id}`), [id])
  const mine = useMine(user, p?.id)
  useTitle(p?.id === Number(id) && p.name)
  if (!p || p.id !== Number(id)) return <Loading error={error} />

  const type = TYPES[p.type]
  const missing = <span className="muted">{t('Not added yet')}</span>
  const facts = [
    ['MD / CEO', p.head_name && [p.head_name, p.head_title].filter(Boolean).join(', ')],
    ['Members', p.member_count != null && number(p.member_count)],
    [type.producer ? 'Production capacity' : 'Capacity', p.capacity_value != null && `${number(p.capacity_value)} ${p.capacity_unit ?? ''}`],
    ['Established', p.established_year],
    ['Productivity', p.productivity],
    ['Logistics', p.logistics],
    ['Services', p.services],
    ['Certifications', p.certifications],
  ]
  return (
    <div className="page">
      <header className="space-y-2">
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1"><span className="flex items-center gap-2 font-semibold text-forest"><Icon name={p.type} />{t(type.label)}</span><Verified yes={!!p.verified_on} /></p>
        <h1>{p.name}</h1>
        <p>{[p.village, p.block, p.district.name, p.district.state].filter(Boolean).join(', ')}
          {p.location_approximate && <span className="tag ml-2">{t('Location is approximate')}</span>}
          {p.status !== 'published' && <span className="tag ml-2">{t('Not public yet')}</span>}</p>
        {p.description && <p className="max-w-3xl whitespace-pre-line">{p.description}</p>}
        {p.website && <a className="link" href={p.website} target="_blank" rel="noreferrer">{t('Website')}</a>}
        <div className="pt-2"><SaveButton user={user} about={{ profile_id: p.id }} /></div>
      </header>

      {p.photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {p.photos.map((x) => <li key={x.id}><figure><img className="aspect-[4/3] w-full rounded-2xl object-cover" src={photoUrl(x)} alt={x.caption || p.name} loading="lazy" />{x.caption && <figcaption className="muted">{x.caption}</figcaption>}</figure></li>)}
        </ul>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          {p.status === 'published' && <Selling profile={p} />}
          <section className="card">
            <h2>{t('About')}</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{t(label)}</dt><dd className="whitespace-pre-line font-medium">{value || missing}</dd></div>)}
              {p.other.map((x, i) => <div key={i}><dt className="text-muted-foreground">{x.label}</dt><dd className="font-medium">{x.value}</dd></div>)}
            </dl>
          </section>

          {(type.producer || p.products.length > 0) && (
            <section className="card">
              <h2>{t('Produce')}</h2>
              {p.products.length > 0 && <p className="mt-1 text-sm"><Mark kind="user" /> <span className="text-muted-foreground">{t('updated {date}', { date: date(p.updated_at) })}</span></p>}
              {p.products.length === 0 ? <p className="mt-2">{missing}</p> : (
                <>
                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('Produce')}>
                    <table className="table mt-3">
                      <thead><tr>{['Product', 'Yearly production', 'Production cycle', 'Productivity', 'Cost of produce', 'Farm gate price'].map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
                      <tbody>
                        {p.products.map((x, i) => (
                          <tr key={i}>
                            <th scope="row" className="!font-semibold">{x.name}{x.variety && <span className="muted block font-normal">{x.variety}</span>}</th>
                            <td>{x.annual_quantity != null ? quantity(x.annual_quantity, x.unit) : missing}</td>
                            <td><Cycle product={x} /></td>
                            <td>{x.productivity || missing}</td>
                            <td>{x.cost_price != null ? `${money(x.cost_price)} / ${t(x.unit)}` : missing}</td>
                            <td>{x.farm_gate_price != null ? `${money(x.farm_gate_price)} / ${t(x.unit)}` : missing}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted mt-3">
                    <span className="mr-1 inline-block h-3 w-3 rounded-sm border-2 border-forest align-middle" /> {t('Sowing')}
                    <span className="ml-4 mr-1 inline-block h-3 w-3 rounded-sm bg-fill align-middle" /> {t('Harvest or available')}
                  </p>
                </>
              )}
            </section>
          )}

          {[['Storage, processing and machines', Facilities, p.facilities], ['Animals', Herds, p.herds], ['Trees and agroforestry', Trees, p.trees]].map(([title, List, items]) => items.length > 0 && (
            <section key={title} className="card"><h2>{t(title)}</h2><div className="mt-1"><List items={items} /></div></section>
          ))}

          <section className="card space-y-6">
            <h2>{t('Supply chain')}</h2>
            {p.routes.length === 0 ? missing : p.routes.map((r) => <SupplyChain key={r.id} route={r} />)}
          </section>

          <section className="card">
            <h2>{t('Soil health')}</h2>
            {p.soil.length === 0 ? <p className="mt-2">{missing}</p> : (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('Soil health')}>
                <table className="table mt-3">
                  <thead><tr>{['Place', 'Tested on', 'pH', 'Organic carbon (%)', 'N (kg/ha)', 'P (kg/ha)', 'K (kg/ha)'].map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
                  <tbody>
                    {p.soil.map((s) => (
                      <tr key={s.id}><td>{s.profile_id ? p.name : s.village || s.district.name}{s.source && <span className="muted block">{s.source}</span>}</td><td>{date(s.tested_on)}</td>
                        {['ph', 'organic_carbon', 'nitrogen', 'phosphorus', 'potassium'].map((k) => <td key={k}>{s[k] != null ? number(s[k], 2) : '–'}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {p.status === 'published' && type.producer && !mine && <section className="card space-y-3"><h2>{t('Buy from this producer')}</h2><Enquiry key={p.id} profile={p} user={user} /></section>}
          {[['Nearby facilities and services', p.nearby_services], ['Nearby producers', p.nearby_producers]].map(([title, list]) => (
            <section key={title} className="card">
              <h2>{t(title)}</h2>
              {list.length === 0 ? <p className="muted mt-2">{t('None on the map within 60 km yet')}</p> : (
                <ul className="mt-2 space-y-2 text-sm">
                  {list.map((n) => <li key={n.id} className="tap-row flex gap-3"><Icon name={n.type} className="mt-0.5 text-forest" /><span><Link className="link" to={`/profiles/${n.id}`}>{n.name}</Link><span className="muted block">{t(TYPES[n.type].label)}, {number(n.km)} {t('km')}</span></span></li>)}
                </ul>
              )}
              {list.length > 0 && <p className="muted mt-2">{t('Straight-line distance')}</p>}
            </section>
          ))}
          <section className="muted space-y-1">
            <p>{t('Source')}: {p.source_url ? <a className="link in-text" href={p.source_url} target="_blank" rel="noreferrer">{p.source || t('Link')}</a> : p.source || t('Provided by the producer or our team')}</p>
            <p>{t('Last checked')}: {p.checked_on ? date(p.checked_on) : t('Not checked yet')}</p>
          </section>
        </aside>
      </div>
    </div>
  )
}
