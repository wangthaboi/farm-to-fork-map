// PENCIL: turns the light stage into thousands of coloured-pencil strokes on toothy paper.
// Every stroke picks, from the subject's box of pencils, the one that brings the paper closest to
// the colour wanted under it, so layers build from pale to dark until the drawing matches the light.
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] }
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
export function rng(seed) { let s = seed >>> 0; const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; r.n = () => (r() + r() + r() + r() - 2) * 1.0; return r }

// smooth noise on a grid, any wavelength in x and y
function noise(W, H, wx, wy, seed) {
  const r = rng(seed), gw = Math.ceil(W / wx) + 3, gh = Math.ceil(H / wy) + 3, g = new Float32Array(gw * gh).map(() => r()), o = new Float32Array(W * H)
  for (let y = 0; y < H; y++) { const v = y / wy, j = v | 0, fy = v - j, ty = fy * fy * (3 - 2 * fy); for (let x = 0; x < W; x++) { const u = x / wx, i = u | 0, fx = u - i, tx = fx * fx * (3 - 2 * fx), k = j * gw + i; o[y * W + x] = mix(mix(g[k], g[k + 1], tx), mix(g[k + gw], g[k + gw + 1], tx), ty) } }
  return o
}
// Paper tooth: 0 = bottom of a hollow, 1 = top of a grain. Spread evenly so "pressure" means "share of paper touched".
export function tooth(W, H, S, seed, parts = [[1.55, 1.55, 0.9], [2.7, 2.5, 1], [5.2, 4.6, 0.75], [15, 13, 0.35]]) {
  const o = new Float32Array(W * H)
  parts.forEach(([x, y, a], k) => { const n = noise(W, H, Math.max(1, x * S), Math.max(1, y * S), seed + k * 97); for (let i = 0; i < o.length; i++) o[i] += (n[i] - 0.5) * a })
  const bins = new Uint32Array(4096), q = (v) => clamp(((v + 1.5) / 3) * 4095, 0, 4095) | 0
  for (const v of o) bins[q(v)]++
  const cdf = new Float32Array(4096); let s = 0; for (let i = 0; i < 4096; i++) { s += bins[i]; cdf[i] = s / o.length }
  for (let i = 0; i < o.length; i++) o[i] = cdf[q(o[i])]
  return o
}
export function blur(src, W, H, r) { // three box blurs
  let a = src, b = new Float32Array(W * H); const R = Math.max(1, Math.round(r * 0.58)); let c = new Float32Array(W * H)
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -R; x <= R; x++) s += a[o + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { b[o + x] = s / (2 * R + 1); s += a[o + Math.min(W - 1, x + R + 1)] - a[o + Math.max(0, x - R)] } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -R; y <= R; y++) s += b[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { c[y * W + x] = s / (2 * R + 1); s += b[Math.min(H - 1, y + R + 1) * W + x] - b[Math.max(0, y - R) * W + x] } }
    a = c; if (k < 2) c = k === 0 ? new Float32Array(W * H) : c
  }
  return a
}

