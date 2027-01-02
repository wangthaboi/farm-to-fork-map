import { Link } from 'react-router-dom'
import { QUESTIONS } from '../../components/Assistant'
import { ListingCard, Pick } from '../../components/Market'
import { PriceTag } from '../../components/Prices'
import { Need } from '../../components/Requirements'
import { drawing } from '../../crops'
import { useI18n } from '../../i18n'
import { Icon } from '../../icons'
import { cropPath, PLACES, ROLES, sky, useCounts, useFresh, useProduce, useRoles, useToday } from '../home'
import { Crop, Drawing } from './crops'

// Class names start with n- (notebook), so no rule of the green design reaches them.

function Offer() {
  const { t } = useI18n()
  const counts = useCounts()
  return (
    <section className="n-sec n-offer">
      <div className="n-cols">
        <p className="n-cell n-lede">{t('Discover agricultural products, connect directly with farmers and businesses, access market intelligence, and make smarter agricultural decisions through AI.')}</p>
        <div className="n-cell n-side">
          <ul>
            <li><Link className="link tap" to="/producers">{t('Find Agricultural Suppliers')}</Link></li>
            <li><Link className="link tap" to="/intelligence">{t('Explore Supply Chain Intelligence')}</Link></li>
            <li><Link className="link tap" to="/assistant">Ask Kisan AI</Link></li>
          </ul>
          {counts && <p>{counts.length ? counts.map((x, i) => <span key={x}>{x}{i < counts.length - 1 && ' · '}</span>) : t('We are adding the first producers in Darjeeling, Kalimpong and Sikkim now.')}</p>}
        </div>
      </div>
    </section>
  )
}

