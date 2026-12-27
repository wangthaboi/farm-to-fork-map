import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { LEVELS, TYPES } from '../options'
import { Picture, Price, Verified } from './Market'
import { PriceTag } from './Prices'
import { districtFile, inDistrict } from '../ui'

export const QUESTIONS = [
  'Find large cardamom producers in Darjeeling', 'I want to purchase 500 kg of ginger', 'Find orange farmers in Kalimpong',
  'What is the current market price of large cardamom?', 'Which businesses purchase fresh ginger?',
]
const HERE = 'What can I do on this page?'
// What each page is for. Said by the page itself, so it is always right and needs no AI.
const HELP = [
  ['/explore', 'Zoom in to see roads, villages and producers. Choose a pin to see who is there. The filters show one crop, district or kind of business.'],
  ['/market/', 'Check the amount, grade and place, then send the quantity you want. Our team agrees the deal with the producer and arranges transport.'],
  ['/market', 'Choose a crop or a place, then open a listing to send an enquiry. Every listing was approved by our team before it appeared.'],
  ['/requirements', 'These are amounts that buyers need now. If you grow one of them, sign in as a producer and send a quote.'],
  ['/producers', 'These are the farmers and groups on the map. You can ask several of them for a quote at once.'],
  ['/buyers', 'These are businesses that buy, process or move produce. Open one to see what it handles and where it is.'],
  ['/intelligence', 'Open a crop to see who grows it, who handles it, how the price rises on the way and which links are missing.'],
  ['/prices', 'Choose a crop. Every price has a date and a label. Only “Latest mandi price” was reported in the past 7 days.'],
  ['/dashboard', 'Your listings, enquiries and orders are here. A new listing appears on the site after our team approves it.'],
]
const helpFor = (path) => HELP.find(([start]) => path.startsWith(start))?.[1]

const startersFor = (path) => [
  ...(helpFor(path) ? [HERE] : []),
  ...(/^\/market\/\d/.test(path) ? ['Compare this with similar produce'] : []),
  ...(path.startsWith('/dashboard') ? ['I want to sell 200 kg of ginger at ₹45'] : []),
  ...QUESTIONS,
].slice(0, 5)

/** Resolve the visitor's district name in-browser from the bundled district map. Never uses external geocoding. */
async function resolveDistrict() {
  if (!navigator.geolocation) return null
  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, maximumAge: 300000 })
    })
    const { latitude, longitude } = pos.coords ?? {}
    if (latitude == null || longitude == null) return null
    const file = await districtFile()
    const match = file?.features?.find((f) => f?.geometry && inDistrict(file, f.properties.id, latitude, longitude))
    if (!match?.properties) return null
    const { name, state } = match.properties
    return name && state ? `${name}, ${state}` : name || null
  } catch {
    return null
  }
}

