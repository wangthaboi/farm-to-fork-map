// Draw one subject while working on it.
//   node drawings/try.mjs orange            draft, 900 wide: work/orange.png (light page beside dark page)
//   node drawings/try.mjs orange --full     1500 wide: out/orange.png (see-through) and out/orange-look.png (light and dark)
//   node drawings/try.mjs orange --small    the simple version for buttons ("export const small" in the subject): work/orange-small.png
// Both folders are for looking only and may be deleted at any time.
//   --again   redo the light too    --width 600   a quicker, rougher draft    --part 0.2,0.1,0.5,0.6   zoom: x, y, width, height as shares
// Only two drawings run at a time; others wait for their turn, so the computer stays usable.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { light } from './engine/light.mjs'
import { pencil } from './engine/strokes.mjs'
import { over, scale, writePng } from './engine/png.mjs'
import { cut, square, trim } from './engine/files.mjs'
const here = dirname(fileURLToPath(import.meta.url)), name = process.argv[2], has = (k) => process.argv.includes('--' + k), arg = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? 0 : process.argv[i + 1] }
if (!name) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(1) }
const file = await import(pathToFileURL(join(here, 'subjects', name + '.mjs'))), tiny = has('small'), subject = tiny ? file.small : file.default
if (!subject) { console.log(tiny ? 'this subject has no "export const small"' : 'no default export'); process.exit(1) }
const full = has('full'), width = Number(arg('width')) || (tiny ? 512 : full ? 1500 : 900), label = name + (tiny ? '-small' : '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), slots = full && width > 1000 ? [0] : [0, 1]; let mine = null
const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
const free = () => { if (mine) { rmSync(mine, { recursive: true, force: true }); mine = null } }; process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1))
for (const d of ['work', 'out']) mkdirSync(join(here, d), { recursive: true })
for (let i = 0; !mine; i++) {
  for (const s of slots) { const p = join(here, 'work', `turn-${s}`); try { mkdirSync(p); writeFileSync(join(p, 'pid'), String(process.pid)); mine = p; break } catch { const f = join(p, 'pid'); if (existsSync(f) && !alive(Number(readFileSync(f, 'utf8')))) rmSync(p, { recursive: true, force: true }) } }
  if (!mine) { if (i === 0) console.log('waiting for a turn'); await sleep(700 + Math.random() * 300) }
}
const t0 = Date.now()
const key = createHash('sha1').update(readFileSync(join(here, 'engine/light.mjs'))).update(JSON.stringify([subject.shapes, subject.camera, subject.light, subject.shadowLight, subject.aspect, subject.step, subject.seed, subject.ground?.reach, width])).digest('hex').slice(0, 10)
const keep = join(here, 'work', `light-${label}-${width}.bin`), names = ['color', 'guide', 'info', 'ground']
let g; if (existsSync(keep) && !has('again')) { const b = readFileSync(keep); if (b.subarray(0, 10).toString() === key) { const H = Math.round(width * subject.aspect), n = width * H * 4; g = { W: width, H }; names.forEach((k, i) => { g[k] = b.subarray(10 + i * n, 10 + (i + 1) * n) }) } }
if (!g) { g = await light(subject, width); writeFileSync(keep, Buffer.concat([Buffer.from(key), ...names.map((k) => g[k])])) }
const t1 = Date.now(), pic = pencil(g, subject), out = subject.trim === false ? pic : trim(pic)
const beside = (list, gap = 0) => { const W = list.reduce((a, p) => a + p.W + gap, -gap), H = Math.max(...list.map((p) => p.H)), o = { W, H, data: new Uint8Array(W * H * 4).fill(255) }; let x = 0; for (const p of list) { for (let y = 0; y < p.H; y++) o.data.set(p.data.subarray(y * p.W * 4, (y + 1) * p.W * 4), (y * W + x) * 4); x += p.W + gap } return o }
if (tiny) { const q = square(out), row = (bg) => beside([144, 96, 72].map((w) => over(scale(q, w), bg))); writePng(join(here, 'work', label + '.png'), beside([over(scale(q, 420), '#f9f8f6'), row('#f9f8f6'), row('#1d1b18')])); writePng(join(here, 'out', label + '.png'), q) }
else {
  const [x, y, w, h] = arg('part') ? arg('part').split(',').map(Number) : [0, 0, 1, 1], see = cut(out, Math.round(x * out.W), Math.round(y * out.H), Math.round(w * out.W), Math.round(h * out.H)), v = scale(see, Math.min(see.W, 1000))
  writePng(join(here, full ? 'out' : 'work', label + (full ? '-look.png' : '.png')), arg('part') ? over(v, '#f9f8f6') : beside([over(v, '#f9f8f6'), over(v, '#1d1b18')]))
  if (full) writePng(join(here, 'out', label + '.png'), out)
}
console.log(`${label}: ${out.W}x${out.H} (height is ${(out.H / out.W).toFixed(2)} of width), ${pic.strokes} strokes, light ${((t1 - t0) / 1000).toFixed(1)} s, pencil and files ${((Date.now() - t1) / 1000).toFixed(1)} s`)
console.log('Look at:', join(here, full && !tiny ? 'out' : 'work', label + (full && !tiny ? '-look.png' : '.png')))
