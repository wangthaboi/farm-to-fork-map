import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { I18nProvider } from './i18n'
import { design, look, tint } from './look'
import './styles.css'

const show = () => { tint(); createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nProvider>
      <BrowserRouter><App /></BrowserRouter>
    </I18nProvider>
  </StrictMode>,
) }
// Paper brings its own styles, and the page waits for them, so the green ones never show first.
if (look === 'green') show()
else design.then(show, show)
document.addEventListener('touchstart', () => {}, { passive: true }) // iPhones show :active only on a page that listens for touches
