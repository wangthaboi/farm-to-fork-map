import { useEffect, useId, useState } from 'react'
import { api, LABELS } from './api'
import { dropDrafts, keepDrafts, keeps, signInPath, useKept } from './drafts'
import { useI18n } from './i18n'
import { Icon } from './icons'
import { MONTHS } from './options'
import { unsaved } from './store'

/** Load something when the page opens (and again on reload()). */
export function useLoad(load, deps = []) {
  const [state, setState] = useState({ data: null, error: '' })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let current = true
    load().then((data) => current && setState({ data, error: '' }), (e) => current && setState((s) => ({ ...s, error: e.said ?? e.message })))
    return () => { current = false }
  }, [...deps, turn])
  return { ...state, reload: () => setTurn((n) => n + 1) }
}

/** Run a save: one at a time, with its error or success message. */
export function useAction() {
  const [state, setState] = useState({ busy: false, error: '', done: '' })
  async function run(action, done = '') {
    setState({ busy: true, error: '', done: '' })
    try {
      const result = await action()
      setState({ busy: false, error: '', done })
      return result ?? true
    } catch (e) {
      setState({ busy: false, error: e.said ?? e.message, done: '' })
      return null
    }
  }
  return { ...state, run }
}

/** Ask before anything that would throw away what was typed. sending: the id of the form being sent, which does not count. signingIn: named forms are kept. */
export const mayLeave = (sending, signingIn) => {
  const open = [...unsaved].find(([id, form]) => id !== sending && !(signingIn && form.name))
  return !open || window.confirm(open[1].ask)
}
window.addEventListener('beforeunload', (e) => { if (unsaved.size) e.preventDefault() })
// Links to other pages of the site. Before React sees the click, so that it can be stopped.
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('a[href]')
  if (!link || link.target || link.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey || link.origin !== location.origin || link.getAttribute('href').startsWith('#')) return
  const signingIn = link.pathname === '/account' && (link.search.includes('next=') || /^\/account\b/i.test(location.pathname)) // the account page needs no address to come back to
  if (!mayLeave(null, signingIn)) { e.preventDefault(); e.stopPropagation() } else if (signingIn) { keepDrafts(); unsaved.clear() }
}, true)

/** Mark something typed as not saved while it differs from start. name: it is kept when its writer has to sign in. Returns its id. */
export function useUnsaved(value, start, name) {
  const { t } = useI18n()
  const id = useId()
  const changed = value != null && JSON.stringify(value) !== JSON.stringify(start)
  useEffect(() => {
    if (changed) unsaved.set(id, { ask: t('What you typed is not saved. Leave it?'), name })
    return () => { unsaved.delete(id) }
  }, [changed, t('What you typed is not saved. Leave it?')])
  return id
}

/** A form's contents: [form, setForm, open, setSaved]. open(row) starts afresh, open(null) closes it, setSaved(form) marks that much as saved. name: see useKept. */
export function useForm(first = null, name) {
  const [form, setForm, start, setStart] = useKept(name, first)
  useUnsaved(form, start, keeps(name))
  return [form, setForm, (value) => { setForm(value); setStart(value) }, setStart]
}

/** ref for a form that opens at the top of a long list: bring it into view, and tell screen readers. */
export function bring(element) {
  if (!element) return
  const title = element.querySelector(':scope > h2') ?? element
  title.tabIndex = -1
  title.focus({ preventScroll: true })
  element.scrollIntoView({ block: 'start' })
}

export function Notice({ error, done }) {
  const { t } = useI18n()
  return (
    <div aria-live="polite" className="empty:absolute">
      {error && <p className="flex gap-2 rounded-xl bg-bad-ground px-4 py-3 text-sm font-medium text-bad"><Icon name="alert" size={18} /><span>{t(error)}{error === 'Please sign in' && <>. <a className="link in-text" href={signInPath()}>{t('Sign in')}</a></>}</span></p>}
      {done && <p className="flex gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-medium"><Icon name="check" size={18} />{t(done)}</p>}
    </div>
  )
}

export function Loading({ error }) {
  const { t } = useI18n()
  return <div className="page loading">{error ? <Notice error={error} /> : <p className="muted">{t('Loading…')}</p>}</div>
}

/** Ends the session, and forgets what this browser kept for signing in. */
export async function logOut(to) {
  await api('/logout', { method: 'POST' })
  dropDrafts()
  unsaved.clear()
  // The page opens afresh: what was typed or read must not wait in memory for the next person on this phone.
  if (to) window.location.replace(to)
  else window.location.reload()
}

export function SignOutButton() {
  const { t } = useI18n()
  return <button type="button" className="btn-quiet" onClick={() => mayLeave() && logOut()}>{t('Log out')}</button>
}

/** Whether a position lies in a district. True when we cannot tell. */
export function inDistrict(file, id, lat, lng) {
  const shape = file?.features.find((f) => f.properties.id === id)?.geometry
  if (!shape || lat == null || lng == null) return true
  let inside = false
  for (const ring of shape.type === 'Polygon' ? shape.coordinates : shape.coordinates.flat()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, y] = ring[i], [a, b] = ring[j]
      if (y > lat !== b > lat && lng < ((a - x) * (lat - y)) / (b - y) + x) inside = !inside
    }
  }
  return inside
}

/** A map file is fetched once. A failed try is forgotten, so the next page asks again. */
export const mapFile = (name) => (mapFile[name] ??= fetch(`/map/${name}.json`)
  .then((r) => { if (!r.ok) throw new Error('The map could not load.'); return r.json() })
  .catch((error) => { delete mapFile[name]; throw error }))
export const districtFile = () => mapFile('districts')