/** The conversation. It lives as long as the site is open and is not stored anywhere. */
export function useTalk() {
  const { t, lang } = useI18n()
  const { pathname, search } = useLocation()
  const [talk, setTalk] = useState([])
  const [busy, setBusy] = useState(false)
  const sessionRef = useRef(null)
  const locationRef = useRef(null)
  const declinedRef = useRef(false)
  const busyRef = useRef(false)
  const epochRef = useRef(0)

  const markLocationHandled = (pendingQuestion) => setTalk((all) => {
    const idx = all.findLastIndex((x) => (x.result?.needs_location || x.result?.why === 'location') && !x.locationHandled && (!pendingQuestion || x.question === pendingQuestion))
    return idx === -1 ? all : all.map((x, i) => (i === idx ? { ...x, locationHandled: true } : x))
  })

  const send = async (question, opts = {}) => {
    const epoch = epochRef.current
    const add = (...items) => setTalk((all) => [...all, ...items])
    const history = talk.flatMap((x) => (x.you ? [{ role: 'user', text: x.you }] : x.result?.answer ? [{ role: 'assistant', text: x.result.answer.slice(0, 4000) }] : [])).slice(-6)
    if (opts.silent && history.at(-1)?.role === 'user' && history.at(-1)?.text === question) history.pop()
    if (!opts.silent) add({ you: question })
    busyRef.current = true
    setBusy(true)
    try {
      const result = await api('/assistant', {
        method: 'POST',
        body: {
          question,
          language: lang,
          page: (pathname + search).slice(0, 300),
          history,
          session_id: sessionRef.current,
          location: opts.location ?? locationRef.current,
          location_declined: opts.locationDeclined ?? declinedRef.current,
        },
      })
      if (epoch !== epochRef.current) return
      if (result.session_id) sessionRef.current = result.session_id
      add({ result, question })
    } catch (problem) {
      if (epoch !== epochRef.current) return
      add({ text: t(problem.said ?? problem.message), problem: true })
    } finally {
      if (epoch === epochRef.current) {
        busyRef.current = false
        setBusy(false)
      }
    }
  }

  const ask = async (question, opts = {}) => {
    if (busyRef.current) return
    if (!opts.silent && question === t(HERE) && helpFor(pathname)) {
      return setTalk((all) => [...all, { you: question }, { text: t(helpFor(pathname)) }])
    }
    await send(question, opts)
  }

  const declineLocation = async (pendingQuestion, { fromShare = false } = {}) => {
    if (!fromShare && busyRef.current) return
    declinedRef.current = true
    markLocationHandled(pendingQuestion)
    setTalk((all) => [...all, { text: t('For location-specific questions, sharing your location helps give more accurate advice. We will not force it — here is a general answer instead.') }])
    await send(pendingQuestion, { locationDeclined: true, silent: true })
  }

  const shareLocation = async (pendingQuestion) => {
    if (busyRef.current) return
    const epoch = epochRef.current
    busyRef.current = true
    setBusy(true)
    const place = await resolveDistrict()
    if (epoch !== epochRef.current) return
    if (place) {
      locationRef.current = place
      markLocationHandled(pendingQuestion)
      await send(pendingQuestion, { location: place, silent: true })
    } else {
      await declineLocation(pendingQuestion, { fromShare: true })
    }
  }

  const clear = () => {
    epochRef.current += 1
    busyRef.current = false
    sessionRef.current = null
    locationRef.current = null
    declinedRef.current = false
    setBusy(false)
    setTalk([])
  }

  return { talk, busy, ask, shareLocation, declineLocation, clear, starters: startersFor(pathname) }
}

function Group({ title, more, children }) {
  const { t } = useI18n()
  return <section><h3 className="text-sm">{t(title)}</h3><ul className="found">{children}</ul>{more}</section>
}

const Person = ({ p }) => {
  const { t } = useI18n()
  return <li><Link to={`/profiles/${p.id}`}><span className="found-icon"><Icon name={p.type} size={19} /></span><span><b>{p.name}</b><small>{t(TYPES[p.type].label)}, {p.village ?? p.district}</small></span><span className="text-xs"><Verified yes={p.verified} /></span></Link></li>
}

