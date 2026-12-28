import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AssistantButton, useTalk } from './components/Assistant'
import { api } from './api'
import { I18nProvider, LANGUAGES, useI18n } from './i18n'
import { Icon } from './icons'
import Logo from './components/Logo'
import { preview, setDark, useDark } from './look'
import { Loading, useLoad } from './ui'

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

/** A menu group: opens on click, closes on Escape, on leaving it, and on choosing a page. With an icon it is the phone's whole menu. */
function Group({ label, links, icon }) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const box = useRef(null)
  const close = () => { box.current.open = false }
  useEffect(close, [pathname])
  return (
    <details ref={box} className={`menu-group ${icon ? 'phone-menu' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape') { close(); box.current.firstChild.focus() } }} onBlur={(e) => { if (!box.current.contains(e.relatedTarget)) close() }}>
      {icon ? <summary aria-label={t(label)}><Icon name={icon} size={24} /></summary> : <summary data-on={links.some(([to]) => pathname.startsWith(to))}>{t(label)}<Icon name="down" size={17} /></summary>}
      <div>{links.map(([to, name]) => <NavLink key={to} to={to} onClick={close}>{t(name)}</NavLink>)}</div>
    </details>
  )
}

function Language() {
  const { t, lang, setLang } = useI18n()
  return (
    <select aria-label={t('Language')} value={lang} onChange={(e) => setLang(e.target.value)} className="site-language">
      {Object.entries(LANGUAGES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  )
}

function Theme() {
  const { t } = useI18n()
  const dark = useDark()
  return <button type="button" role="switch" aria-checked={dark} aria-label={t('Dark mode')} title={t('Dark mode')} className="theme" onClick={() => setDark(!dark)}><span><i><Icon name={dark ? 'moon' : 'sun'} size={14} /></i></span></button>
}

export default function App() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const { data: account, error: offline, reload } = useLoad(async () => ({ user: await api('/me') }))
  const user = account ? account.user : offline ? null : undefined // undefined: not known yet
  const { data: notices } = useLoad(() => (user && user.role !== 'admin' ? api('/my/notices') : Promise.resolve([])), [user?.id, pathname])
  const news = !!notices?.some((x) => x.new)
  const { data: overview } = useLoad(() => api('/overview'))
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { window.addEventListener('signed-out', reload); return () => window.removeEventListener('signed-out', reload) }, [])
  // Pages about one thing name the tab themselves, after this.
  useLayoutEffect(() => { document.title = 'AskKisan: Connecting Farmers to Markets' }, [pathname])
  useEffect(() => {
    const name = [...MARKET, ...MENU, ...LEGAL, ['/dashboard', 'Dashboard'], ['/account', 'Your account'], ['/requirements/new', 'Post what you need']].findLast(([to]) => pathname === to)?.[1]
    if (name) document.title = `${t(name)} | AskKisan`
  }, [pathname, t])
  const chat = useTalk(user)
  const fullScreen = pathname === '/explore'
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
        <Language />
        <Theme />
        <Link to={user ? (news ? '/dashboard?tab=news' : '/dashboard') : '/account'} className="btn-quiet relative max-[359px]:hidden !min-h-[2.75rem] shrink-0 max-w-[11rem] !px-3.5 sm:!px-5"><Icon name="user" size={18} /><span className={`truncate max-[479px]:sr-only ${user ? 'md:max-[1179px]:sr-only' : 'md:max-lg:sr-only'}`}>{user ? user.name : t('Sign in')}</span>{news && <i className="news-dot"><span className="sr-only">{t('New')}</span></i>}</Link>
        <nav className="md:hidden" aria-label={t('Main menu')}><Group label="Main menu" icon="menu" links={[...MENU.slice(0, 2), ...MARKET, ...MENU.slice(2), user ? ['/dashboard', 'Dashboard'] : ['/account', 'Sign in'], ...(user?.role === 'admin' ? [['/admin', 'Admin']] : [])]} /></nav>
      </header>
      {preview && <p className="preview-bar" lang="en"><span>Preview of the <span className="capitalize">{preview}</span> design. Only this tab shows it.</span><a href="/admin?look=off#Settings">Stop the preview</a></p>}
      {overview?.demo && <p className="demo-banner">{t('Demonstration data. The people, prices and routes here are made up.')}</p>}
      <main id="main" className="flex flex-1 flex-col">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/market/:id" element={<ListingPage user={user} />} />
            <Route path="/requirements" element={<RequirementsPage user={user} />} />
            <Route path="/requirements/new" element={<NewRequirement user={user} />} />
            <Route path="/producers" element={<DirectoryPage key="producers" producers />} />
            <Route path="/buyers" element={<DirectoryPage key="buyers" producers={false} />} />
            <Route path="/deals/:id" element={<DealPage user={user} />} />
            <Route path="/dashboard" element={<DashboardPage user={user} onUser={reload} />} />
            <Route path="/prices" element={<PricesPage />} />
            <Route path="/intelligence" element={<IntelligencePage />} />
            <Route path="/intelligence/:id" element={<CropPage />} />
            <Route path="/insights" element={<Navigate to="/prices" replace />} />
            <Route path="/assistant" element={<AssistantPage chat={chat} />} />
            <Route path="/about" element={<AboutPage />} />
            {LEGAL.map(([to, title]) => <Route key={to} path={to} element={<LegalPage title={title} />} />)}
            <Route path="/profiles/:id" element={<ProfilePage user={user} />} />
            <Route path="/drivers" element={<DriversPage />} />
            <Route path="/drivers/:id" element={<DriverPage />} />
            <Route path="/account" element={<AccountPage user={user} onUser={reload} />} />
            <Route path="/logout" element={<LogoutPage onUser={reload} />} />
            <Route path="/trip/:token" element={<TripPage />} />
            <Route path="/admin" element={user === undefined ? <Loading /> : !user ? <Navigate to="/account?next=/admin" replace /> : user.role === 'admin' ? <I18nProvider only="en"><AdminPage onUser={reload} /></I18nProvider>
              : <div className="page"><p>{t('Please sign in as an administrator.')}</p><p><Link className="btn" to="/account">{t('Your account')}</Link></p></div>} />
            {BasicMap && <Route path="/map-example" element={<BasicMap />} />}
            <Route path="*" element={<div className="page"><h1>{t('Page not found')}</h1><Link className="link" to="/">{t('Go to the home page')}</Link></div>} />
          </Routes>
        </Suspense>
      </main>
      {!fullScreen && pathname !== '/assistant' && (
        <footer className="site-foot">
          <Logo />
          <div>{[...MARKET, ...MENU, ...LEGAL].map(([to, label]) => <Link key={to} className="link" to={to}>{t(label)}</Link>)}</div>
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
