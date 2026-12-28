import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { ROLES } from '../options'
import { Fields, Loading, Notice, SignOutButton, useAction } from '../ui'

const { producer, business, consumer } = ROLES
const RECAPTCHA_SITE_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY || '').trim()
const HAS_RECAPTCHA = !!RECAPTCHA_SITE_KEY && !RECAPTCHA_SITE_KEY.includes('<') && !RECAPTCHA_SITE_KEY.includes('>')

const EMAIL = { key: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', wide: true }
const PASSWORD_RULES = [
  ['At least 8 characters', (v) => v.length >= 8],
  ['One uppercase letter', (v) => /[A-Z]/.test(v)],
  ['One lowercase letter', (v) => /[a-z]/.test(v)],
  ['One number', (v) => /\d/.test(v)],
  ['One special character', (v) => /[^A-Za-z0-9\s]/.test(v)],
]
const PERSON = [
  { key: 'name', label: 'Your name', required: true, autoComplete: 'name' },
  { key: 'organisation', label: 'Organisation', autoComplete: 'organization' },
  { key: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
]
const REGISTER_PERSON = [
  { key: 'first_name', label: 'First name', required: true, autoComplete: 'given-name', maxLength: 40 },
  { key: 'middle_name', label: 'Middle name', autoComplete: 'additional-name', maxLength: 40 },
  { key: 'last_name', label: 'Last name', required: true, autoComplete: 'family-name', maxLength: 40 },
  { key: 'organisation', label: 'Organisation', autoComplete: 'organization', maxLength: 160 },
  { key: 'phone', label: 'Phone', type: 'phone', required: true, autoComplete: 'tel-national', wide: true },
]

function RecaptchaWidget({ onToken }) {
  const boxRef = useRef(null)
  const widgetIdRef = useRef(null)

  useEffect(() => {
    if (!HAS_RECAPTCHA) return
    let active = true
    const render = () => {
      if (!active || !boxRef.current || !window.grecaptcha?.render || widgetIdRef.current !== null) return
      widgetIdRef.current = window.grecaptcha.render(boxRef.current, {
        sitekey: RECAPTCHA_SITE_KEY,
        callback: (token) => onToken(token),
        'expired-callback': () => onToken(null),
        'error-callback': () => onToken(null),
      })
    }
    if (window.grecaptcha?.render) {
      render()
    } else {
      window.__askKisanRecaptchaReady = render
      if (!document.getElementById('recaptcha-script')) {
        const script = document.createElement('script')
        script.id = 'recaptcha-script'
        script.src = 'https://www.google.com/recaptcha/api.js?onload=__askKisanRecaptchaReady&render=explicit'
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
    }
    return () => { active = false }
  }, [])

  return HAS_RECAPTCHA ? <div ref={boxRef} className="my-2" /> : null
}

function PasswordChecklist({ value }) {
  const { t } = useI18n()
  const text = value || ''
  return (
    <ul className="space-y-1 text-xs" aria-label={t('Password requirements')}>
      {PASSWORD_RULES.map(([label, test]) => {
        const ok = test(text)
        return (
          <li key={label} className={`flex items-center gap-1.5 ${ok ? 'text-forest' : 'text-muted-foreground'}`}>
            <Icon name={ok ? 'check' : 'minus'} size={14} />
            <span>{t(label)}</span>
          </li>
        )
      })}
    </ul>
  )
}

function SignIn({ onUser }) {
  const { t } = useI18n()
  const selling = useSearchParams()[0].get('sell') === '1'
  const [mode, setMode] = useState(selling ? 'register' : 'login')
  const [form, setForm] = useState(selling ? { role: 'producer' } : {})
  const [recaptchaToken, setRecaptchaToken] = useState(null)
  const [localError, setLocalError] = useState('')
  const { run, busy, error, done } = useAction()
  const joining = mode === 'register'
  const forgot = mode === 'forgot'
  const verify = mode === 'verify'
  const password = form.password || ''
  const confirmPassword = form.confirm_password || ''
  const passwordStrong = PASSWORD_RULES.every(([, test]) => test(password))
  const passwordsMatch = password === confirmPassword

  const submit = async (e) => {
    e.preventDefault()
    setLocalError('')
    if (forgot) {
      await run(() => api('/forgot-password', { method: 'POST', body: { email: form.email } }), 'If an account exists for that email, we sent a password reset link.')
      return
    }
    if (joining) {
      if (!passwordStrong) return setLocalError('Please meet all password requirements.')
      if (!passwordsMatch) return setLocalError('Passwords do not match.')
      if (HAS_RECAPTCHA && !recaptchaToken) return setLocalError('Please complete the reCAPTCHA check.')
      const body = { ...form, recaptcha_token: recaptchaToken }
      const result = await run(() => api('/register', { method: 'POST', body }))
      if (!result) return
      if (result.verification_required) {
        setMode('verify')
        return
      }
      onUser()
      return
    }
    if (await run(() => api('/login', { method: 'POST', body: form }))) onUser()
  }

  if (verify) {
    return (
      <div className="page max-w-lg">
        <h1>{t('Check your email')}</h1>
        <div className="card space-y-4">
          <p>{t('We sent a verification link to your email address. Click the link in the email to verify your account, then sign in.')}</p>
          {form.email && <p className="font-medium break-all">{form.email}</p>}
          <button type="button" className="btn w-full" onClick={() => setMode('login')}>{t('Go to sign in')}</button>
        </div>
      </div>
    )
  }

  const fields = forgot
    ? [EMAIL]
    : joining
      ? [
          { key: 'role', label: 'I am a', type: 'select', options: { producer, business, consumer }, required: true, wide: true },
          ...REGISTER_PERSON,
          EMAIL,
          { key: 'password', label: 'Password', type: 'password', required: true, minLength: 8, maxLength: 128, autoComplete: 'new-password', wide: true },
          { key: 'confirm_password', label: 'Re-enter password', type: 'password', required: true, minLength: 8, maxLength: 128, autoComplete: 'new-password', wide: true },
        ]
      : [EMAIL, { key: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password', wide: true }]

  return (
    <div className="page max-w-lg">
      <h1>{t(forgot ? 'Reset password' : joining ? 'Create an account' : 'Sign in')}</h1>
      <form onSubmit={submit} className="card space-y-4">
        <Fields fields={fields} value={form} onChange={setForm} />
        {joining && <PasswordChecklist value={password} />}
        {joining && confirmPassword && !passwordsMatch && (
          <p className="text-sm font-medium text-bad">{t('Passwords do not match.')}</p>
        )}
        {joining && <RecaptchaWidget onToken={setRecaptchaToken} />}
        <Notice error={localError || error} done={done} />
        <button className="btn w-full" disabled={busy}>{t(forgot ? 'Send reset link' : joining ? 'Create account' : 'Sign in')}</button>
      </form>
      <div className="flex flex-wrap gap-4">
        {!forgot && <button type="button" className="link" onClick={() => { setLocalError(''); setMode(joining ? 'login' : 'register') }}>{t(joining ? 'I already have an account' : 'New here? Create an account')}</button>}
        <button type="button" className="link" onClick={() => { setLocalError(''); setMode(forgot ? 'login' : 'forgot') }}>{t(forgot ? 'Back to sign in' : 'Forgot your password?')}</button>
      </div>
    </div>
  )
}

function Settings({ user, onUser }) {
  const { t } = useI18n()
  const [form, setForm] = useState(user)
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
      <div className="card space-y-4">
        <h2>{t('Reset password')}</h2>
        <p className="muted">{t('We will email a password reset link to your account email address.')}</p>
        <Notice error={change.error} done={change.done} />
        <button type="button" className="btn-quiet" disabled={change.busy} onClick={() => change.run(() => api('/forgot-password', { method: 'POST', body: { email: user.email } }), 'Reset email sent. Check your inbox.')}>{t('Send reset link')}</button>
      </div>
    </div>
  )
}

export function LogoutPage({ onUser }) {
  const { t } = useI18n()
  const [done, setDone] = useState(false)
  useEffect(() => {
    let active = true
    api('/logout', { method: 'POST' })
      .catch(() => {})
      .finally(() => {
        onUser()
        if (active) setDone(true)
      })
    return () => { active = false }
  }, [])
  return done ? <Navigate to="/account" replace /> : <div className="page"><p className="muted">{t('Signing out…')}</p></div>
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
        <SignOutButton onUser={onUser} />
      </div>
      <p>{user.role === 'admin' ? <Link className="link" to="/admin">Go to Admin</Link> : <Link className="link" to="/dashboard">{t('Go to my dashboard')}</Link>}</p>
      <Settings key={user.id} user={user} onUser={onUser} />
    </div>
  )
}