function Found({ found, first }) {
  const { t, money, quantity, date } = useI18n()
  const crop = found.crop && encodeURIComponent(found.crop.name)
  const prices = found.prices.length > 0 && (
    <Group title="Prices" more={<Link className="link text-sm" to={`/prices?crop=${crop}`}>{t('All prices for this crop')}</Link>}>
      {found.prices.map((p) => <li key={p.level} className="found-price"><span><b>{t(LEVELS[p.level].label)}</b><small>{[p.place, date(p.on_date), p.source && t(p.source)].filter(Boolean).join(' · ')}</small></span><span className="text-right"><b className="tabular-nums">{money(p.price)}<small className="!inline"> / {t(p.unit)}</small></b><br /><PriceTag label={p.label} /></span></li>)}
    </Group>
  )
  return (
    <>
      {first && prices}
      {found.listings.length > 0 && (
        <Group title="For sale" more={<Link className="link text-sm" to={`/market?crop=${crop}`}>{t('See everything for sale')}</Link>}>
          {found.listings.map((x) => <li key={x.id}><Link to={`/market/${x.id}`}><Picture item={x} className="!w-11 !rounded-xl" /><span><b>{t(x.name)}, {quantity(x.quantity, x.unit)}</b><small>{x.producer.name}, {x.producer.village ?? x.producer.district}</small></span><Price item={x} className="text-base" /></Link></li>)}
        </Group>
      )}
      {found.requirements.length > 0 && (
        <Group title="Buyers need" more={<Link className="link text-sm" to={`/requirements?crop=${crop}`}>{t('See everything buyers need')}</Link>}>
          {found.requirements.map((r) => <li key={r.id} className="found-price"><span><b>{quantity(r.quantity, r.unit)} {t(r.product)}</b><small>{[r.buyer ?? t(r.buyer_type === 'consumer' ? 'A consumer' : 'A business'), r.delivery_place, r.needed_by && t('by {date}', { date: date(r.needed_by) })].filter(Boolean).join(', ')}</small></span>{r.target_price != null && <b className="tabular-nums">{money(r.target_price)}</b>}</li>)}
        </Group>
      )}
      {found.producers.length > 0 && <Group title="Producers">{found.producers.map((p) => <Person key={p.id} p={p} />)}</Group>}
      {found.buyers.length > 0 && <Group title="Businesses">{found.buyers.map((p) => <Person key={p.id} p={p} />)}</Group>}
      {!first && prices}
      {found.crop && <Link className="link text-sm" to={`/intelligence/${found.crop.id}`}>{t('See the supply chain')}</Link>}
    </>
  )
}

const WHY = {
  off: 'Farming questions are not switched on yet. I can look up produce, producers, buyers and prices on this site.',
  limit: 'I have written all my answers for today. I can still look up produce, producers, buyers and prices on this site.',
  error: 'I could not write an answer just now. Try again in a minute.',
}

function RichAnswer({ text }) {
  const parts = text.split(/\*([^*\n]+)\*/g)
  return (
    <p className="whitespace-pre-line">
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </p>
  )
}

