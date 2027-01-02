import { Link } from 'react-router-dom'
import { QUESTIONS } from '../../components/Assistant'
import { ListingCard, Pick } from '../../components/Market'
import { PriceTag } from '../../components/Prices'
import { Need } from '../../components/Requirements'
import { drawing } from '../../crops'
import { useI18n } from '../../i18n'
import { Icon } from '../../icons'
import { cropPath, PLACES, ROLES, sky, useCounts, useFresh, useProduce, useRoles, useToday } from '../home'
import { Crop } from './crops'

function Offer() {
  const { t } = useI18n()
  const counts = useCounts()
  return (
    <section className="offer">
      <p>{t('Discover agricultural products, connect directly with farmers and businesses, access market intelligence, and make smarter agricultural decisions through AI.')}</p>
      <div>
        <ul>
          <li><Link className="link tap" to="/producers">{t('Find Agricultural Suppliers')}</Link></li>
          <li><Link className="link tap" to="/intelligence">{t('Explore Supply Chain Intelligence')}</Link></li>
          <li><Link className="link tap" to="/assistant">Ask Kisan AI</Link></li>
        </ul>
        {counts && (
          <p className="mt-8 text-muted-foreground">
            {counts.length ? counts.join(' · ') : t('We are adding the first producers in Darjeeling, Kalimpong and Sikkim now.')}
          </p>
        )}
      </div>
    </section>
  )
}

