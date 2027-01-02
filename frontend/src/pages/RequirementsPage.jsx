import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { MarketTabs, Pick } from '../components/Market'
import { Need, NeedForProducer } from '../components/Requirements'
import { signInPath, useKept } from '../drafts'
import { useI18n } from '../i18n'
import { FREQUENCY, UNITS } from '../options'
import { withParam } from '../search'
import { Fields, Notice, useAction, useLoad } from '../ui'

export default function RequirementsPage({ user }) {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const sells = user?.role === 'producer'
  const { data, error, reload } = useLoad(async () => {
    const [open, demand, profiles] = await Promise.all([api('/requirements'), sells ? api('/my/demand') : [], sells ? api('/my/profiles') : []])
    const mine = new Map(demand.map((x) => [x.id, x]))
    // Requests sent only to this producer are not in the public list.
    return { list: [...demand.filter((x) => x.invited_only), ...open.map((x) => mine.get(x.id) ?? x)], profiles: profiles.filter((p) => p.status === 'published') }
  }, [sells])
  const crop = params.get('crop') ?? ''
  const list = data?.list ?? []
  const shown = list.filter((x) => !crop || (x.crop ?? x.product) === crop)
  const crops = [...new Set([...list.map((x) => x.crop ?? x.product), ...(crop && list.length ? [crop] : [])])].sort()
  return (
    <div className="page">
      <MarketTabs />
      <div className="flex flex-wrap items-center gap-5">
        <h1 className="mr-auto">{t('What buyers need')}</h1>
        {!sells && <Link className="btn" to="/requirements/new">{t('Post what you need')}</Link>}
      </div>
      {crops.length > 1 && <Pick label="Product" all="All products" value={crop} options={crops.map((x) => [x, t(x)])} onChange={(v) => setParams(withParam(params, 'crop', v), { replace: true })} />}
      <Notice error={error} />
      {data && shown.length === 0 && (
        <section className="empty">
          <div>
            <h2>{t('No open requirements right now')}</h2>
            <p className="mt-2 max-w-md">{t('When a buyer posts what they need and our team approves it, it appears here.')}</p>
            <p className="mt-5"><Link className="link" to={sells ? '/dashboard?tab=listings' : '/requirements/new'}>{t(sells ? 'List your produce so buyers find you' : 'Post what you need')}</Link></p>
          </div>
        </section>
      )}
      {sells && data && data.profiles.length === 0 && shown.length > 0 && <p className="rounded-2xl bg-accent px-5 py-4 font-medium">{t('You can send quotes once your profile is approved.')} <Link className="link in-text" to="/dashboard?tab=profiles">{t('My profiles')}</Link></p>}
      <ul className="needs">
        {shown.map((x) => (sells && data.profiles.length
          ? <NeedForProducer key={x.id} item={x} profiles={data.profiles} onChange={reload} />
          : <Need key={x.id} item={x}>{!user && <Link className="link tap mt-2 inline-block" to={signInPath('/requirements', '&sell=1')}>{t('Sign in to send a quote')}</Link>}</Need>))}
      </ul>
    </div>
  )
}

export function NewRequirement({ user }) {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const ids = (params.get('ask') ?? '').split(',').map(Number).filter(Boolean)
  const { data: producers } = useLoad(() => (ids.length ? api('/profiles') : Promise.resolve([])), [params.get('ask')])
  const invited = (producers ?? []).filter((p) => ids.includes(p.id))
  return (
    <div className="page max-w-2xl">
      <h1>{t(ids.length ? 'Ask for quotes' : 'Post what you need')}</h1>
      <p className="max-w-[60ch] text-lg">{t(ids.length ? 'Only the producers below see this. You compare their quotes in your dashboard.' : 'Producers who grow it see your request and send quotes. Our team checks everything and your phone number stays private.')}</p>
      {invited.length > 0 && <ul className="flex flex-wrap gap-2">{invited.map((p) => <li key={p.id} className="tag flex items-center gap-2 !text-sm">{p.name}<button type="button" className="lit rounded-full px-1 font-bold" aria-label={t('Remove {name}', { name: p.name })} onClick={() => setParams(withParam(params, 'ask', ids.filter((x) => x !== p.id).join(',')), { replace: true })}>×</button></li>)}</ul>}
      {!user ? <p><Link className="btn" to={signInPath(`/requirements/new?${params}`)}>{t('Sign in to continue')}</Link></p> : <RequirementForm user={user} ids={ids} params={params} />}
    </div>
  )
}

function RequirementForm({ user, ids, params }) {
  const { t } = useI18n()
  const go = useNavigate()
  const [form, setForm] = useKept('requirement', { product: params.get('crop'), quantity: Number(params.get('kg')) || null, unit: 'kg', frequency: 'once' })
  const { run, busy, error } = useAction()
  const send = async (e) => {
    e.preventDefault()
    if (await run(() => api('/requirements', { method: 'POST', body: { ...form, invite: ids } }))) go('/dashboard?tab=requirements')
  }
  return (
    <form onSubmit={send} className="card space-y-5">
      <Fields value={form} onChange={setForm} fields={[
        { key: 'product', label: 'Product', required: true, wide: true, hint: 'For example: Large cardamom' },
        { key: 'quantity', label: 'Quantity', type: 'number', required: true },
        { key: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
        { key: 'target_price', label: 'Price you want to pay (₹ per unit)', type: 'number' },
        { key: 'needed_by', label: 'Needed by', type: 'date' },
        { key: 'frequency', label: 'How often', type: 'select', options: FREQUENCY, required: true },
        { key: 'delivery_place', label: 'Deliver to', hint: 'Town or village' },
        { key: 'quality', label: 'Quality you need', type: 'textarea', hint: 'Size, grade, moisture, packing' },
        { key: 'details', label: 'Anything else', type: 'textarea' },
      ]} />
      <Notice error={error} />
      <button className="btn" disabled={busy}>{t('Send to our team')}</button>
      <p className="muted">{t(user.role === 'consumer' ? 'Producers see your town and what you need, not your name.' : 'Producers see your organisation, town and what you need. Never your phone or email.')}</p>
    </form>
  )
}