function Today() {
  const { t, number, money, weekday } = useI18n()
  const { districts, chosen, choose, now, prices, origin, shared, noWeather } = useToday()
  const [, icon, words] = now ? sky(now.code) : []
  return (
    <section className="n-sec n-today">
      <div className="n-cols">
        <div className="n-cell n-now">
          <h2 className="big">
            {t('Today in')}{' '}
            <select value={chosen} onChange={choose} aria-label={t('District')}>{districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          </h2>
          <div aria-live="polite">
            {now ? (
              <>
                <p className="n-temp"><b>{number(now.temperature, 0)}°</b><span><Icon name={icon} size={40} />{t(words)}</span></p>
                <ul className="n-days">
                  {now.days.map((d) => (
                    <li key={d.date}><b>{weekday(d.date)}</b><Icon name={sky(d.code)[1]} size={24} /><span className="sr-only">{t(sky(d.code)[2])}</span><span>{number(d.high, 0)}° <span className="n-quiet">{number(d.low, 0)}°</span></span></li>
                  ))}
                </ul>
                <p className="muted">{t('Weather')}: <a className="link in-text" href="https://open-meteo.com/" target="_blank" rel="noreferrer">{now.source}</a>, {now.at.slice(11)}</p>
              </>
            ) : <p className="n-say">{noWeather}</p>}
          </div>
        </div>
        <div className="n-cell n-prices">
          <h2>{t('Mandi prices')}</h2>
          {shared && <p className="muted">{shared} <PriceTag label={prices[0].label} /></p>}
          {prices?.length ? (
            <ul>
              {prices.map((p) => (
                <li key={p.product}><span>{t(p.product)}{!shared && <small>{origin(p)} <PriceTag label={p.label} /></small>}</span><b>{money(p.price)}<small> / {t(p.unit)}</small></b></li>
              ))}
            </ul>
          ) : <p className="n-say">{t('No mandi price has been recorded here yet. We show a price only with its source and date.')}</p>}
          <Link className="link tap" to="/prices">{t('See all prices')}</Link>
        </div>
      </div>
    </section>
  )
}

function Shelf() {
  const { t } = useI18n()
  const { shown, row, arrows, pick } = useProduce()
  return (
    <section className="n-sec">
      <div className="n-cols n-spread">
        <div className="shelf-head"><h2 className="big">{t('What do you want to buy?')}</h2><Pick {...pick} />{arrows.before}{arrows.after}</div>
        <ul {...row} className="sideways">{shown.map(({ name }) => <li key={name}><Link to={cropPath(name)}><Crop name={drawing(name)} big /><b>{t(name)}</b></Link></li>)}</ul>
      </div>
    </section>
  )
}

/** Real listings and requirements. Each part shows only when there is something in it. */
function Fresh() {
  const { t } = useI18n()
  const { shown, needs } = useFresh()
  // Two farms selling cardamom side by side: the second one shows the pod cut open.
  const second = shown.findIndex((x, i) => x.crop === 'Large cardamom' && shown.findIndex((y) => y.crop === x.crop) < i)
  return (
    <>
      {shown.length > 0 && (
        <section className="n-sec">
          <div className="n-cols n-shop">
            <div className="n-row"><h2 className="big">{t('For sale now')}</h2><Link className="link tap" to="/market">{t('See everything for sale')}</Link></div>
            <ul data-count={shown.length}>{shown.map((x, i) => <li key={x.id}><ListingCard item={i === second ? { ...x, art: 'cardamom-cut' } : x} /></li>)}</ul>
          </div>
        </section>
      )}
      {needs.length > 0 && (
        <section className="n-sec n-wants">
          <div className="n-cols">
            <div className="n-cell"><h2 className="big">{t('What buyers need')}</h2><p className="n-say">{t('Do you grow one of these? Send a quote.')}</p><Link className="link tap" to="/requirements">{t('See everything buyers need')}</Link></div>
            <ul className="n-cell needs">{needs.map((x) => <Need key={x.id} item={x} />)}</ul>
          </div>
        </section>
      )}
    </>
  )
}

function How() {
  const { t } = useI18n()
  const { keys, role, setRole, tabs, move } = useRoles()
  return (
    <section className="n-sec n-how">
      <div className="n-cols">
        <div className="n-cell">
          <h2 className="big">{t('How it works')}</h2>
          <div className="n-tabs" role="tablist" aria-label={t('How it works')} ref={tabs} onKeyDown={move}>
            {keys.map((key) => <button key={key} type="button" role="tab" id={`role-${key}`} aria-controls="steps" aria-selected={role === key} tabIndex={role === key ? 0 : -1} onClick={() => setRole(key)}>{t(ROLES[key][0])}</button>)}
          </div>
        </div>
        <ol className="n-cell n-steps" id="steps" role="tabpanel" aria-labelledby={`role-${role}`}>
          {ROLES[role][1].map(([title, text], i) => <li key={title}><Drawing name={`paper/step-${i + 1}`} fallback="(min-width: 640px) 22rem, 17rem" /><b>{t(title)}</b><p>{t(text)}</p></li>)}
        </ol>
      </div>
    </section>
  )
}

function Kisan() {
  const { t } = useI18n()
  return (
    <section className="n-sec n-kisan">
      <div className="n-cols">
        <div className="n-cell">
          <h2 className="big">Ask Kisan AI</h2>
          <p className="n-say">{t('It looks through the producers, buyers and prices on this site, and answers in your language.')}</p>
          <ul>{QUESTIONS.slice(0, 4).map((q) => <li key={q}><Link to={`/assistant?q=${encodeURIComponent(t(q))}`}>{t(q)}</Link></li>)}</ul>
        </div>
      </div>
    </section>
  )
}

function Places() {
  const { t } = useI18n()
  return (
    <section className="n-sec">
      <div className="n-cols">
        <div className="n-cell n-places">
          <h2>{t('Start with a place')}</h2>
          <ul>{PLACES.map((name) => <li key={name}><Link to={`/explore?q=${encodeURIComponent(name)}`}>{t(name)}</Link></li>)}</ul>
        </div>
      </div>
    </section>
  )
}

function Between() {
  const { t } = useI18n()
  return (
    <section className="n-sec n-private">
      <div className="n-cols">
        <div className="n-cell">
          <h2 className="big">{t('Your phone number stays private')}</h2>
          <p className="n-say">{t('Buyers and producers never see each other’s phone or email. Every enquiry, offer and reply goes through our team.')}</p>
        </div>
        <div className="n-wire">
          <picture><source media="(min-width: 640px)" srcSet="/art/paper/privacy-1100.webp 1100w, /art/paper/privacy-1800.webp 1800w" sizes="(min-width: 1024px) 80vw, 95vw" width="1100" height="256" /><img src="/art/paper/privacy-phone-900.webp" width="390" height="172" alt="" loading="lazy" decoding="async" /></picture>
          <ul><li><b>{t('Buyer')}</b></li><li><b>AskKisan</b><span>{t('Checks, passes on and arranges transport')}</span></li><li><b>{t('Producer')}</b></li></ul>
        </div>
      </div>
    </section>
  )
}

function Sell() {
  const { t } = useI18n()
  return (
    <section className="n-sec n-sell">
      <div className="n-cols">
        <div className="n-cell">
          <h2 className="big">{t('Sell Your Produce')}</h2>
          <p className="n-say">{t('Join in English, Nepali, Hindi or Bengali. Our team checks every producer before they appear.')}</p>
          <Link className="btn" to="/dashboard?tab=profiles">{t('Register as a producer')}</Link>
        </div>
        <div className="n-pile" aria-hidden="true"><Crop name="ginger" big /><Crop name="orange" big /></div>
      </div>
    </section>
  )
}

export const Below = () => <><Offer /><Today /><Shelf /><Fresh /><How /><Kisan /><Places /><Between /><Sell /></>
