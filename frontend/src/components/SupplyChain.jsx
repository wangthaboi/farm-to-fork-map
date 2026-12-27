import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { MODES, STOPS } from '../options'
import SmallMap from '../map/SmallMap'

export const routeMap = (stops) => ({
  markers: stops.map((s) => ({ at: [s.lat, s.lng], icon: s.kind, title: s.name })),
  lines: stops.slice(1).map((s, i) => (s.path ? { path: s.path } : { path: [[stops[i].lat, stops[i].lng], [s.lat, s.lng]], dashed: true })),
})

export default function SupplyChain({ route }) {
  const { t, number, money } = useI18n()
  const { stops } = route
  const total = (key) => (stops.slice(1).every((s) => s[key] != null) ? stops.slice(1).reduce((sum, s) => sum + s[key], 0) : null)
  const facts = (s) => [
    s.mode && t(MODES[s.mode].label),
    s.distance_km != null && `${number(s.distance_km)} ${t('km')}`,
    s.duration_min != null && `${number(s.duration_min / 60)} ${t('hours')}`,
    s.cost != null && money(s.cost),
  ].filter(Boolean).join(' · ')
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{route.name}{route.product && <span className="tag ml-2">{route.product}</span>}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <SmallMap {...routeMap(stops)} label={t('Route map: {name}', { name: route.name })} />
        <ol className="space-y-1 text-sm">
          {stops.map((s, i) => (
            <li key={i}>
              {i > 0 && (
                <p className="ml-[.95rem] border-l-2 border-dashed border-leaf/60 py-2 pl-6 text-muted-foreground">
                  {facts(s) || t('Transport details not added yet')}
                  {s.driver && <> · <Link className="link in-text" to={`/drivers/${s.driver.id}`}>{s.driver.name}</Link></>}
                </p>
              )}
              <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-forest"><Icon name={s.kind} size={17} /></span>
                <p><span className="text-muted-foreground">{t(STOPS[s.kind].label)}: </span>
                {s.profile_id ? <Link className="link in-text" to={`/profiles/${s.profile_id}`}>{s.name}</Link> : <b className="font-semibold">{s.name}</b>}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="muted">
        {total('distance_km') != null && `${t('Total')}: ${number(total('distance_km'))} ${t('km')}. `}
        {stops.slice(1).some((s) => !s.path) && t('Dashed lines are schematic, not the real road.')}
      </p>
      {route.notes && <p className="text-sm">{route.notes}</p>}
    </div>
  )
}
