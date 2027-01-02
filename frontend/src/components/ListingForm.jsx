import { api } from '../api'
import { useI18n } from '../i18n'
import { AVAILABILITY, SALES, UNITS, asOptions } from '../options'
import { Fields, Notice, useAction, useForm } from '../ui'
import Photos from './Photos'

const PRODUCE = [
  { key: 'name', label: 'Product', required: true, hint: 'For example: Large cardamom' },
  { key: 'variety', label: 'Variety' },
  { key: 'quantity', label: 'How much do you have?', type: 'number', required: true },
  { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
  { key: 'price', label: 'Your price (₹ per unit)', type: 'number', hint: 'Leave empty if buyers should ask' },
  { key: 'min_order', label: 'Smallest order', type: 'number' },
  { key: 'availability', label: 'When', type: 'select', options: AVAILABILITY, required: true },
  { key: 'harvest_date', label: 'Harvest date', type: 'date' },
]
const MORE = [
  { key: 'sale', label: 'Who can buy', type: 'select', options: SALES, required: true },
  { key: 'grade', label: 'Grade', hint: 'For example: A, or size in mm' },
  { key: 'packaging', label: 'Packaging', hint: 'For example: 50 kg jute sacks' },
  { key: 'certification', label: 'Certification, such as organic', hint: 'Shown to buyers after our team sees the proof' },
  { key: 'quality', label: 'Quality', type: 'textarea', hint: 'Moisture, size, colour, how it was dried' },
  { key: 'description', label: 'Anything buyers should know', type: 'textarea' },
  { key: 'pickup', label: 'Buyers can collect it', type: 'checkbox' },
  { key: 'delivery', label: 'I can deliver', type: 'checkbox' },
]

/**
 * profiles: the producers this listing can belong to.
 * team: set when our team fills it in for a producer: { send, sent, labels }. The producer is then always chosen by hand.
 */
export default function ListingForm({ listing, profiles, start, team, onSaved, onPhotos }) {
  const { t } = useI18n()
  const { run, busy, error, done } = useAction()
  const [form, setForm, , setSaved] = useForm(() => ({ profile_id: team ? null : profiles[0]?.id, unit: 'kg', sale: 'both', availability: 'available', pickup: true, delivery: false, ...start, ...listing, ...listing?.submission }), 'listing')
  const named = (fields) => (team ? fields.map((f) => ({ ...f, label: team.labels[f.key] ?? f.label })) : fields)
  const save = (e) => {
    e.preventDefault()
    run(async () => {
      const saved = await api(listing ? `/listings/${listing.id}` : '/listings', { method: listing ? 'PUT' : 'POST', body: form })
      setSaved(form)
      onSaved(saved)
    }, team ? team.sent : 'Sent. Our team checks it before buyers see it.')
  }
  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={save} className="card space-y-7">
        <Fields value={form} onChange={setForm} fields={[...(!listing && (team || profiles.length > 1) ? [{ key: 'profile_id', label: 'Sold by', type: 'select', numeric: true, required: true, wide: true, options: asOptions(profiles) }] : []), ...named(PRODUCE)]} />
        <Fields value={form} onChange={setForm} fields={named(MORE)} />
        <Notice error={error} done={done} />
        <button className="btn" disabled={busy}>{team ? team.send : t('Send for approval')}</button>
      </form>
      {listing ? <Photos photos={listing.photos} path={`/listings/${listing.id}`} onChange={onPhotos} /> : <p className="muted">{t('You can add photos after saving.')}</p>}
    </div>
  )
}
