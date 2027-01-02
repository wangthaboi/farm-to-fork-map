import { useEffect, useState } from 'react'
import { cookie } from './cookies'
import { tab } from './store'

// What someone was doing when they had to sign in: the page they were on, and what they had typed there. Both are functional cookies.
const PAGE = 'f2f_return', TYPED = 'f2f_draft', HOUR = 3600
const FITS = 3000 // A cookie holds about 4,000 characters and travels with every request. Anything longer stays in this tab.

/** Only pages of this site: an address starting with //, or with a hidden character that a browser drops, would lead elsewhere. Never back to signing in or out. */
export const ownPage = (path) => (path && /^\/(?![/\\]|(account|logout)\b)[^\\\x00-\x1f]*$/i.test(path) ? path : null)
export const here = () => window.location.pathname + window.location.search + window.location.hash
/** Sends a visitor to sign in, then back to this page. */
export const signInPath = (next = here(), extra = '') => (/^\/account\b/i.test(next) ? next : `/account?next=${encodeURIComponent(next)}${extra}`)

// The address of the sign-in page names the page to go back to. The cookie covers the way through a confirmation email, which opens a new tab.
export const keepPage = (path) => cookie.set(PAGE, path, 24 * HOUR)
export const keptPage = () => ownPage(cookie.get(PAGE))
export const dropPage = () => cookie.drop(PAGE)

const pack = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const unpack = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)))

const live = new Map() // name of a form -> what is on the screen, while it differs from how it started
let who = null // the person signed in now
let met = null // the last person signed in since this page was opened

/** Nothing is kept in Admin: all its records share one address, so the words could end up in another record. */
export const keeps = (name) => (/^\/admin\b/i.test(window.location.pathname) ? undefined : name)
/** Whether a kept form holds words that are not sent yet. */
export const typing = () => live.size > 0

function stored() {
  try {
    const packed = cookie.get(TYPED)
    return JSON.parse(packed ? unpack(packed) : tab.get(TYPED))
  } catch { return null }
}
function store(draft) {
  cookie.drop(TYPED)
  tab.drop(TYPED)
  if (!draft || !Object.keys(draft.forms).length) return
  const text = JSON.stringify(draft), packed = text.length < FITS ? pack(text) : ''
  if (packed && packed.length < FITS) cookie.set(TYPED, packed, HOUR)
  else tab.set(TYPED, text)
}
/** Called when someone leaves to sign in, or when their session has ended. */
export const keepDrafts = () => { if (live.size) store({ at: window.location.pathname, who, forms: Object.fromEntries(live) }) }
export const dropDrafts = () => { dropPage(); store(null) }
/** One person's words are never shown to the next person who signs in on the same phone. Returns true when the page must open afresh for that. */
export function signedInAs(id) {
  const from = stored()?.who, other = !!id && !!met && met !== id
  if (from && id && from !== id) store(null)
  who = id ?? null
  met = id ?? met
  return other
}

/** What is kept for this page. The words of someone with an account wait until they have signed in again. */
function waiting(name) {
  const draft = name && stored()
  return draft && draft.at === window.location.pathname && name in draft.forms && (!draft.who || draft.who === who) ? draft : null
}
/** useState for a form or an open box. What is in it is still there after signing in. Returns [value, set, start, setStart]. */
export function useKept(called, first) {
  const name = keeps(called)
  const [start, setStart] = useState(first)
  const [value, setValue] = useState(() => waiting(name)?.forms[name] ?? start)
  useEffect(() => {
    const draft = waiting(name)
    if (draft) { delete draft.forms[name]; store(draft) }
  }, [name])
  const changed = JSON.stringify(value) !== JSON.stringify(start)
  useEffect(() => {
    if (name && changed) live.set(name, value)
    return () => { live.delete(name) }
  }, [name, value, changed])
  return [value, setValue, start, setStart]
}
