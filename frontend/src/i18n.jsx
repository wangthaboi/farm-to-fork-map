import { createContext, useContext, useEffect, useState } from 'react'
import { local } from './store'

export const LANGUAGES = { en: 'English', ne: 'नेपाली', hi: 'हिन्दी', bn: 'বাংলা' }
// Browsers often lack Nepali month and day names, and fall back to "M12". Numbers follow Hindi grouping with Nepali digits.
const NEPALI = {
  long: ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'],
  short: ['जन', 'फेब', 'मार्च', 'अप्रि', 'मे', 'जुन', 'जुला', 'अग', 'सेप्ट', 'अक्टो', 'नोभे', 'डिसे'],
  narrow: ['ज', 'फे', 'मा', 'अ', 'मे', 'जु', 'जु', 'अ', 'से', 'अ', 'नो', 'डि'],
  days: ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'],
}
const Context = createContext(null)
export const useI18n = () => useContext(Context)
/** The server's times are UTC but do not say so; the browser would read them as local time, 5:30 behind in India. */
export const moment = (value) => new Date(/T[\d:.]+$/.test(value) ? `${value}Z` : value)

/** English text is the key, so a missing translation still shows readable English. `only` fixes the language of one part of the site. */
export function I18nProvider({ children, only }) {
  const [lang, setLang] = useState(() => only ?? (LANGUAGES[local.get('lang')] ? local.get('lang') : 'en'))
  const [words, setWords] = useState({})

  useEffect(() => {
    let current = true
    if (!only) {
      local.set('lang', lang)
      document.documentElement.lang = lang
    }
    if (lang === 'en') setWords({})
    else import(`./locales/${lang}.json`).then((m) => current && setWords(m.default))
    return () => { current = false }
  }, [lang])

  /** text may also be a list of [text, values], as an error from api.js is. Braces that are not a placeholder stay as they are. */
  const t = (text, values = {}) => Array.isArray(text)
    ? text.map(([part, { field, place, ...rest }]) => t(part, { ...rest, field: field && `${t(field)}${place}` })).join('. ')
    : (words[text] ?? text).replace(/\{(\w+)\}/g, (as, key) => values[key] ?? as)
  const nepali = lang === 'ne'
  const locale = nepali ? 'hi-IN-u-nu-deva' : `${lang}-IN`
  const number = (value, digits = 1) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)
  const money = (value) => `₹${number(value, 2)}`
  const plain = (value) => new Intl.NumberFormat(locale, { useGrouping: false }).format(value)
  const date = (value) => nepali ? `${plain(moment(value).getDate())} ${NEPALI.long[moment(value).getMonth()]} ${plain(moment(value).getFullYear())}` : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(moment(value))
  const weekday = (value) => nepali ? NEPALI.days[moment(value).getDay()] : new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(moment(value))
  const month = (m, style = 'short') => nepali ? NEPALI[style][m - 1] : new Intl.DateTimeFormat(locale, { month: style }).format(new Date(2026, m - 1, 1))
  const quantity = (value, unit) => (unit === 'kg' && value >= 1000 ? `${number(value / 1000)} ${t(value === 1000 ? 'tonne' : 'tonnes')}` : `${number(value)} ${t(unit)}`)
  return <Context.Provider value={{ t, lang, setLang, number, money, date, weekday, month, quantity }}>{children}</Context.Provider>
}