function DistrictPicker({ value, onChange, id, required }) {
  const { t } = useI18n()
  const { data } = useLoad(districtFile)
  const list = data?.features.map((f) => f.properties) ?? []
  const [state, setState] = useState('')
  const shown = list.find((d) => d.id === value)?.state ?? state
  return (
    <div className="grid grid-cols-2 gap-2">
      <select id={id} className="input" value={shown} required={required} onChange={(e) => { setState(e.target.value); onChange(null) }}>
        <option value="">{t('State')}</option>
        {[...new Set(list.map((d) => d.state))].sort().map((s) => <option key={s}>{s}</option>)}
      </select>
      <select className="input" aria-label={t('District')} value={value ?? ''} required={required} disabled={!shown}
        onChange={(e) => { const d = list.find((x) => x.id === Number(e.target.value)); onChange(d?.id ?? null, d) }}>
        <option value="">{t('District')}</option>
        {list.filter((d) => d.state === shown).sort((a, b) => a.name.localeCompare(b.name)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </div>
  )
}

function MonthPicker({ value, onChange, labelledBy }) {
  const { month } = useI18n()
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-1">
      {MONTHS.map((m) => {
        const on = value.includes(m)
        return (
          <button key={m} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== m) : [...value, m].sort((a, b) => a - b))}
            className={`lit min-h-[2.75rem] min-w-[3.25rem] rounded-xl px-2.5 text-sm font-medium ${on ? 'bg-fill text-on' : 'bg-muted'}`}>{month(m)}</button>
        )
      })}
    </div>
  )
}

/** One field, described by { key, label, type, options, required, hint, wide }. */
function Field({ field, value, onChange }) {
  const { t } = useI18n()
  const id = useId()
  const [shown, setShown] = useState(false)
  const { type = 'text', options, required, hint } = field
  const common = { id, required, className: 'input', 'aria-describedby': hint ? `${id}-hint` : undefined }
  const text = (e) => onChange(e.target.value === '' ? null : e.target.value)
  if (type === 'checkbox') {
    return (
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="mt-1" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        <span>{t(field.label)}{hint && <span className="muted block">{t(hint)}</span>}</span>
      </label>
    )
  }
  return (
    <div className={field.wide || type === 'textarea' || type === 'months' ? 'sm:col-span-2' : ''}>
      <label htmlFor={type === 'months' ? undefined : id} id={`${id}-label`} className="mb-1 block text-sm font-medium">
        {t(field.label)}{required && <span aria-hidden="true"> *</span>}
      </label>
      {type === 'textarea' ? <textarea {...common} rows={3} value={value ?? ''} onChange={text} />
        : type === 'months' ? <MonthPicker value={value ?? []} onChange={onChange} labelledBy={`${id}-label`} />
        : type === 'district' ? <DistrictPicker id={id} value={value} required={required} onChange={onChange} />
        : type === 'select' ? (
          <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : field.numeric ? Number(e.target.value) : e.target.value)}>
            {!(required && value != null) && <option value="">{t('Choose…')}</option>}
            {Object.entries(options).map(([key, o]) => <option key={key} value={key}>{t(o.label)}</option>)}
          </select>
        ) : type === 'number' ? (
          <input {...common} type="number" step="any" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
        ) : type === 'phone' ? (
          <div className="flex items-stretch overflow-hidden rounded-xl border border-edge bg-background focus-within:ring-2 focus-within:ring-leaf">
            <span className="flex shrink-0 items-center gap-1.5 border-r border-border bg-muted px-3 text-sm font-medium" title={`${t('India')} (+91)`}>
              <span aria-hidden="true">🇮🇳</span>
              <span className="sr-only">{t('India')}</span>
              <span className="tabular-nums">+91</span>
            </span>
            <input
              id={id}
              required={required}
              type="tel"
              inputMode="tel"
              autoComplete={field.autoComplete}
              placeholder="98765 43210"
              aria-describedby={hint ? `${id}-hint` : undefined}
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base outline-none"
              value={(value ?? '').replace(/^\+91\s*/, '')}
              onChange={(e) => {
                const raw = e.target.value.replace(/^\+91\s*/, '').trimStart()
                onChange(raw.trim() ? `+91 ${raw.trim()}` : null)
              }}
            />
          </div>
        ) : type === 'password' ? (
          <div className="relative flex items-center">
            <input {...common} className="input pr-12" type={shown ? 'text' : 'password'} autoComplete={field.autoComplete} minLength={field.minLength} maxLength={field.maxLength} value={value ?? ''} onChange={text} />
            <button type="button" className="absolute right-2 grid h-9 w-9 place-items-center rounded-full text-muted-foreground" aria-label={t(shown ? 'Hide password' : 'Show password')} title={t(shown ? 'Hide password' : 'Show password')} onClick={() => setShown((v) => !v)}>
              <Icon name={shown ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
        ) : <input {...common} type={type} autoComplete={field.autoComplete} minLength={field.minLength} maxLength={field.maxLength} value={value ?? ''} onChange={text} />}
      {hint && <p id={`${id}-hint`} className="muted mt-1">{t(hint)}</p>}
    </div>
  )
}

/** The browser tab's name for a page about one thing. */
export function useTitle(name) {
  useEffect(() => { if (name) document.title = `${name} | AskKisan` }, [name])
}

/** within: the list these fields belong to, such as "products", so that an error names the right one. */
export function Fields({ fields, value, onChange, within }) {
  for (const f of fields) LABELS[within ? `${within}.${f.key}` : f.key] = f.label
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => <Field key={f.key} field={f} value={value[f.key]} onChange={(v, extra) => onChange({ ...value, [f.key]: v }, f.key, extra)} />)}
    </div>
  )
}
