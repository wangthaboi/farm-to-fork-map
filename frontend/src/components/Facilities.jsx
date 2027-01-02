import { api } from '../api'
import { useKept } from '../drafts'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { ANIMALS, FACILITIES } from '../options'
import { Notice, useAction } from '../ui'

/** How full a store or machine is, in words with a bar. Without a reading it only says the size. */
export function Fill({ f }) {
  const { t, number, date } = useI18n()
  if (f.capacity == null) return <p className="muted">{t('Capacity not added yet')}</p>
  const amount = (n) => `${number(n)} ${t(f.unit)}`
  if (f.used == null) return <p>{t('Holds {amount}', { amount: amount(f.capacity) })}</p>
  return (
    <div className="fill">
      <p><b>{t('{amount} free', { amount: number(Math.max(0, f.capacity - f.used)) })}</b> {t('of {amount}', { amount: amount(f.capacity) })}{f.used_on && <span className="muted">, {t('updated {date}', { date: date(f.used_on) })}</span>}</p>
      <i aria-hidden="true"><i style={{ width: `${Math.min(100, (f.used / f.capacity) * 100)}%` }} /></i>
    </div>
  )
}

/** What a PACS, co-operative or business runs, for anyone reading its page. */
export function Facilities({ items }) {
  const { t } = useI18n()
  return (
    <ul className="rows">{items.map((f) => (
      <li key={f.id}>
        <Icon name={f.kind} size={24} className="mt-0.5 text-forest" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="text-lg">{f.name}</b><span>{t(FACILITIES[f.kind].label)}</span>{f.shared && <span className="tag">{t('Others may use it')}</span>}</p>
          <Fill f={f} />
          {f.handles && <p className="text-sm">{t('Takes')}: {f.handles}</p>}
        </div>
      </li>
    ))}</ul>
  )
}

/** One facility on the dashboard. A new reading goes live at once, like the stock of a listing. */
export function UsedForm({ f, onChange }) {
  const { t } = useI18n()
  const [used, setUsed] = useKept(`used-${f.id}`, f.used ?? '')
  const { run, busy, error } = useAction()
  const changed = used !== '' && Number(used) !== f.used
  return (
    <form className="flex flex-wrap items-end gap-x-4 gap-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/facilities/${f.id}/used`, { method: 'PUT', body: { used: Number(used) } }); onChange() }) }}>
      <div className="min-w-0 flex-1 basis-64"><p className="mb-1 flex items-center gap-2 font-semibold"><Icon name={f.kind} size={18} className="text-forest" />{f.name}</p><Fill f={f} /></div>
      <label className="text-sm font-medium">{t('In use now')} ({t(f.unit)})<input className="input mt-1 !w-32" type="number" min="0" max={f.capacity ?? undefined} step="any" value={used} onChange={(e) => setUsed(e.target.value)} /></label>
      {changed && <button className="btn" disabled={busy}>{t('Update')}</button>}
      <div className="basis-full empty:hidden"><Notice error={error} /></div>
    </form>
  )
}

export function Herds({ items }) {
  const { t, number, date } = useI18n()
  return (
    <ul className="rows">{items.map((h, i) => (
      <li key={i} className="flex-wrap !py-4">
        <p className="min-w-0 flex-1 basis-48"><b className="text-lg">{t(ANIMALS[h.animal].label)}, {number(h.count)}{h.animal === 'bees' && ` ${t('hives')}`}</b>{h.breed && <span className="muted block">{h.breed}</span>}</p>
        <p className="basis-64 text-sm">{h.in_milk != null && <span className="block">{t('{n} giving milk', { n: number(h.in_milk) })}{h.litres_a_day != null && `, ${t('{n} litres a day', { n: number(h.litres_a_day) })}`}</span>}
          {h.in_milk == null && h.litres_a_day != null && <span className="block">{t('{n} litres a day', { n: number(h.litres_a_day) })}</span>}
          <span className="block">{h.vaccinated_on ? t('Vaccinated on {date}', { date: date(h.vaccinated_on) }) : <span className="text-muted-foreground">{t('No vaccination date added')}</span>}</span></p>
      </li>
    ))}</ul>
  )
}

export function Trees({ items }) {
  const { t, number } = useI18n()
  const year = (y) => String(y) // a year is never grouped, 2,026
  return (
    <ul className="rows">{items.map((x, i) => (
      <li key={i} className="flex-wrap !py-4">
        <p className="min-w-0 flex-1 basis-48"><b className="text-lg">{x.species}</b><span className="muted block">{[x.count != null && t('{n} trees', { n: number(x.count) }), x.acres != null && t('{n} acres', { n: number(x.acres, 2) })].filter(Boolean).join(', ')}</span></p>
        <p className="basis-64 text-sm">{x.planted_year && <span className="block">{t('Planted in {year}', { year: year(x.planted_year) })}</span>}{x.harvest_from_year && <span className="block">{t('Harvest from {year}', { year: year(x.harvest_from_year) })}</span>}{x.crop_below && <span className="block">{t('{crop} grows underneath', { crop: x.crop_below })}</span>}</p>
      </li>
    ))}</ul>
  )
}