function Today() {
  const { t, number, money, weekday } = useI18n()
  const { districts, chosen, choose, now, prices, origin, shared, noWeather } = useToday()
  const [, icon, words] = now ? sky(now.code) : []
  return (
    <section className="wrap">
      <div className="today">
        <div>
          <h2 className="big">
            {t('Today in')}{' '}
            <select value={chosen} onChange={choose} aria-label={t('District')}>
              {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </h2>
          <div aria-live="polite">
            {now ? (
              <>
                <p className="mt-9 flex items-end gap-5"><span className="temperature">{number(now.temperature, 0)}°</span><span className="pb-2 text-lg font-medium"><Icon name={icon} size={40} className="mb-1" />{t(words)}</span></p>
                <ul className="days">
                  {now.days.map((d) => (
                    <li key={d.date}><span className="font-semibold">{weekday(d.date)}</span><Icon name={sky(d.code)[1]} size={24} /><span className="sr-only">{t(sky(d.code)[2])}</span><span>{number(d.high, 0)}° <span className="text-ink/75">{number(d.low, 0)}°</span></span></li>
                  ))}
                </ul>
                <p className="mt-6 text-sm">{t('Weather')}: <a className="link in-text" href="https://open-meteo.com/" target="_blank" rel="noreferrer">{now.source}</a>, {now.at.slice(11)}</p>
              </>
            ) : <p className="mt-9 text-lg">{noWeather}</p>}
          </div>
        </div>
        <div>
          <h2 className="text-2xl">{t('Mandi prices')}</h2>
          {shared && <p className="mt-1 text-sm">{shared} <PriceTag label={prices[0].label} /></p>}
          {prices?.length ? (
            <ul className="mt-6">
              {prices.map((p) => (
                <li key={p.product} className="flex flex-wrap items-baseline gap-x-4 border-b border-forest/20 py-3.5">
                  <span className="mr-auto text-lg font-semibold">{t(p.product)}{!shared && <span className="block text-sm font-normal">{origin(p)} <PriceTag label={p.label} /></span>}</span>
                  <span className="ml-auto whitespace-nowrap text-xl font-semibold tabular-nums">{money(p.price)}<span className="text-sm font-medium"> / {t(p.unit)}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-5 max-w-sm text-lg">{t('No mandi price has been recorded here yet. We show a price only with its source and date.')}</p>}
          <p className="mt-7"><Link className="link tap text-lg" to="/prices">{t('See all prices')}</Link></p>
        </div>
      </div>
    </section>
  )
}

function Shelf() {
  const { t } = useI18n()
  const { shown, row, arrows, pick } = useProduce()
  return (
    <section className="wrap py-20 sm:py-28">
      <div className="shelf-head"><h2 className="big">{t('What do you want to buy?')}</h2><Pick {...pick} />{arrows.before}{arrows.after}</div>
      <ul {...row} className="shelf sideways" data-few={shown.length < 7}>
        {shown.map(({ name }) => <li key={name}><Link to={cropPath(name)}><Crop name={drawing(name)} />{t(name)}</Link></li>)}
      </ul>
    </section>
  )
}

/** Real listings and requirements. Each part shows only when there is something in it. */
function Fresh() {
  const { t } = useI18n()
  const { shown, needs } = useFresh()
  return (
    <>
      {shown.length > 0 && (
        <section className="wrap pb-20 sm:pb-28">
          <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className="big">{t('For sale now')}</h2><Link className="link tap text-lg" to="/market">{t('See everything for sale')}</Link></div>
          <ul className="produce-grid mt-10">{shown.map((x) => <li key={x.id}><ListingCard item={x} /></li>)}</ul>
        </section>
      )}
      {needs.length > 0 && (
        <section className="wrap grid gap-x-20 gap-y-8 pb-20 sm:pb-28 lg:grid-cols-[1fr_1.6fr]">
          <div><h2 className="big">{t('What buyers need')}</h2><p className="mt-4 max-w-sm text-lg">{t('Do you grow one of these? Send a quote.')}</p><p className="mt-5"><Link className="link tap text-lg" to="/requirements">{t('See everything buyers need')}</Link></p></div>
          <ul className="needs">{needs.map((x) => <Need key={x.id} item={x} />)}</ul>
        </section>
      )}
    </>
  )
}

function How() {
  const { t } = useI18n()
  const { keys, role, setRole, tabs, move } = useRoles()
  return (
    <section className="how">
      <div className="wrap relative py-20 sm:py-28">
        <h2 className="big">{t('How it works')}</h2>
        <div className="roles" role="tablist" aria-label={t('How it works')} ref={tabs} onKeyDown={move}>
          {keys.map((key) => <button key={key} type="button" role="tab" id={`role-${key}`} aria-controls="steps" aria-selected={role === key} tabIndex={role === key ? 0 : -1} onClick={() => setRole(key)}>{t(ROLES[key][0])}</button>)}
        </div>
        <ol className="steps" id="steps" role="tabpanel" aria-labelledby={`role-${role}`}>
          {ROLES[role][1].map(([title, text]) => <li key={title}><b>{t(title)}</b>{t(text)}</li>)}
        </ol>
      </div>
    </section>
  )
}

function Kisan() {
  const { t } = useI18n()
  return (
    <section className="wrap grid gap-x-20 gap-y-8 pt-20 sm:pt-28 lg:grid-cols-[1fr_1.35fr]">
      <div><h2 className="big">Ask Kisan AI</h2><p className="mt-4 max-w-sm text-lg">{t('It looks through the producers, buyers and prices on this site, and answers in your language.')}</p></div>
      <ul className="ask-list">{QUESTIONS.slice(0, 4).map((q) => <li key={q}><Link to={`/assistant?q=${encodeURIComponent(t(q))}`}>{t(q)}</Link></li>)}</ul>
    </section>
  )
}

function Places() {
  const { t } = useI18n()
  return (
    <section className="wrap py-20 sm:py-28">
      <h2 className="text-2xl">{t('Start with a place')}</h2>
      <ul className="places">
        {PLACES.map((name) => <li key={name}><Link to={`/explore?q=${encodeURIComponent(name)}`}>{t(name)}</Link></li>)}
      </ul>
    </section>
  )
}

function Between() {
  const { t } = useI18n()
  return (
    <section className="wrap pb-20 sm:pb-28">
      <h2 className="big max-w-[17em]">{t('Your phone number stays private')}</h2>
      <p className="mt-4 max-w-[38rem] text-lg">{t('Buyers and producers never see each other’s phone or email. Every enquiry, offer and reply goes through our team.')}</p>
      <div className="between">
        <div>{t('Buyer')}</div><span aria-hidden="true" />
        <div className="team">AskKisan<small>{t('Checks, passes on and arranges transport')}</small></div><span aria-hidden="true" />
        <div>{t('Producer')}</div>
      </div>
    </section>
  )
}

function Sell() {
  const { t } = useI18n()
  return (
    <section className="wrap">
      <div className="sell-panel">
        <div>
          <h2 className="big">{t('Sell Your Produce')}</h2>
          <p className="mt-4 max-w-md text-lg">{t('Join in English, Nepali, Hindi or Bengali. Our team checks every producer before they appear.')}</p>
          <Link className="btn mt-7" to="/dashboard?tab=profiles">{t('Register as a producer')}</Link>
        </div>
        <div className="sell-crops" aria-hidden="true"><Crop name="ginger" /><Crop name="orange" /><Crop name="vegetables" /></div>
      </div>
    </section>
  )
}

export const Below = () => <><Offer /><Today /><Shelf /><Fresh /><How /><Kisan /><Places /><Between /><Sell /></>
