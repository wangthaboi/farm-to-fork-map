import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Loading, Notice, useAction, useLoad } from '../ui'

const EVERY_MS = 15000

/** The driver's page. It shares location only between Start and End, and only while it stays open. */
export default function TripPage() {
  const { token } = useParams()
  const { t } = useI18n()
  const { data: loaded, error } = useLoad(() => api(`/trips/${token}`), [token])
  const [changed, setChanged] = useState(null)
  const [status, setStatus] = useState({ error: '', sent: null })
  const { run, busy, error: failed } = useAction()
  const trip = changed ?? loaded
  const running = trip?.started && !trip.ended

  useEffect(() => {
    if (!running) return
    if (!navigator.geolocation) {
      setStatus({ error: 'This phone cannot share its location', sent: null })
      return
    }
    let last = 0
    let lock
    const keepAwake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => { lock = l }, () => {})
    keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      if (Date.now() - last < EVERY_MS) return
      last = Date.now()
      api(`/trips/${token}/positions`, { method: 'POST', body: { lat: coords.latitude, lng: coords.longitude } })
        .then(() => setStatus({ error: '', sent: new Date() }), (e) => setStatus((s) => ({ ...s, error: e.said ?? e.message })))
    }, () => setStatus((s) => ({ ...s, error: 'Allow location access for this page, then reload it' })), { enableHighAccuracy: true, maximumAge: 10000 })
    return () => { navigator.geolocation.clearWatch(watch); document.removeEventListener('visibilitychange', keepAwake); lock?.release() }
  }, [running, token])

  if (!trip) return <Loading error={error} />
  const go = (step) => run(async () => setChanged(await api(`/trips/${token}/${step}`, { method: 'POST' })))
  return (
    <div className="page max-w-md">
      <h1>{t('Your trip')}</h1>
      <div className="card space-y-1"><p>{trip.product}</p><p className="muted">{t('From {from} to {to}', { from: trip.from, to: trip.to || t('Place not added yet') })}</p></div>
      {trip.ended ? <p>{t('This trip has ended. Your location is no longer shared.')}</p> : (
        <>
          <p className="text-sm">{t('Your location is shared with the seller, the buyer and our team from Start until End. It is deleted after 7 days.')}</p>
          {running && <p className="rounded-xl bg-accent p-4 text-sm" aria-live="polite">{t('Sharing your location. Keep this page open.')}{status.sent && ` ${t('Last sent')}: ${status.sent.toLocaleTimeString()}`}</p>}
          <Notice error={status.error || failed} />
          <button className="btn w-full !py-4 text-lg" disabled={busy} onClick={() => go(running ? 'end' : 'start')}>{t(running ? 'End trip' : 'Start and share my location')}</button>
        </>
      )}
    </div>
  )
}
