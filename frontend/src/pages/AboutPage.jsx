import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'

const PARTS = [
  ['One map of the supply chain', 'Farms, groups, collection centres, cold stores, processors, markets and the roads between them, in one place.'],
  ['A market without extra steps', 'Buyers find producers by crop and place. Our team passes on every enquiry and arranges transport.'],
  ['Prices you can check', 'Every price shows its source and its date. Estimates are marked as estimates.'],
]

export default function AboutPage() {
  const { t } = useI18n()
  return (
    <div className="page max-w-4xl !space-y-14">
      <header className="space-y-5">
        <h1 className="big">{t('Farmers deserve to be found')}</h1>
        <p className="max-w-[38rem] text-xl leading-relaxed">{t('AskKisan helps farmers and their groups sell without depending on middlemen, and helps buyers see who grows what, where and when.')}</p>
      </header>
      <dl className="space-y-9">
        {PARTS.map(([title, text]) => <div key={title} className="grid gap-2 sm:grid-cols-[1fr_1.5fr] sm:gap-10"><dt className="text-xl font-semibold">{t(title)}</dt><dd className="text-lg">{t(text)}</dd></div>)}
      </dl>
      <section className="rounded-[2rem] p-7 sm:p-11" style={{ background: 'var(--field)' }}>
        <h2 className="text-2xl">{t('Where we are starting')}</h2>
        <p className="mt-3 max-w-[38rem] text-lg">{t('Darjeeling, Kalimpong, Siliguri and Sikkim come first. The map already covers all of India, and each district lights up when its first producer is published.')}</p>
        <p className="mt-6 flex flex-wrap gap-x-7 gap-y-3 text-lg"><Link className="link" to="/explore">{t('Open the map')}</Link><Link className="link" to="/account?sell=1">{t('Register as a producer')}</Link></p>
      </section>
      <section className="space-y-3">
        <h2>{t('Where the map and weather come from')}</h2>
        <p>{t('Streets: OpenStreetMap contributors, through OpenFreeMap. Hills: Mapterhorn. District borders: Local Government Directory. Weather: Open-Meteo.')}</p>
      </section>
    </div>
  )
}
