// Small cookies that the page itself reads and writes. The sign-in cookies are the server's, and no script can read those.
const SECURE = window.location.protocol === 'https:' ? '; Secure' : ''
export const cookie = {
  get(name) {
    const found = document.cookie.split('; ').find((x) => x.startsWith(`${name}=`))
    try { return found ? decodeURIComponent(found.slice(name.length + 1)) : null } catch { return null }
  },
  set(name, value, seconds) { document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${seconds}; SameSite=Lax${SECURE}` },
  drop(name) { cookie.set(name, '', 0) },
}

// What the visitor allows: 'functional', or 'statistics' for both. Empty until they choose. The server reads it too (assistant.py).
const CHOICE = 'f2f_cookies', HALF_YEAR = 180 * 86400
export const cookieChoice = () => cookie.get(CHOICE)
export const chooseCookies = (statistics) => cookie.set(CHOICE, statistics ? 'statistics' : 'functional', HALF_YEAR)

// Google's check on the sign-up page sets a cookie of its own, so the notice names it. Without a key it is not loaded.
export const RECAPTCHA_SITE_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY || '').trim()
export const HAS_RECAPTCHA = !!RECAPTCHA_SITE_KEY && !RECAPTCHA_SITE_KEY.includes('<') && !RECAPTCHA_SITE_KEY.includes('>')
