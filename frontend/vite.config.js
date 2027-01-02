import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = process.env.API_URL || 'http://127.0.0.1:8000'

// On the real site the back end writes the design chosen in Admin into the page. This does the same while developing.
const chosenDesign = {
  name: 'chosen-design',
  apply: 'serve',
  async transformIndexHtml(html) {
    try {
      const { look } = await (await fetch(`${api}/api/overview`, { signal: AbortSignal.timeout(3000) })).json()
      return /^[a-z]+$/.test(look) ? html.replace('<html', `<html data-look="${look}"`) : html
    } catch { return html } // the back end is off: the page starts in Green
  },
}

export default defineConfig({
  plugins: [react(), chosenDesign],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': api } },
})
