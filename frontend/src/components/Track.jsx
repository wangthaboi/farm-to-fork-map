import { useEffect } from 'react'
import { api } from '../api'
import { moment, useI18n } from '../i18n'
import { Notice, useLoad } from '../ui'
import SmallMap from '../map/SmallMap'

export default function Track({ dealId }) {
  const { t, date } = useI18n()
  const { data, error, reload } = useLoad(() => api(`/deals/${dealId}/trip`, { quiet: true }), [dealId])
  const over = !!data?.ended_at
  useEffect(() => {
    if (over) return
    const timer = setInterval(reload, 20000)
    return () => clearInterval(timer)
  }, [over])
  if (!data) return <Notice error={error} />
  const last = data.points.at(-1)
  return (
    <div className="space-y-2">
      <p className="text-sm" aria-live="polite">
        {data.driver && `${data.driver} · `}
        {over ? t('Trip ended') : !data.started_at ? t('The driver has not started yet') : last ? `${t('Last position')}: ${moment(last.at).toLocaleTimeString()}` : t('Waiting for the first position')}
        {over && data.ended_at && ` · ${date(data.ended_at)}`}
      </p>
      <SmallMap label={t('Live trip map')} markers={[{ at: data.origin, icon: 'harvest' }, ...(last ? [{ at: [last.lat, last.lng], icon: 'transport' }] : [])]} lines={data.points.length > 1 ? [{ path: data.points.map((p) => [p.lat, p.lng]) }] : []} />
    </div>
  )
}
