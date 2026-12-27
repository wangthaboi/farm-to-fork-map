import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Loading, useLoad } from '../ui'

export function DriversPage() {
  const { t, number } = useI18n()
  const { data, error } = useLoad(() => api('/drivers'))
  if (!data) return <Loading error={error} />
  return (
    <div className="page">
      <h1>{t('Drivers')}</h1>
      {data.length === 0 && <p>{t('No drivers have been added yet.')}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((d) => (
          <li key={d.id} className="card space-y-1">
            <h2><Link className="link" to={`/drivers/${d.id}`}>{d.name}</Link></h2>
            <p className="text-sm">{d.vehicle_type}{d.capacity_kg != null && ` · ${number(d.capacity_kg)} ${t('kg')}`}{d.refrigerated && ` · ${t('Refrigerated')}`}</p>
            {d.areas && <p className="muted">{d.areas}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function DriverPage() {
  const { id } = useParams()
  const { t, number } = useI18n()
  const { data: d, error } = useLoad(() => api(`/drivers/${id}`), [id])
  if (!d) return <Loading error={error} />
  const facts = [['Vehicle', d.vehicle_type], ['Load capacity', d.capacity_kg != null && `${number(d.capacity_kg)} ${t('kg')}`], ['Refrigerated', t(d.refrigerated ? 'Yes' : 'No')], ['Areas served', d.areas]]
  return (
    <div className="page">
      <Link className="link" to="/drivers">{t('All drivers')}</Link>
      <h1>{d.name}</h1>
      <dl className="card grid gap-4 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{t(label)}</dt><dd className="font-medium">{value || t('Not added yet')}</dd></div>)}
      </dl>
      {d.about && <p className="whitespace-pre-line">{d.about}</p>}
      <p className="muted">{t('Our team arranges transport when you agree a deal with a producer.')}</p>
    </div>
  )
}
