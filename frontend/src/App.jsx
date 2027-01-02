import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AssistantButton, useTalk } from './components/Assistant'
import Cookies from './components/Cookies'
import Languages from './components/Languages'
import Logo from './components/Logo'
import { api } from './api'
import { cookieChoice } from './cookies'
import { keepDrafts, signedInAs, signInPath } from './drafts'
import { I18nProvider, useI18n } from './i18n'
import { Icon } from './icons'
import { preview, rememberLook, setDark, useDark } from './look'
import { unsaved } from './store'
import { Loading, logOut, mayLeave, Notice, useAction, useLoad } from './ui'

// Each page loads on its own, so a slow connection never waits for the map engine on a page without a map.
const HomePage = lazy(() => import('./pages/HomePage'))
const ExplorePage = lazy(() => import('./pages/ExplorePage'))
const MarketPage = lazy(() => import('./pages/MarketPage'))
const ListingPage = lazy(() => import('./pages/ListingPage'))
const RequirementsPage = lazy(() => import('./pages/RequirementsPage'))
const NewRequirement = lazy(() => import('./pages/RequirementsPage').then((m) => ({ default: m.NewRequirement })))
const DirectoryPage = lazy(() => import('./pages/DirectoryPage'))
const DealPage = lazy(() => import('./pages/DealPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const PricesPage = lazy(() => import('./pages/PricesPage'))
const IntelligencePage = lazy(() => import('./pages/IntelligencePage'))
const CropPage = lazy(() => import('./pages/IntelligencePage').then((m) => ({ default: m.CropPage })))
const AssistantPage = lazy(() => import('./pages/AssistantPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const DriversPage = lazy(() => import('./pages/DriversPage').then((m) => ({ default: m.DriversPage })))
const DriverPage = lazy(() => import('./pages/DriversPage').then((m) => ({ default: m.DriverPage })))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const LogoutPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.LogoutPage })))
const TripPage = lazy(() => import('./pages/TripPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const BasicMap = import.meta.env.DEV && lazy(() => import('./examples/BasicMap'))

const MARKET = [['/market', 'Produce for sale'], ['/requirements', 'What buyers need'], ['/producers', 'Farmers and producers'], ['/buyers', 'Buyers and businesses'], ['/drivers', 'Drivers']]
const MENU = [['/explore', 'Map'], ['/intelligence', 'Supply chains'], ['/prices', 'Prices'], ['/assistant', 'Assistant'], ['/about', 'About']]
const LEGAL = [['/terms', 'Terms and conditions'], ['/privacy', 'Privacy policy'], ['/data-retention', 'Data retention']]
// Narrower screens drop these from the top menu: the assistant has its button, and About is at the bottom of every page.
const ROOMY = { '/assistant': 'max-lg:hidden', '/about': 'max-xl:hidden' }

/** A menu: opens on click, closes on Escape, on leaving it, and on choosing something in it. */
function Menu({ className = '', summary, children, ...words }) {
  const { pathname } = useLocation()
  const box = useRef(null)
  const close = () => { box.current.open = false }
  useEffect(close, [pathname])
  useEffect(() => {
    const outside = (e) => { if (!box.current.contains(e.target)) close() }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return (
    <details ref={box} className={`menu-group ${className}`} onKeyDown={(e) => { if (e.key === 'Escape' && box.current.open) { close(); box.current.firstChild.focus() } }} onBlur={(e) => { if (e.relatedTarget && !box.current.contains(e.relatedTarget)) close() }}>
      <summary {...words}>{summary}</summary>
      <div onClick={(e) => { const pressed = e.target.closest('a, .languages button'); if (pressed) close(); if (pressed?.tagName === 'BUTTON') box.current.firstChild.focus() }}>{children}</div>
    </details>
  )
}

/** Links under one name. With an icon it is the phone's whole menu. */
function Group({ label, links, icon, children }) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  return (
    <Menu className={icon && 'phone-menu'} aria-label={icon && t(label)} data-on={!icon && links.some(([to]) => pathname.startsWith(to))} summary={icon ? <Icon name={icon} size={24} /> : <>{t(label)}<Icon name="down" size={17} /></>}>
      {links.map(([to, name]) => <NavLink key={to} to={to}>{t(name)}</NavLink>)}
      {children}
    </Menu>
  )
}

/** Everything about the person who is signed in. news: something new is waiting in their dashboard. */
function UserMenu({ user, news }) {
  const { t } = useI18n()
  const { run, busy, error } = useAction()
  const dot = news && <i className="news-dot"><span className="sr-only">{t('New')}</span></i>
  return (
    <Menu className="user-menu" summary={<><Icon name="user" size={18} /><span className="truncate max-[479px]:sr-only md:max-[1179px]:sr-only">{user.name}</span><Icon name="down" size={17} />{dot}</>}>
      {user.role === 'admin' ? <NavLink to="/admin"><Icon name="dashboard" />Admin</NavLink> : <NavLink to={news ? '/dashboard?tab=news' : '/dashboard'}><Icon name="dashboard" />{t('Dashboard')}{news && <span className="tag">{t('New')}</span>}</NavLink>}
      <NavLink to="/account"><Icon name="settings" />{t('Account settings')}</NavLink>
      <p><Icon name="language" />{t('Language')}</p>
      <Languages />
      <button type="button" className="lit" disabled={busy} onClick={() => mayLeave() && run(() => logOut())}><Icon name="logout" />{t('Log out')}</button>
      <Notice error={error} />
    </Menu>
  )
}

function Theme() {
  const { t } = useI18n()
  const dark = useDark()
  return <button type="button" role="switch" aria-checked={dark} aria-label={t('Dark mode')} title={t('Dark mode')} className="theme" onClick={() => setDark(!dark)}><span><i><Icon name={dark ? 'moon' : 'sun'} size={14} /></i></span></button>
}

export default function App() {
  const { t } = useI18n()
  const { pathname, search, hash } = useLocation()
  const { data: account, error: offline, reload } = useLoad(async () => {
    const user = await api('/me')
    if (signedInAs(user?.id)) {
      // Another person than before: nothing that was read or asked here may stay on the screen.
      unsaved.clear()
      window.location.reload()
      return new Promise(() => {})
    }
    return { user }
  })
  const user = account ? account.user : offline ? null : undefined // undefined: not known yet
  const { data: notices } = useLoad(() => (user && user.role !== 'admin' ? api('/my/notices') : Promise.resolve([])), [user?.id, pathname])
  const news = !!notices?.some((x) => x.new)
  const { data: overview } = useLoad(() => api('/overview'))
  useEffect(() => { if (overview?.look) rememberLook(overview.look) }, [overview?.look])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    const ended = () => { keepDrafts(); reload() }
    window.addEventListener('signed-out', ended)
    return () => window.removeEventListener('signed-out', ended)
  }, [])
  const [asking, setAsking] = useState(cookieChoice() ? '' : 'first') // the cookie notice: 'first', or 'again' from the foot of the page
  const signIn = signInPath(pathname + search + hash)
  // Pages about one thing name the tab themselves, after this.
  useLayoutEffect(() => { document.title = 'AskKisan: Connecting Farmers to Markets' }, [pathname])
  useEffect(() => {
    const name = [...MARKET, ...MENU, ...LEGAL, ['/dashboard', 'Dashboard'], ['/account', 'Your account'], ['/requirements/new', 'Post what you need']].findLast(([to]) => pathname === to)?.[1]
    if (name) document.title = `${t(name)} | AskKisan`
  }, [pathname, t])
  const chat = useTalk(user)
  const fullScreen = pathname === '/explore'
  // The map and the assistant fill the window, so they have this line in place of the foot of the page.
  const foot = <div className="foot-line">{!user && <Languages />}<button type="button" className="link" onClick={() => setAsking('again')}>{t('Your cookie choices')}</button></div>
  const buyer = user?.role === 'business' || user?.role === 'consumer'
  return (
    <div className="flex min-h-screen flex-col max-md:min-h-[calc(100vh-3.75rem)]" style={overview?.demo || preview ? { '--banner': `${(overview?.demo ? 2 : 0) + (preview ? 2.75 : 0)}rem` } : undefined}>
      <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50">{t('Skip to the page')}</a>
      <header className="site-head">
        <Link to="/" className="site-name"><Logo /></Link>
        <nav className="hidden items-center md:flex" aria-label={t('Main menu')}>
          <Group label="Marketplace" links={MARKET} />
          {MENU.map(([to, label]) => <NavLink key={to} to={to} className={ROOMY[to]}>{t(label)}</NavLink>)}
          {user?.role === 'admin' && <NavLink to="/admin" className="max-lg:hidden">Admin</NavLink>}
        </nav>
        <Theme />
        {user ? <UserMenu user={user} news={news} />
          : <Link to={signIn} className="btn-quiet !min-h-[2.75rem] shrink-0 !px-3.5 sm:!px-5"><Icon name="user" size={18} /><span className="max-[359px]:sr-only md:max-lg:sr-only">{t('Sign in')}</span></Link>}
        <nav className="md:hidden" aria-label={t('Main menu')}><Group label="Main menu" icon="menu" links={[...MENU.slice(0, 2), ...MARKET, ...MENU.slice(2), ...(user ? [] : [[signIn, 'Sign in']])]}>{!user && <Languages />}</Group></nav>
      </header>
      {asking && <Cookies again={asking === 'again'} onDone={() => { document.getElementById('main').focus({ preventScroll: true }); setAsking('') }} />}
      {preview && <p className="preview-bar" lang="en"><span>Preview of the <span className="capitalize">{preview}</span> design. Only this tab shows it.</span><a href="/admin?look=off#Settings">Stop the preview</a></p>}
      {overview?.demo && <p className="demo-banner">{t('Demonstration data. The people, prices and routes here are made up.')}</p>}
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage foot={foot} />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/market/:id" element={<ListingPage user={user} />} />
            <Route path="/requirements" element={<RequirementsPage user={user} />} />
            <Route path="/requirements/new" element={<NewRequirement user={user} />} />
            <Route path="/producers" element={<DirectoryPage key="producers" producers />} />
            <Route path="/buyers" element={<DirectoryPage key="buyers" producers={false} />} />
            <Route path="/deals/:id" element={<DealPage user={user} />} />
            <Route path="/dashboard" element={<DashboardPage user={user} />} />
            <Route path="/prices" element={<PricesPage />} />
            <Route path="/intelligence" element={<IntelligencePage />} />
            <Route path="/intelligence/:id" element={<CropPage />} />
            <Route path="/insights" element={<Navigate to="/prices" replace />} />
            <Route path="/assistant" element={<AssistantPage chat={chat} foot={foot} />} />
            <Route path="/about" element={<AboutPage />} />
            {LEGAL.map(([to, title]) => <Route key={to} path={to} element={<LegalPage title={title} />} />)}
            <Route path="/profiles/:id" element={<ProfilePage user={user} />} />
            <Route path="/drivers" element={<DriversPage />} />
            <Route path="/drivers/:id" element={<DriverPage />} />
            <Route path="/account" element={<AccountPage user={user} onUser={reload} />} />
            <Route path="/logout" element={<LogoutPage />} />
            <Route path="/trip/:token" element={<TripPage />} />
            <Route path="/admin" element={user === undefined ? <Loading /> : !user ? <Navigate to={signIn} replace /> : user.role === 'admin' ? <I18nProvider only="en"><AdminPage /></I18nProvider>
              : <div className="page"><p>{t('Please sign in as an administrator.')}</p><p><Link className="btn" to="/account">{t('Your account')}</Link></p></div>} />
            {BasicMap && <Route path="/map-example" element={<BasicMap />} />}
            <Route path="*" element={<div className="page"><h1>{t('Page not found')}</h1><Link className="link" to="/">{t('Go to the home page')}</Link></div>} />
          </Routes>
        </Suspense>
      </main>
      {!fullScreen && pathname !== '/assistant' && (
        <footer className="site-foot">
          <Logo />
          <div>{[...MARKET, ...MENU, ...LEGAL].map(([to, label]) => <Link key={to} className="link" to={to}>{t(label)}</Link>)}<button type="button" className="link" onClick={() => setAsking('again')}>{t('Your cookie choices')}</button></div>
          <Languages />
        </footer>
      )}
      <nav className="phone-bar" aria-label={t('Quick menu')}>
        <NavLink to="/" end><Icon name="home" />{t('Home')}</NavLink>
        <NavLink to="/market"><Icon name="market" />{t('Market')}</NavLink>
        {buyer ? <NavLink to="/requirements/new" className="sell"><Icon name="plus" />{t('Request')}</NavLink> : <NavLink to="/dashboard?tab=listings" className="sell"><Icon name="plus" />{t('Sell')}</NavLink>}
        <NavLink to="/prices"><Icon name="trend" />{t('Prices')}</NavLink>
        <NavLink to="/assistant"><Icon name="chat" />{t('Assistant')}</NavLink>
      </nav>
      {pathname !== '/assistant' && <AssistantButton chat={chat} small={pathname === '/'} />}
    </div>
  )
}
