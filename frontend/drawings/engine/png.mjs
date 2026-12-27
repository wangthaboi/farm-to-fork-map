// EXPORT: write PNG files, scale pictures down well, and put a see-through picture on a colour.
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
const TABLE = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
const chunk = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8); return b }
export const writePng = (file, pic) => writeFileSync(file, png(pic))
export function png({ W, H, data }) {
  const row = W * 4, raw = Buffer.alloc((row + 1) * H)
  for (let y = 0; y < H; y++) { // "Paeth" filter: smallest for pictures
    const o = y * (row + 1); raw[o] = 4
    for (let x = 0; x < row; x++) { const i = y * row + x, a = x > 3 ? data[i - 4] : 0, b = y ? data[i - row] : 0, c = x > 3 && y ? data[i - row - 4] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); raw[o + 1 + x] = data[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 8 })), chunk('IEND', Buffer.alloc(0))])
}
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
const srgb = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
// Area average in linear light with premultiplied alpha, then a touch of sharpening so small sizes stay crisp.
export function scale({ W, H, data }, w, sharpen = 0.35) {
  const h = Math.round((H * w) / W), k = W / w, tmp = new Float32Array(w * H * 4), out = new Float32Array(w * h * 4)
  const weights = (n, from) => Array.from({ length: n }, (_, i) => { const a = i * k, b = Math.min(from, a + k), l = []; for (let j = Math.floor(a); j < b; j++) l.push([j, (Math.min(b, j + 1) - Math.max(a, j)) / (b - a)]); return l })
  const wx = weights(w, W), wy = weights(h, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; for (const [j, q] of wx[x]) { const i = (y * W + j) * 4, a = (data[i + 3] / 255) * q; tmp[o] += lin[data[i]] * a; tmp[o + 1] += lin[data[i + 1]] * a; tmp[o + 2] += lin[data[i + 2]] * a; tmp[o + 3] += a } }
  for (let y = 0; y < h; y++) for (const [j, q] of wy[y]) for (let i = 0, a = y * w * 4, b = j * w * 4; i < w * 4; i++) out[a + i] += tmp[b + i] * q
  const res = new Uint8Array(w * h * 4), at = (x, y, c) => out[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + c]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = [0, 0, 0, 0]
    for (let c = 0; c < 4; c++) { const m = out[i + c], n = (at(x - 1, y, c) + at(x + 1, y, c) + at(x, y - 1, c) + at(x, y + 1, c)) / 4; v[c] = Math.max(0, m + (m - n) * sharpen) }
    const a = Math.min(1, v[3]); for (let c = 0; c < 3; c++) res[i + c] = a > 0.002 ? Math.min(255, srgb(Math.min(1, v[c] / a)) + 0.5) : 0; res[i + 3] = a * 255 + 0.5
  }
  return { W: w, H: h, data: res }
}
export function over({ W, H, data }, hex) {
  const p = parseInt(hex.slice(1), 16), bg = [p >> 16, (p >> 8) & 255, p & 255], out = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3] / 255; for (let c = 0; c < 3; c++) out[i + c] = data[i + c] * a + bg[c] * (1 - a) + 0.5; out[i + 3] = 255 }
  return { W, H, data: out }
}
