import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { ROLES } from '../options'
import { Fields, Loading, Notice, useAction } from '../ui'

const { producer, business, consumer } = ROLES
const EMAIL = { key: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', wide: true }
const NEW_PASSWORD = { label: 'Password', type: 'password', required: true, minLength: 10, autoComplete: 'new-password', hint: 'At least 10 characters', wide: true }
const PERSON = [
  { key: 'name', label: 'Your name', required: true, autoComplete: 'name' },
  { key: 'organisation', label: 'Organisation', autoComplete: 'organization' },
  { key: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
]

function SignIn({ onUser }) {
  const { t } = useI18n()
  const selling = useSearchParams()[0].get('sell') === '1'
  const [joining, setJoining] = useState(selling)
  const [form, setForm] = useState(selling ? { role: 'producer' } : {})
  const { run, busy, error } = useAction()
  const submit = async (e) => {
    e.preventDefault()
    if (await run(() => api(joining ? '/register' : '/login', { method: 'POST', body: form }))) onUser()
  }
  const fields = joining
    ? [{ key: 'role', label: 'I am a', type: 'select', options: { producer, business, consumer }, required: true, wide: true }, ...PERSON, EMAIL, { ...NEW_PASSWORD, key: 'password' }]
    : [EMAIL, { key: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password', wide: true }]
  return (
    <div className="page max-w-lg">
      <h1>{t(joining ? 'Create an account' : 'Sign in')}</h1>
      <form onSubmit={submit} className="card space-y-4">
        <Fields fields={fields} value={form} onChange={setForm} />
        <Notice error={error} />
        <button className="btn w-full" disabled={busy}>{t(joining ? 'Create account' : 'Sign in')}</button>
      </form>
      <button type="button" className="link" onClick={() => setJoining(!joining)}>{t(joining ? 'I already have an account' : 'New here? Create an account')}</button>
      {!joining && <p className="muted">{t('Forgot your password? Ask our team to reset it.')}</p>}
    </div>
  )
}

function Settings({ user, onUser }) {
  const { t } = useI18n()
  const [form, setForm] = useState(user)
  const [passwords, setPasswords] = useState({})
  const details = useAction()
  const change = useAction()
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); details.run(async () => { await api('/me', { method: 'PUT', body: form }); onUser() }, 'Saved') }}>
        <h2>{t('Your details')}</h2>
        <Fields value={form} onChange={setForm} fields={[...PERSON, { key: 'email_alerts', label: 'Email me about enquiries, deals and approvals', type: 'checkbox' }, { key: 'sms_alerts', label: 'Send me SMS too', type: 'checkbox', hint: 'SMS is not running yet. Your choice is saved for when it starts.' }]} />
        <Notice error={details.error} done={details.done} />
        <button className="btn" disabled={details.busy}>{t('Save')}</button>
      </form>
      <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await change.run(() => api('/me/password', { method: 'POST', body: passwords }), 'Password changed')) setPasswords({}) }}>
        <h2>{t('Change password')}</h2>
        <Fields value={passwords} onChange={setPasswords} fields={[{ key: 'current', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password', wide: true }, { ...NEW_PASSWORD, key: 'new', label: 'New password' }]} />
        <Notice error={change.error} done={change.done} />
        <button className="btn" disabled={change.busy}>{t('Change password')}</button>
      </form>
    </div>
  )
}

export default function AccountPage({ user, onUser }) {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const next = params.get('next')
  if (user === undefined) return <Loading />
  if (!user) return <SignIn onUser={onUser} />
  // Only pages of this site: an address starting with //, or with a hidden character that a browser drops, would lead elsewhere.
  if (next && /^\/(?![/\\])[^\\\x00-\x1f]*$/.test(next)) return <Navigate to={next} replace />
  if (params.has('sell')) return <Navigate to="/dashboard?tab=listings" replace />
  return (
    <div className="page">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">{user.name}</h1><span className="tag">{t(ROLES[user.role].label)}</span>
        <button type="button" className="btn-quiet" onClick={() => api('/logout', { method: 'POST' }).then(onUser)}>{t('Sign out')}</button>
      </div>
      <p>{user.role === 'admin' ? <Link className="link" to="/admin">Go to Admin</Link> : <Link className="link" to="/dashboard">{t('Go to my dashboard')}</Link>}</p>
      <Settings key={user.id} user={user} onUser={onUser} />
    </div>
  )
}