function Reply({ result, question, locationHandled, chat }) {
  const { t } = useI18n()
  const { answer, why, found, draft, notes = [], follow_up_questions = [], needs_location = false } = result
  const any = ['listings', 'requirements', 'producers', 'buyers', 'prices'].some((key) => found[key].length)
  const sell = draft && new URLSearchParams({ tab: 'listings', name: draft.name, ...(draft.quantity && { quantity: draft.quantity }), ...(draft.price && { price: draft.price }) })
  const showLocationPrompt = needs_location || why === 'location'
  const whyText = WHY[why]
  return (
    <div className="said">
      {showLocationPrompt ? (
        <>
          <p>{t('Share your location for advice tailored to your district, or continue with a general answer.')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={chat.busy || locationHandled} onClick={() => chat.shareLocation(question)}>{t('Share my location')}</button>
            <button type="button" className="btn-quiet" disabled={chat.busy || locationHandled} onClick={() => chat.declineLocation(question)}>{t('No thanks')}</button>
          </div>
        </>
      ) : answer ? <RichAnswer text={answer} />
        : draft ? <p>{t('I filled in a listing from your words. Check it, add photos, then send it for approval.')}</p>
          : any ? <p>{t('Here is what I found on this site.')}</p>
            : why === 'local' ? <p>{t('I found nothing on this site for that.')}</p>
              : <p>{why !== 'error' && `${t('I found nothing on this site for that.')} `}{whyText && t(whyText)}</p>}
      {draft && <p><Link className="btn" to={`/dashboard?${sell}`}>{t('Open the draft')}</Link></p>}
      {notes.length > 0 && (
        <div className="text-sm">
          <b>{t('From')}</b>
          <ul className="mt-1 space-y-1">{notes.map((n) => <li key={n.title}>{n.title}{n.source && <span className="text-muted-foreground">, {n.source}</span>}</li>)}</ul>
          {notes.some((n) => !n.checked) && <p className="mt-2 font-medium">{t('Our team has not checked this advice yet. Ask a local agricultural officer before you act on it.')}</p>}
        </div>
      )}
      <Found found={found} first={result.meant.purpose === 'price'} />
      {any && !answer && !draft && !showLocationPrompt && why !== 'off' && why !== 'local' && whyText && <p className="muted">{t(whyText)}</p>}
      {follow_up_questions.length > 0 && (
        <section>
          <h3 className="text-sm">{t('You can also ask')}</h3>
          <ul className="starters">
            {follow_up_questions.map((q, i) => (
              <li key={`${i}-${q}`}><button type="button" disabled={chat.busy} onClick={() => chat.ask(q)}>{q}</button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export function Chat({ chat, autoFocus }) {
  const { t } = useI18n()
  const { talk, busy, ask, starters } = chat
  const [text, setText] = useState('')
  const last = useRef(null)
  const input = useRef(null)
  useEffect(() => { if (autoFocus) input.current.focus({ preventScroll: true }) }, [autoFocus])
  // Bring the newest question to the top, so a long answer is read from its start.
  useEffect(() => { if (talk.length) last.current?.scrollIntoView({ block: 'start' }) }, [talk.length])
  const newest = talk.findLastIndex((x) => x.you)
  const send = (e) => { e.preventDefault(); if (text.trim()) { ask(text.trim()); setText('') } }
  return (
    <div className="chat">
      <div className="chat-lines" aria-live="polite">
        {talk.length === 0 && <><p className="font-medium">{t('Ask about produce, producers, buyers, prices or farming.')}</p><ul className="starters">{starters.map((q) => <li key={q}><button type="button" onClick={() => ask(t(q))}>{t(q)}</button></li>)}</ul></>}
        {talk.map((x, i) => (x.you
          ? <p key={i} ref={i === newest ? last : null} className="asked"><span className="sr-only">{t('You asked')}: </span>{x.you}</p>
          : x.result ? <Reply key={i} result={x.result} question={x.question} locationHandled={x.locationHandled} chat={chat} /> : <p key={i} className="said" data-problem={x.problem}>{x.text}</p>))}
        {busy && (
          <div className="chat-skeleton" role="status" aria-label={t('Looking…')}>
            <span className="sr-only">{t('Looking…')}</span>
            <span className="chat-skeleton-line w-11/12" />
            <span className="chat-skeleton-line w-3/4" />
            <span className="chat-skeleton-line w-1/2" />
          </div>
        )}
      </div>
      <form onSubmit={send} className="chat-form">
        <div><input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={t('Your question')} placeholder={t('Your question')} /><button className="btn" disabled={busy || !text.trim()} aria-label={t('Ask')}><Icon name="send" /></button></div>
        <p>{t('Answers can be wrong. Leave out phone numbers, emails and bank details.')}</p>
      </form>
    </div>
  )
}

/** The button on every page. Phones have the assistant in the bar at the bottom instead. `small` keeps it clear of the homepage's crop picker. */
export function AssistantButton({ chat, small }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const button = useRef(null)
  const close = () => { setOpen(false); requestAnimationFrame(() => button.current?.focus()) }
  return open ? (
    <section className="chat-panel" role="dialog" aria-label="Ask Kisan AI" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header>
        <b className="mr-auto">Ask Kisan AI</b>
        {chat.talk.length > 0 && <button type="button" className="px-3 text-sm font-semibold" onClick={chat.clear}>{t('Start again')}</button>}
        <button type="button" aria-label={t('Close')} onClick={close}><Icon name="close" /></button>
      </header>
      <Chat chat={chat} autoFocus />
    </section>
  ) : <button ref={button} type="button" className={`chat-button ${small ? 'small' : ''}`} title="Ask Kisan AI" onClick={() => setOpen(true)}><Icon name="chat" /><span>Ask Kisan AI</span></button>
}
