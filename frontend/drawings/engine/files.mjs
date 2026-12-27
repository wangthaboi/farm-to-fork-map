// FILES: cut off the empty border, and save see-through webp pictures (made by Chrome, so no package is needed).
import { writeFileSync } from 'node:fs'
import { openChrome } from './light.mjs'
import { png, scale } from './png.mjs'
export function trim({ W, H, data }, room = 0.012) {
  let a = W, b = 0, c = H, d = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 14) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y }
  const m = Math.round(W * room); a = Math.max(0, a - m); b = Math.min(W - 1, b + m); c = Math.max(0, c - m); d = Math.min(H - 1, d + m)
  return cut({ W, H, data }, a, c, b - a + 1, d - c + 1)
}
export function cut({ W, data }, x, y, w, h) { const o = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) o.set(data.subarray(((y + j) * W + x) * 4, ((y + j) * W + x + w) * 4), j * w * 4); return { W: w, H: h, data: o } }
// the picture in the middle of a square, filling it
export function square(p) { const s = Math.max(p.W, p.H), o = new Uint8Array(s * s * 4), x = (s - p.W) >> 1, y = (s - p.H) >> 1; for (let j = 0; j < p.H; j++) o.set(p.data.subarray(j * p.W * 4, (j + 1) * p.W * 4), ((y + j) * s + x) * 4); return { W: s, H: s, data: o } }
// The see-through layer in 8 steps looks the same and halves the file.
const steps = ({ W, H, data }) => { const o = Uint8Array.from(data); for (let i = 3; i < o.length; i += 4) o[i] = o[i] < 14 ? 0 : Math.round((Math.round((o[i] / 255) * 7) / 7) * 255); return { W, H, data: o } }
// jobs: [{ file, pic, width, quality }]; returns the size of each file in bytes
export async function webp(jobs) {
  const page = await openChrome(120000), sizes = []
  try {
    for (const { file, pic, width, quality = 0.7 } of jobs) {
      const small = steps(scale(pic, Math.min(width, pic.W))), b64 = png(small).toString('base64')
      const out = await page.js(`(async()=>{const b=await(await fetch('data:image/png;base64,${b64}')).blob(),i=await createImageBitmap(b,{premultiplyAlpha:'none'}),c=new OffscreenCanvas(i.width,i.height);c.getContext('2d').drawImage(i,0,0);const w=new Uint8Array(await(await c.convertToBlob({type:'image/webp',quality:${quality}})).arrayBuffer());let s='';for(let k=0;k<w.length;k+=8192)s+=String.fromCharCode.apply(null,w.subarray(k,k+8192));return btoa(s)})()`)
      const bytes = Buffer.from(out, 'base64'); writeFileSync(file, bytes); sizes.push(bytes.length)
    }
  } finally { await page.close() }
  return sizes
}
