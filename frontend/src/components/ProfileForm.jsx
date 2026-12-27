import { useI18n } from '../i18n'
import { TYPES, UNITS } from '../options'
import { districtFile, Fields, inDistrict, Notice, useAction, useForm, useLoad } from '../ui'
import Photos from './Photos'
import SmallMap from '../map/SmallMap'

const BASIC = [
  { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true },
  { key: 'name', label: 'Name', required: true },
  { key: 'district_id', label: 'State and district', type: 'district', required: true },
  { key: 'block', label: 'Block' },
  { key: 'village', label: 'Village or town' },
  { key: 'established_year', label: 'Year established', type: 'number' },
  { key: 'description', label: 'About', type: 'textarea' },
  { key: 'head_name', label: 'Name of MD / CEO / head', hint: 'Shown publicly. Add it only with their permission.' },
  { key: 'head_title', label: 'Their title' },
  { key: 'member_count', label: 'Number of members', type: 'number' },
]
const WORK = [
  { key: 'capacity_value', label: 'Total capacity', type: 'number' },
  { key: 'capacity_unit', label: 'Capacity unit', hint: 'For example: tonnes a year, litres a day' },
  { key: 'productivity', label: 'Productivity', type: 'textarea' },
  { key: 'logistics', label: 'Logistics', type: 'textarea', hint: 'How produce is packed, stored and moved' },
  { key: 'services', label: 'Services', type: 'textarea' },
  { key: 'certifications', label: 'Certifications', type: 'textarea' },
  { key: 'website', label: 'Website', type: 'url' },
]
const CONTACT = [
  { key: 'contact_phone', label: 'Contact phone', type: 'tel' },
  { key: 'contact_email', label: 'Contact email', type: 'email' },
]
const PRODUCT = [
  { key: 'name', label: 'Product', required: true },
  { key: 'variety', label: 'Variety' },
  { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true, hint: 'Quantities and prices below use this unit' },
  { key: 'annual_quantity', label: 'Yearly production', type: 'number' },
  { key: 'productivity', label: 'Productivity', hint: 'For example: 8 tonnes per hectare' },
  { key: 'sowing_months', label: 'Sowing', type: 'months' },
  { key: 'harvest_months', label: 'Harvest or available', type: 'months' },
  { key: 'cost_price', label: 'Cost of produce (₹ per unit)', type: 'number' },
  { key: 'farm_gate_price', label: 'Farm gate price (₹ per unit)', type: 'number' },
]

/** Used by producers and by the team. extra adds the team's own fields. */
export default function ProfileForm({ profile, extra = [], onSave, onPhotos, saveLabel, saved = 'Saved' }) {
  const { t } = useI18n()
  const { run, busy, error, done } = useAction()
  const [form, setForm, , setSaved] = useForm(() => ({ other: [], products: [], location_approximate: false, ...profile, ...profile?.submission }))
  const { data: districts } = useLoad(districtFile)
  const outside = form.district_id && !inDistrict(districts, form.district_id, form.lat, form.lng)
  const list = (key, blank, label, fields) => (
    <fieldset className="card space-y-4">
      <legend className="sr-only">{t(label)}</legend>
      <h2>{t(label)}</h2>
      {form[key].map((item, i) => (
        <div key={i} className="space-y-3 border-b border-ink/10 pb-4">
          <Fields within={key} fields={fields} value={item} onChange={(v) => setForm({ ...form, [key]: form[key].with(i, v) })} />
          <button type="button" className="link text-sm" onClick={() => setForm({ ...form, [key]: form[key].filter((_, n) => n !== i) })}>{t('Remove')}</button>
        </div>
      ))}
      <button type="button" className="btn-quiet" onClick={() => setForm({ ...form, [key]: [...form[key], blank] })}>{t('Add')}</button>
    </fieldset>
  )
  const change = (value, key, district) => {
    // A new district moves the pin to its centre until someone places it exactly.
    if (key === 'district_id' && district && (form.lat == null || form.location_approximate)) {
      value = { ...value, lat: district.lat, lng: district.lng, location_approximate: true }
    }
    setForm(value)
  }
  const save = async (e) => {
    e.preventDefault()
    if (await run(() => onSave(form), saved)) setSaved(form)
  }
  return (
    <form onSubmit={save} className="space-y-6">
      {extra.length > 0 && <div className="card"><Fields fields={extra} value={form} onChange={setForm} /></div>}
      <div className="card"><Fields fields={BASIC} value={form} onChange={change} /></div>
      <fieldset className="card space-y-3">
        <legend className="sr-only">{t('Location')}</legend>
        <h2>{t('Location')}</h2>
        <p className="muted">{t('Click the map to place the pin, or type the position.')}</p>
        <SmallMap label={t('Choose the location')} markers={form.lat != null && form.lng != null ? [{ at: [form.lat, form.lng] }] : []} onPick={(lat, lng) => setForm({ ...form, lat, lng, location_approximate: false })} />
        <Fields fields={[
          { key: 'lat', label: 'Latitude', type: 'number', required: true },
          { key: 'lng', label: 'Longitude', type: 'number', required: true },
          { key: 'location_approximate', label: 'This location is approximate', type: 'checkbox' },
        ]} value={form} onChange={setForm} />
        {outside && <Notice error={[['This position is outside {name}. Check the pin or the district.', { name: districts.features.find((f) => f.properties.id === form.district_id).properties.name }]]} />}
      </fieldset>
      <div className="card"><Fields fields={WORK} value={form} onChange={setForm} /></div>
      {list('products', { name: null, unit: 'kg', sowing_months: [], harvest_months: [] }, 'Produce', PRODUCT)}
      {list('other', { label: null, value: null }, 'Other information', [{ key: 'label', label: 'Heading', required: true }, { key: 'value', label: 'Text', required: true }])}
      <div className="card space-y-3">
        <h2>{t('Private contact')}</h2>
        <p className="muted">{t('Only our team sees this. It is never shown on the website.')}</p>
        <Fields fields={CONTACT} value={form} onChange={setForm} />
      </div>
      <Notice error={error} done={done} />
      <button className="btn" disabled={busy}>{t(saveLabel)}</button>
      {profile?.id ? <Photos photos={profile.photos} path={`/profiles/${profile.id}`} onChange={onPhotos} /> : <p className="muted">{t('You can add photos after saving.')}</p>}
    </form>
  )
}
