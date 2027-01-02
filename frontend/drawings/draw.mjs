// npm run draw                 Draws every picture of the Paper design again (about 25 minutes, needs Google Chrome and a graphics card).
// npm run draw -- orange tea   Draws only these.
// To work on one drawing and look at it first: node drawings/try.mjs orange
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { light } from './engine/light.mjs'
import { pencil } from './engine/strokes.mjs'
import { scale } from './engine/png.mjs'
import { square, trim, webp } from './engine/files.mjs'

process.on('SIGINT', () => process.exit(1)) // Ctrl+C also clears Chrome's temporary folder
const CROPS = ['bamboo', 'bean', 'broom', 'cabbage', 'cardamom', 'cardamom-cut', 'cauliflower', 'chhurpi', 'chicken', 'chiraito', 'egg', 'ghee', 'ginger', 'goat', 'honey', 'maize', 'milk', 'orange', 'paneer', 'pig', 'potato', 'rice', 'sack', 'tea', 'tomato', 'turmeric', 'vegetables']
const STEPS = ['step-1', 'step-2', 'step-3'], WIRE = ['shop', 'telephone', 'farmhouse', 'cord'], ALL = [...CROPS, ...STEPS, 'wire']
const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url)), art = (p) => path(`public/art/${p}.webp`), QUALITY = 0.4
const wanted = process.argv.slice(2), unknown = wanted.filter((n) => !ALL.includes(n)); if (unknown.length) { console.log(`No drawing called ${unknown.join(', ')}. There are: ${ALL.join(', ')}`); process.exit(1) }
const sizes = JSON.parse(readFileSync(path('src/looks/paper/sizes.json'), 'utf8')), load = (n) => import(`./subjects/${n}.mjs`)
const paint = async (s, width) => { const p = pencil(await light(s, width), s); return s.trim === false ? p : trim(p) }
const save = async (jobs) => { const bytes = await webp(jobs.map((j) => ({ quality: QUALITY, ...j, file: art(j.name) }))); jobs.forEach((j, i) => console.log(`  ${j.name}.webp  ${(bytes[i] / 1024).toFixed(0)} KB`)) }
const three = (name, pic, quality = QUALITY) => { // quality: a drawing with very fine lines may set its own, to stay under 60 KB at 640
  sizes[name] = [1000, Math.round((1000 * pic.H) / pic.W)]; return [360, 640, 1000].map((width) => ({ name: `${name}-${width}`, pic, width, quality: width > 640 ? 0.3 : quality }))
}
for (const dir of ['crops', 'paper']) mkdirSync(path(`public/art/${dir}`), { recursive: true })

for (const n of wanted.length ? wanted : ALL) {
  console.log(n)
  if (n === 'wire') { await save(await wire()); continue }
  const file = await load(n), jobs = three(CROPS.includes(n) ? `crops/${n}` : `paper/${n}`, await paint(file.default, 1500), file.quality)
  if (file.small) { const pic = square(await paint(file.small, 512)); for (const width of [96, 192]) jobs.push({ name: `crops/${n}-small-${width}`, pic, width, quality: 0.75 }) }
  await save(jobs)
}
writeFileSync(path('src/looks/paper/sizes.json'), JSON.stringify(sizes))

// Buyer, telephone and producer, joined by the cord. The names stand under them on the page, so their middles are fixed.
async function wire() {
  const p = {}; for (const n of WIRE) p[n] = await paint((await load(n)).default, 1000)
  const sheet = (W, H, parts) => { const o = { W, H, data: new Uint8Array(W * H * 4) }; for (const [pic, middle, bottom, width] of parts) lay(o, scale(pic, Math.round(width)), Math.round(middle - width / 2), bottom); return o }
  const wide = sheet(1800, 419, [[p.cord, 560, 300, 430], [p.cord, 1236, 300, 430], [p.shop, 243, 415, 400], [p.telephone, 900, 400, 400], [p.farmhouse, 1557, 415, 470]])
  const phone = sheet(900, 397, [[p.cord, 285, 300, 200], [p.cord, 612, 300, 200], [p.shop, 137, 380, 270], [p.telephone, 450, 375, 270], [p.farmhouse, 760, 380, 278]])
  return [{ name: 'paper/privacy-1100', pic: wide, width: 1100 }, { name: 'paper/privacy-1800', pic: wide, width: 1800 }, { name: 'paper/privacy-phone-900', pic: phone, width: 900 }]
}
function lay(o, pic, x0, bottom) { // put one see-through picture on another
  for (let y = 0; y < pic.H; y++) for (let x = 0; x < pic.W; x++) {
    const X = x0 + x, Y = bottom - pic.H + y; if (X < 0 || Y < 0 || X >= o.W || Y >= o.H) continue
    const i = (y * pic.W + x) * 4, j = (Y * o.W + X) * 4, a = pic.data[i + 3] / 255, b = o.data[j + 3] / 255, t = a + b * (1 - a); if (!t) continue
    for (let c = 0; c < 3; c++) o.data[j + c] = (pic.data[i + c] * a + o.data[j + c] * b * (1 - a)) / t + 0.5; o.data[j + 3] = t * 255 + 0.5
  }
}
