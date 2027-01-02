import { lazy, Suspense, useEffect, useState } from 'react'
import { preload } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useSideways } from '../components/Sideways'
import { Crop, drawing } from '../crops'
import { PRODUCE } from '../data/crops'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { part } from '../look'
import { pathFor } from '../search'

const Below = part((design) => design.Below)

// The map engine is the heaviest file on the site. The words, the search and a soft picture of the hills never wait for it.
const LiveMap = lazy(() => import('../map/LiveMap'))
const ChainOnMap = lazy(() => import('../map/ChainOnMap'))
const Soft = <div className="live-map opening-map"><div className="poster" /></div>

const WIDE = '(min-width: 1024px)'
const START = { center: [88.36, 27.0], zoom: 9.1, pitch: 60, bearing: -8 }
// Where the route may sit on the map: beside the words on a wide screen, under them on a phone.
const ROOM = (box, { camera = [67, -8] }) => (window.matchMedia(WIDE).matches
  // Keep the route clear of the search bar, whatever the width.
  ? { left: document.querySelector('.opening .search').getBoundingClientRect().right + 40, right: box.clientWidth < 1280 ? 190 : 250, top: 215, bottom: 200, pitch: camera[0], bearing: camera[1], zoom: camera[2] ?? 0.7 }
  : { left: 70, right: 130, top: 60, bottom: 244, pitch: 46, bearing: 0, zoom: 0.1 })

function useSearch() {
  const go = useNavigate()
  return async (text) => {
    const q = text.trim()
    if (!q) return go('/market')
    go(pathFor(await api(`/understand?q=${encodeURIComponent(q)}`).catch(() => null), q))
  }
}

function Opening() {
  preload('/art/hills.webp', { as: 'image' })
  const { t, number } = useI18n()
  const [chosen, setChosen] = useState(PRODUCE[0])
  const { chain } = chosen
  const [row, arrows] = useSideways()
  const [text, setText] = useState('')
  const search = useSearch()
  return (
    <section className="opening">
      <div className="opening-words">
        <h1>{t('Connecting Farmers to Markets.')}</h1>
        <p className="opening-second">{t('Making Agricultural Supply Chains Smarter.')}</p>
        <form role="search" className="search w-full" onSubmit={(e) => { e.preventDefault(); search(text) }}>
          <Icon name="search" className="hidden text-forest sm:block" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} aria-label={t('What agricultural product, supplier, buyer or market are you looking for?')} placeholder={t('What are you looking for?')} />
          <button className="btn" aria-label={t('Explore Marketplace')}><Icon name="search" className="sm:hidden" /><span className="hidden sm:inline">{t('Explore Marketplace')}</span></button>
        </form>
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 sm:mt-5"><Link className="btn !px-4 sm:!hidden" to="/market">{t('Explore Marketplace')}</Link><Link className="link sm:text-lg" to="/dashboard?tab=listings">{t('Sell Your Produce')}</Link></p>
      </div>
      <Suspense fallback={Soft}><LiveMap className="opening-map" label={t('3D map of the Darjeeling and Kalimpong hills with an example route from farm to market')} view={START} tools={['zoom', 'turn', '3d']} turntable>
        <Suspense><ChainOnMap chain={chain} room={ROOM} /></Suspense>
      </LiveMap></Suspense>
      <div className="crop-dock" role="group" aria-label={t('Example routes from farm to market')}>
        <p>{t('Example routes on real roads, not real traders. Drag to turn the hills.')}</p>
        <ol className="dock-stops">{chain.stops.map(([what], i) => <li key={what}><b>{number(i + 1)}</b>{t(what)}{i > 0 && <span className="max-sm:hidden">, {number(chain.km[i - 1])} {t('km')}</span>}</li>)}</ol>
        <div className="dock-bar">
          {arrows.before}
          <div {...row} className="dock-row sideways">
            {PRODUCE.map((p) => <button key={p.name} type="button" aria-pressed={chosen === p} onClick={() => setChosen(p)}><Crop name={drawing(p.name)} />{t(p.name)}</button>)}
          </div>
          {arrows.after}
        </div>
      </div>
    </section>
  )
}

export default function HomePage() {
  const { t } = useI18n()
  useEffect(() => { document.title = `AskKisan: ${t('Connecting Farmers to Markets.')}` }, [t])
  return <><Opening /><Below /></>
}
