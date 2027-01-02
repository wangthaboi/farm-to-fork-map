import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { chooseCookies, cookieChoice, HAS_RECAPTCHA } from '../cookies'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import Languages from './Languages'

function Kind({ name, words, more, on, always, onChange }) {
  const { t } = useI18n()
  return (
    <li>
      <label htmlFor={`cookies-${name}`}><b>{t(name)}</b>{always && <span className="tag">{t('Always on')}</span>}<small id={`about-${name}`}>{t(words)}{more && ` ${t(more)}`}</small></label>
      <button id={`cookies-${name}`} type="button" role="switch" className="switch" aria-checked={on} aria-describedby={`about-${name}`} disabled={always} onClick={() => onChange(!on)}><span><i>{on && <Icon name="check" size={14} />}</i></span></button>
    </li>
  )
}

/** Which cookies a visitor allows. It asks on the first visit, never covers the whole page, and opens again from the foot of every page. */
export default function Cookies({ again, onDone }) {
  const { t } = useI18n()
  const [statistics, setStatistics] = useState(cookieChoice() === 'statistics')
  const title = useRef(null)
  useEffect(() => {
    if (!again) return
    const from = document.activeElement
    title.current.focus()
    return () => from.focus({ preventScroll: true })
  }, [again])
  const save = (allowed) => {
    chooseCookies(allowed)
    if (!allowed) api('/assistant/visitor', { method: 'DELETE' }).catch(() => {}) // the server also removes it with the next question
    onDone()
  }
  return (
    <section className="cookies" aria-labelledby="cookies-title" onKeyDown={(e) => { if (e.key === 'Escape' && again) onDone() }}>
      <div className="flex items-start gap-3">
        <h2 id="cookies-title" ref={title} tabIndex={-1}>{t('Your cookie choices')}</h2>
        {again && <button type="button" className="lit -m-2 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full" aria-label={t('Close')} onClick={onDone}><Icon name="close" /></button>}
      </div>
      <Languages />
      <ul>
        <Kind name="Functional" always on words="Keep you signed in, and bring you back to your page and what you typed." more={HAS_RECAPTCHA && 'When you create an account, Google reCAPTCHA checks that you are a person.'} />
        <Kind name="Statistics" on={statistics} onChange={setStatistics} words="Count how many visitors ask the assistant, without names. When you are signed in, your questions are counted under your account instead." />
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-quiet" onClick={() => save(true)}>{t('Allow all')}</button>
        <button type="button" className="btn" onClick={() => save(statistics)}>{t('Save my choice')}</button>
      </div>
    </section>
  )
}
