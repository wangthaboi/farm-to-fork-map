import { lazy, useSyncExternalStore } from 'react'
import { typing } from './drafts'
import { local, tab, unsaved } from './store'

// The site has two complete designs. The server writes the chosen one into <html data-look>.
// ?look=paper or ?look=green shows a design in this browser tab only; ?look=off ends that.
const LOOKS = ['green', 'paper']
const page = document.documentElement
const serverLook = LOOKS.includes(page.dataset.look) ? page.dataset.look : ''
let given = serverLook || (LOOKS.includes(local.get('design')) ? local.get('design') : '')
if (serverLook) local.set('design', serverLook)
const here = new URL(window.location.href)
const asked = here.searchParams.get('look')
if (asked) {
  if (LOOKS.includes(asked)) tab.set('look', asked)
  else tab.drop('look')
  here.searchParams.delete('look')
  window.history.replaceState(null, '', here)
}
export const preview = LOOKS.includes(asked || tab.get('look')) ? asked || tab.get('look') : null
export const look = preview ?? (LOOKS.includes(given) ? given : 'green')
page.dataset.look = look

/** Store the active design locally so static hosting (without server HTML injection) remembers it. */
export function saveLook(next) {
  if (LOOKS.includes(next)) local.set('design', next)
}

/** Sync the active design from /api/overview on static hosts; reloads once if it differs from what is loaded. */
export function rememberLook(next) {
  if (!LOOKS.includes(next)) return
  local.set('design', next)
  if (preview || next === look || unsaved.size || typing() || window.location.pathname.startsWith('/account')) return
  given = next
  window.location.reload()
}

// A visitor downloads the design in use, never both.
export const design = look === 'paper' ? import('./looks/paper') : import('./looks/green')
/** A part that each design draws its own way. */
export const part = (pick) => lazy(() => design.then((m) => ({ default: pick(m) })))

// Light and dark, in both designs. Light comes first; index.html puts the visitor's own choice on the page before anything is drawn.
const watching = new Set()
/** The browser's own bar takes the colour of the page's header. */
export const tint = () => { document.querySelector('meta[name=theme-color]').content = `rgb(${getComputedStyle(page).getPropertyValue('--c-surface').trim().replaceAll(' ', ', ')})` }
function show(dark) {
  page.classList.add('still')
  page.dataset.theme = dark ? 'dark' : 'light'
  tint()
  requestAnimationFrame(() => requestAnimationFrame(() => page.classList.remove('still')))
  for (const tell of watching) tell()
}
export function setDark(dark) {
  local.set('theme', dark ? 'dark' : 'light')
  show(dark)
}
// Another tab can change the design or light and dark, and the Back button can show a page as it was left before such a change.
// A page with a new design loads again, once, when it is looked at. One that previews a design, or holds unsaved words, stays as it is.
function follow() {
  const now = local.get('design')
  if (preview || !now || now === given || document.hidden || unsaved.size || typing() || window.location.pathname.startsWith('/account')) return
  given = now
  window.location.reload()
}
window.addEventListener('storage', (e) => { if (e.key === 'theme') show(e.newValue === 'dark'); if (e.key === 'design') follow() })
document.addEventListener('visibilitychange', follow)
window.addEventListener('pageshow', (e) => { if (e.persisted) { show(local.get('theme') === 'dark'); follow() } })
const watch = (tell) => { watching.add(tell); return () => watching.delete(tell) }
export const useDark = () => useSyncExternalStore(watch, () => page.dataset.theme === 'dark')
