import { useI18n } from '../i18n'
import { ANIMALS, FACILITIES, TYPES, UNITS } from '../options'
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

const HERD = (herd) => [
  { key: 'animal', label: 'Animal', type: 'select', options: ANIMALS, required: true },
  { key: 'count', label: herd.animal === 'bees' ? 'Number of hives' : 'How many', type: 'number', required: true },
  { key: 'breed', label: 'Breed' },
  { key: 'vaccinated_on', label: 'Last vaccination', type: 'date' },
  ...(ANIMALS[herd.animal]?.milk ? [{ key: 'in_milk', label: 'Giving milk now', type: 'number' }, { key: 'litres_a_day', label: 'Milk in all, litres a day', type: 'number' }] : []),
]
// A pig keeps no milk figures from when the row said cow.
const herd = (row) => (ANIMALS[row.animal]?.milk ? row : { ...row, in_milk: null, litres_a_day: null })
const TREE = [
  { key: 'species', label: 'Tree or bamboo', required: true },
  { key: 'crop_below', label: 'Crop grown underneath', hint: 'For example: large cardamom' },
  { key: 'count', label: 'Number of trees', type: 'number', hint: 'Give the number, the area or both' },
  { key: 'acres', label: 'Area in acres', type: 'number' },
  { key: 'planted_year', label: 'Year planted', type: 'number' },
  { key: 'harvest_from_year', label: 'First harvest year', type: 'number' },
]
const FACILITY = (facility) => [
  { key: 'kind', label: 'What it is', type: 'select', options: FACILITIES, required: true },
  { key: 'name', label: 'Name', required: true, hint: 'For example: Godown 1' },
  { key: 'capacity', label: 'Capacity', type: 'number', hint: FACILITIES[facility.kind]?.measure },
  { key: 'handles', label: 'What it takes', hint: 'For example: potato, ginger' },
  { key: 'shared', label: 'Other farmers and groups may use it', type: 'checkbox', hint: 'Then visitors also see how full it is.' },
]

/** Used by producers and by the team. extra adds the team's own fields. */
export default function ProfileForm({ profile, extra = [], onSave, onPhotos, saveLabel, saved = 'Saved' }) {
  const { t } = useI18n()
  const { run, busy, error, done } = useAction()
  const [form, setForm, , setSaved] = useForm(() => ({ other: [], products: [], herds: [], trees: [], facilities: [], location_approximate: false, ...profile, ...profile?.submission }), 'profile')
  const { data: districts } = useLoad(districtFile)
  const outside = form.district_id && !inDistrict(districts, form.district_id, form.lat, form.lng)
  const producer = TYPES[form.type]?.producer
  /** fields: a list, or a function of the row when one answer changes the next questions. tidy: clears what no longer applies. */
  const list = (key, blank, label, fields, about, tidy = (row) => row) => (
    <fieldset className="card space-y-4">
      <legend className="sr-only">{t(label)}</legend>
      <div><h2>{t(label)}</h2>{about && <p className="muted mt-1">{t(about)}</p>}</div>
      {form[key].map((item, i) => (
        <div key={i} className="space-y-3 border-b border-ink/10 pb-4">
          <Fields within={key} fields={typeof fields === 'function' ? fields(item) : fields} value={item} onChange={(v) => setForm({ ...form, [key]: form[key].with(i, tidy(v)) })} />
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
      {(producer || form.herds.length > 0) && list('herds', { animal: null, count: null }, 'Animals', HERD, 'Cows, goats, poultry, bees and any others you keep.', herd)}
      {(producer || form.type === 'nursery' || form.trees.length > 0) && list('trees', { species: null }, 'Trees and agroforestry', TREE, 'Trees and bamboo you grow, alone or with a crop underneath.')}
      {list('facilities', { kind: null, name: null, shared: false }, 'Storage, processing and machines', FACILITY, 'What you run yourself, such as a godown, a chilling tank, a dryer or a tractor for hire.')}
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