export function pencil(g, subject) {
  const { W, H } = g, N = W * H, S = W / 1500, rand = rng((subject.seed ?? 1) * 7919 + 11)
  const pencils = subject.pencils.map(hex), paper = hex(subject.paper ?? '#fdfaf2')
  const T = [0, 1, 2].map((c) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = g.color[i * 4 + c] / 255; return a })
  const cov = new Float32Array(N), id = new Uint8Array(N), ax = new Float32Array(N), ay = new Float32Array(N), len = new Float32Array(N), fine = new Float32Array(N)
  for (let i = 0; i < N; i++) { const k = i * 4; cov[i] = g.color[k + 3] / 255; id[i] = cov[i] > 0 ? Math.round((g.info[k] / 255) * 32) : 0; ax[i] = g.guide[k] / 127.5 - 1; ay[i] = g.guide[k + 1] / 127.5 - 1; len[i] = g.guide[k + 2] / 255; fine[i] = g.guide[k + 3] / 255 }
  const grain = tooth(W, H, S, 5 + (subject.seed ?? 1))
  const open = tooth(W, H, S, 41 + (subject.seed ?? 1), [[1.3, 1.3, 1], [2.1, 1.9, 0.8], [4, 3.6, 0.3]]) // bare paper around the objects: finer, less filled
  // the drawing (on the objects) and the loose layer around them (see-through, premultiplied)
  const C = paper.map((p) => new Float32Array(N).fill(p)), O = [0, 1, 2, 3].map(() => new Float32Array(N))
  // ---- direction of detail (along the edges found in the light picture)
  const lum = new Float32Array(N); for (let i = 0; i < N; i++) lum[i] = cov[i] ? 0.35 * T[0][i] + 0.5 * T[1][i] + 0.15 * T[2][i] : 0.8
  const ls = blur(lum, W, H, 1.1 * S), xx = new Float32Array(N), xy = new Float32Array(N), mag = new Float32Array(N)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = ls[i + 1] - ls[i - 1], b = ls[i + W] - ls[i - W]; xx[i] = b * b - a * a; xy[i] = -2 * a * b; mag[i] = a * a + b * b }
  const dx = blur(xx, W, H, 2.4 * S), dy = blur(xy, W, H, 2.4 * S), dm = blur(mag, W, H, 2.4 * S)
  const bx = new Float32Array(N), by = new Float32Array(N)
  for (let i = 0; i < N; i++) { const m = Math.hypot(dx[i], dy[i]) + 1e-9, w = smooth(0.25, 0.8, m / (dm[i] + 1e-9)) * smooth(0.00002, 0.0006, dm[i]); bx[i] = mix(ax[i], dx[i] / m, w); by[i] = mix(ay[i], dy[i] / m, w) }

  // ---- one stroke
  const M = new Float32Array(N), touched = new Int32Array(400000), P = new Float32Array(4096); let nT = 0, count = 0
  const wob = new Float32Array(4096).map(() => rand())
  const wobble = (x) => { const i = Math.floor(x), f = x - i; return mix(wob[i & 4095], wob[(i + 1) & 4095], f * f * (3 - 2 * f)) }
  // walk from a seed both ways along a direction field; returns number of points in P (x, y pairs)
  function path(x, y, L, fx, fy, turn, bend, stop) {
    const st = Math.max(1.2, 2 * S), half = Math.max(1, Math.round(L / 2 / st)); let lo = half * 2, hi = lo
    for (let side = 0; side < 2; side++) {
      let px = x, py = y, i = (y | 0) * W + (x | 0), a0 = Math.atan2(fy[i], fx[i]) / 2 + (side ? Math.PI : 0)
      for (let k = 0; k < half; k++) {
        const a = a0 + turn + (side ? -bend : bend) * (k + 1); px += Math.cos(a) * st; py += Math.sin(a) * st
        if (px < 1 || py < 1 || px >= W - 1 || py >= H - 1) break
        const j = (py | 0) * W + (px | 0); if (stop && stop(j, k)) break
        let b = Math.atan2(fy[j], fx[j]) / 2; const d = Math.round((a0 - b) / Math.PI); b += d * Math.PI; a0 = Math.abs(b - a0) > 0.9 ? a0 : a0 + (b - a0) * 0.6
        if (side) { lo -= 1; Q[lo * 2] = px; Q[lo * 2 + 1] = py } else { hi += 1; Q[hi * 2] = px; Q[hi * 2 + 1] = py }
      }
    }
    Q[half * 4] = x; Q[half * 4 + 1] = y; const n = hi - lo + 1
    for (let k = 0; k < n * 2; k++) P[k] = Q[lo * 2 + k]
    return n
  }
  const Q = new Float32Array(8192)
  function mark(n, width, press, taper) { // rub the pencil along P into the mask
    nT = 0; const off = rand() * 4000, wr = 0.16 / S, r0 = width / 2
    for (let k = 0; k < n - 1; k++) {
      const x0 = P[k * 2], y0 = P[k * 2 + 1], x1 = P[k * 2 + 2], y1 = P[k * 2 + 3], u = (k + 0.5) / (n - 1)
      const end = Math.min(1, Math.min(u / taper, (1 - u) / (taper * 1.35))), e = Math.sqrt(end), r = Math.max(0.35, r0 * (0.35 + 0.65 * e)), pr = press * (0.25 + 0.75 * e) * (0.78 + 0.44 * wobble(off + k * 2 * S * wr))
      const vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy + 1e-6, R = r + 0.7
      const xa = Math.max(0, Math.floor(Math.min(x0, x1) - R)), xb = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + R)), ya = Math.max(0, Math.floor(Math.min(y0, y1) - R)), yb = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + R))
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        let t = ((x - x0) * vx + (y - y0) * vy) / vv; t = t < 0 ? 0 : t > 1 ? 1 : t
        const qx = x - x0 - vx * t, qy = y - y0 - vy * t, d = Math.sqrt(qx * qx + qy * qy), c = r + 0.5 - d; if (c <= 0) continue
        const v = pr * (c < 1 ? c : 1) * (1 - 0.35 * (d / (r + 0.5)) ** 2), i = y * W + x; if (M[i] === 0) { if (nT >= touched.length) continue; touched[nT++] = i } if (v > M[i]) M[i] = v
      }
    }
  }
  // how much colour the paper takes at this pressure
  const take = (x, h, soft) => { const v = (x * (1 + soft) - (1 - h)) / soft; return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v) }
  function rub(col, hide, soft, where, rough = 0.5) { // where: 0 objects, 1 outside, 2 both
    count++
    for (let k = 0; k < nT; k++) {
      const i = touched[k], m = M[i]; M[i] = 0; const d = (m * (1 - rough) + take(m, (where === 1 ? open : grain)[i], soft) * rough) * hide; if (d <= 0.004) continue
      if (where !== 1 && cov[i] > 0) for (let c = 0; c < 3; c++) { const b = C[c][i], q = col[c] * (0.8 + 0.2 * b); C[c][i] = b + (q - b) * d }
      if (where !== 0 && cov[i] < 1) { for (let c = 0; c < 3; c++) O[c][i] = O[c][i] * (1 - d) + col[c] * d; O[3][i] = O[3][i] * (1 - d) + d }
    }
  }
  const want = [0, 0, 0], have = [0, 0, 0], shade = [0, 0, 0]
  function sample(n, goal) { let m = 0; want.fill(0); have.fill(0); const st = Math.max(1, (n / 10) | 0); for (let k = 0; k < n; k += st) { const i = (P[k * 2 + 1] | 0) * W + (P[k * 2] | 0); if (!cov[i]) continue; m++; for (let c = 0; c < 3; c++) { want[c] += goal[c][i]; have[c] += C[c][i] } } for (let c = 0; c < 3; c++) { want[c] /= m || 1; have[c] /= m || 1 } return m }
  // pick the pencil that helps most; a = how strongly the stroke will cover
  function choose(a, loose, exact) {
    let best = null, be = 1e9; const now = (want[0] - have[0]) ** 2 * 0.9 + (want[1] - have[1]) ** 2 * 1.3 + (want[2] - have[2]) ** 2 * 0.7
    for (const p of pencils) { let e = 0; for (let c = 0; c < 3; c++) { const q = p[c] * (0.8 + 0.2 * have[c]), r = want[c] - (have[c] + (q - have[c]) * a); e += r * r * (c === 1 ? 1.3 : c ? 0.7 : 0.9) } e *= 1 + loose * rand(); if (e < be) { be = e; best = p } }
    if (be >= now * 0.94) return 0
    for (let c = 0; c < 3; c++) { const need = clamp(have[c] + (want[c] - have[c]) / Math.max(a, 0.5)); shade[c] = clamp(mix(best[c], need, exact) + rand.n() * 0.018) }
    return Math.sqrt(now)
  }

  // ---- the first rub: a pale, bright version of each colour worked softly into the paper
  const under = [0, 1, 2].map(() => new Float32Array(N))
  for (let i = 0; i < N; i++) if (cov[i]) {
    const m = Math.max(T[0][i], T[1][i], T[2][i], 0.02), k = mix(m, Math.max(m, 0.97), 0.85) / m
    for (let c = 0; c < 3; c++) { const v = clamp(T[c][i] * k); under[c][i] = mix(v, paper[c], 0.22) }
    const d = 0.5 + 0.45 * take(0.8, grain[i], 0.6); for (let c = 0; c < 3; c++) C[c][i] = mix(paper[c], under[c][i], d)
  }
  // seeds spread evenly in random order
  function* seeds(step) {
    const gw = Math.ceil(W / step), gh = Math.ceil(H / step), n = gw * gh, order = new Uint32Array(n); for (let i = 0; i < n; i++) order[i] = i
    for (let i = n - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t }
    for (let k = 0; k < n; k++) { const x = ((order[k] % gw) + rand()) * step, y = (((order[k] / gw) | 0) + rand()) * step; if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) yield [x, y] }
  }
  const goalAt = (q) => [0, 1, 2].map((c) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) if (cov[i]) o[i] = mix(under[c][i], T[c][i], q); return o })
  // ---- layers, pale and broad to dark and fine
  const layers = subject.layers ?? [
    { q: 0.4, step: 6, w: [4, 6.5], L: [50, 110], press: [0.35, 0.6], hide: 0.6, soft: 1, rough: 0.6, turn: 0.1, field: 'form', loose: 1, exact: 0.3 },
    { q: 0.75, step: 4.6, w: [2.6, 4], L: [34, 80], press: [0.4, 0.75], hide: 0.75, soft: 0.9, turn: 0.13, field: 'form', loose: 1, exact: 0.3, tol: 0.35 },
    { q: 0.95, step: 4, w: [2, 3.2], L: [22, 56], press: [0.45, 0.9], hide: 0.8, soft: 0.8, turn: 0.3, field: 'form', loose: 0.9, exact: 0.35, tol: 0.26 },
    { q: 1, step: 3, w: [1.6, 2.6], L: [12, 38], press: [0.5, 0.95], hide: 0.85, soft: 0.8, rough: 0.4, turn: 0.12, field: 'both', loose: 0.7, exact: 0.4, tol: 0.18, least: 0.06 },
    { q: 1, step: 2.4, w: [1.2, 2], L: [7, 24], press: [0.55, 1], hide: 0.9, soft: 0.8, rough: 0.35, turn: 0.1, field: 'both', loose: 0.5, exact: 0.45, tol: 0.14, least: 0.09 },
  ]
  for (const l of layers) {
    const goal = goalAt(l.q), fx = l.field === 'form' ? ax : bx, fy = l.field === 'form' ? ay : by, least = l.least ?? 0.03
    for (const [x, y] of seeds(l.step * S)) {
      const i = (y | 0) * W + (x | 0); if (cov[i] < 0.5) continue
      const me = id[i], g0 = goal[0][i], g1 = goal[1][i], g2 = goal[2][i], tol = l.tol ?? 9
      const L = mix(l.L[0], l.L[1], rand()) * S * (0.4 + 1.2 * len[i]), w = mix(l.w[0], l.w[1], rand()) * S, pr = mix(l.press[0], l.press[1], rand())
      const n = path(x, y, L, fx, fy, rand.n() * l.turn, rand.n() * 0.012, (j) => cov[j] < 0.4 || id[j] !== me || Math.abs(goal[0][j] - g0) * 0.7 + Math.abs(goal[1][j] - g1) + Math.abs(goal[2][j] - g2) * 0.5 > tol)
      if (n < 3 || !sample(n, goal)) continue
      const a = pr * l.hide * 0.85, err = choose(a, l.loose, l.exact); if (err < least) continue
      mark(n, w, pr * Math.min(1, 0.55 + err * 3.2), 0.3); rub(shade, l.hide, l.soft, 0, l.rough ?? 0.4)
    }
  }
  // ---- the hand showing: crisp single strokes a little darker or lighter than what is there, more of them in shadow
  { const v = { step: 4.4, w: [1.2, 2.4], L: [8, 26], hide: 0.52, amount: 1, ...subject.voice }
    for (const [x, y] of seeds(v.step * S)) {
      const i = (y | 0) * W + (x | 0); if (cov[i] < 0.6) continue; const l = lum[i], me = id[i]; if (rand() > v.amount * Math.min(1, 0.06 + 1.5 * (0.97 - l))) continue
      const g0 = T[0][i], g1 = T[1][i], n = path(x, y, mix(v.L[0], v.L[1], rand()) * S * (0.4 + 1.2 * len[i]), fine[i] > 0.75 ? bx : ax, fine[i] > 0.75 ? by : ay, rand.n() * 0.2, rand.n() * 0.02, (j) => cov[j] < 0.5 || id[j] !== me || Math.abs(T[0][j] - g0) + Math.abs(T[1][j] - g1) > 0.34); if (n < 4 || !sample(n, T)) continue
      const up = rand() < 0.36, k = up ? 0.6 + rand() * 0.3 : 1.2 + rand() * 0.6; let best = null, be = 9
      const goal = want.map((c, z) => clamp(up ? mix(c, under[z][i], k) : c ** k)) // darker by deepening the hue, never by adding grey
      for (const p of pencils) { const e = (p[0] - goal[0]) ** 2 + (p[1] - goal[1]) ** 2 * 1.3 + (p[2] - goal[2]) ** 2 * 0.7; if (e < be) { be = e; best = p } }
      for (let c = 0; c < 3; c++) shade[c] = clamp(mix(best[c], goal[c], 0.6)); mark(n, mix(v.w[0], v.w[1], rand()) * S, 0.5 + 0.5 * rand(), 0.42); rub(shade, v.hide, 0.8, 0, 0.6)
    } }
  // ---- edges: coloured contour, then a few loose searching strokes just outside
  const ids = Object.keys(subject.edges ?? {}).map(Number)
  for (const k of ids) {
    const e = { color: ['#8f3a14'], w: 2, press: 0.75, search: 0.5, ...subject.edges[k] }, m = new Float32Array(N), group = new Set([k, ...(e.with ?? [])])
    for (let i = 0; i < N; i++) m[i] = group.has(id[i]) ? cov[i] : 0
    const b = blur(m, W, H, 3.2 * S), tx = new Float32Array(N), ty = new Float32Array(N), rim = [], cols = e.color.map(hex)
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x, v = b[i]; if (v < 0.02 || v > 0.98) continue; const gx = b[i + 1] - b[i - 1], gy = b[i + W] - b[i - W]; const q = Math.hypot(gx, gy) + 1e-9; tx[i] = (gy * gy - gx * gx) / (q * q); ty[i] = (-2 * gx * gy) / (q * q); if (Math.abs(v - 0.5) < 0.12) rim.push(i) }
    const total = rim.length / (3 * S)
    for (let s = 0; s < total * (e.dense ?? 0.16); s++) {
      const i = rim[(rand() * rim.length) | 0], q = Math.hypot(b[i + 1] - b[i - 1], b[i + W] - b[i - W]) + 1e-9, nx = -(b[i + 1] - b[i - 1]) / q, ny = -(b[i + W] - b[i - W]) / q
      const loose = rand() < 0.16 * e.search, o = (loose ? 1 + rand() * 4 : rand.n() * 0.8 - 0.2) * S, x = (i % W) + nx * o, y = ((i / W) | 0) + ny * o; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) continue
      const n = path(x, y, (loose ? 60 + rand() * 120 : 40 + rand() * 90) * S, tx, ty, rand.n() * (loose ? 0.05 : 0.02), rand.n() * 0.004, (j) => !loose && b[j] < 0.02); if (n < 4) continue
      const c = cols[(rand() * cols.length) | 0]; for (let z = 0; z < 3; z++) shade[z] = clamp(c[z] + rand.n() * 0.03)
      const lit = clamp(lum[i]); mark(n, (loose ? 1 + rand() * 0.6 : 1.1 + rand() * (e.w - 1)) * S, (loose ? 0.2 + rand() * 0.25 : e.press * (0.35 + 0.5 * rand()) * (1.2 - 0.5 * lit)), 0.45); rub(shade, loose ? 0.6 : 0.75, 0.8, 2, 0.3)
    }
  }
  // ---- ground shadow: loose crossing hatching that thins out at its edge
  const gs = { colors: ['#4a4039', '#3d342e', '#584b41', '#4b4643'], dark: ['#2e2620', '#3a2f28', '#261f1a'], tint: ['#e8873a'], tintShare: 0.2, amount: 1, angles: [-0.1, 0.32, -0.62], ...subject.ground }
  const den = new Float32Array(N); for (let i = 0; i < N; i++) { const k = i * 4; den[i] = cov[i] < 1 ? clamp((g.ground[k] / 255) * (gs.cast ?? 0.5) + (g.ground[k + 1] / 255) * 0.9 - 0.035) * gs.amount : 0 }
  // let the shadow run under the objects so its edge is not pulled up at the outline
  const w1 = new Float32Array(N); for (let i = 0; i < N; i++) w1[i] = 1 - cov[i]; const db = blur(den, W, H, 5 * S), wb = blur(w1, W, H, 5 * S); for (let i = 0; i < N; i++) if (cov[i] > 0.02) den[i] = wb[i] > 0.01 ? db[i] / wb[i] : 0
  const gc = gs.colors.map(hex), gt = gs.tint.map(hex), gd = gs.dark.map(hex), flat = new Float32Array(N)
  // soft greys rubbed in first, then the separate lines you can count at the edge, then the dark under the object
  const hatch = [
    { step: 8, w: [3, 5.5], L: [50, 130], p: [0.2, 0.8], hide: 0.26, a: 0, rough: 0.75, from: 0.02, to: 0.6 }, { step: 8, w: [2.4, 4.4], L: [50, 120], p: [0.2, 0.8], hide: 0.26, a: 1, rough: 0.75, from: 0.02, to: 0.6 },
    { step: 10, w: [1.4, 2.4], L: [60, 160], p: [0.45, 0.4], hide: 0.42, a: 0, rough: 0.6, from: -0.05, to: 0.6 }, { step: 12, w: [1.3, 2.2], L: [50, 130], p: [0.45, 0.4], hide: 0.4, a: 1, rough: 0.6, from: -0.05, to: 0.7 }, { step: 13, w: [1.3, 2.1], L: [40, 110], p: [0.45, 0.4], hide: 0.4, a: 2, rough: 0.6, from: 0, to: 0.8 },
    { step: 6.5, w: [2, 4], L: [24, 70], p: [0.1, 0.85], hide: 0.4, a: 0, rough: 0.7, from: 0.4, to: 1, dark: true }, { step: 8, w: [1.8, 3.2], L: [24, 60], p: [0.1, 0.85], hide: 0.4, a: 1, rough: 0.7, from: 0.45, to: 1.05, dark: true }]
  for (const l of hatch) { const ang = gs.angles[l.a], fx = flat.slice().fill(Math.cos(2 * ang)), fy = flat.slice().fill(Math.sin(2 * ang))
    for (const [x, y] of seeds(l.step * S)) {
      const i = (y | 0) * W + (x | 0), d = den[i]; if (d < 0.04 || rand() > smooth(l.from, l.to, d)) continue
      const n = path(x, y, mix(l.L[0], l.L[1], rand()) * S, fx, fy, rand.n() * 0.13, rand.n() * 0.006, null); if (n < 4) continue
      const tint = rand() < gs.tintShare * (1.5 - d) && !l.dark, box = tint ? gt : l.dark ? gd : gc, c = box[(rand() * box.length) | 0]; for (let z = 0; z < 3; z++) shade[z] = clamp(c[z] + rand.n() * 0.025)
      mark(n, mix(l.w[0], l.w[1], rand()) * S, l.p[0] + l.p[1] * d, 0.22); rub(shade, tint ? l.hide * 1.25 : l.hide * 0.6, 1.1, 1, l.rough * 0.8)
    } }
  // ---- put the two layers together
  const data = new Uint8Array(N * 4)
  for (let i = 0; i < N; i++) { const a = cov[i], o = O[3][i] * (1 - a), t = a + o; if (t < 0.004) continue; for (let c = 0; c < 3; c++) data[i * 4 + c] = clamp((C[c][i] * a + O[c][i] * (1 - a)) / t) * 255 + 0.5; data[i * 4 + 3] = t * 255 + 0.5 }
  return { W, H, data, strokes: count }
}
