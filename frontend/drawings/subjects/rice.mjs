// RICE (paddy): drooping golden ears, narrow leaves, a heap of paddy grains and a few polished white ones.
import { add, bez, cross, norm, r2, rnd } from '../engine/light.mjs'
const f = (x) => x.toFixed(3), v3 = (a) => `vec3(${a.map(f).join(',')})`, v4 = (a) => `vec4(${a.map(f).join(',')})`, m3 = (x, y, z) => `mat3(${v3(x)},${v3(y)},${v3(z)})`
const G = 8 // grains in a bunch
// an ear: thin branches leave the bending stalk on all sides and hang; each carries a row of grains
function ear({ path, from, branches, len, seed, A, push = 0.36 }) {
  const out = []
  for (let b = 0; b < branches; b++) {
    const s = from + (1 - from) * (b / (branches - 1)) ** 0.92 * 0.985, p0 = bez(path, s), t = norm(add(bez(path, Math.min(1, s + 0.01)), bez(path, s - 0.01), -1))
    const u = norm(cross(t, [0.13, 0.2, 1])), w = cross(t, u), az = b * 2.4 + seed + 0.6 * r2(b + seed * 9), last = b === branches - 1
    let dir = norm(add(add(t, u, last ? 0 : push * Math.cos(az)), w, last ? 0 : push * Math.sin(az))), p = p0; const step = (len * (1 - 0.42 * (b / (branches - 1))) * (0.9 + 0.2 * rnd(b * 3 + seed))) / G, pts = [p0], grains = []
    for (let g = 0; g < G; g++) {
      const n = b * 31 + g * 7 + seed * 101; dir = norm(add(add(dir, [0, -1, 0], 0.17), [r2(n), 0, r2(n + 1)], 0.05)); p = add(p, dir, step)
      const q1 = norm(cross(dir, [0.3, 0.1, 1])), q2 = cross(dir, q1), sa = g * Math.PI + az + 0.9 * r2(n + 2), side = add(q1.map((v) => v * Math.cos(sa)), q2, Math.sin(sa)), a = A * (0.92 + 0.16 * rnd(n + 3))
      const gd = norm(add(add(dir, side, g === G - 1 ? 0.05 : 0.34 + 0.12 * r2(n + 4)), [0, -1, 0], 0.12)); grains.push({ c: add(add(p, side, 0.035), gd, a * 0.95), d: gd, roll: rnd(n + 5) * 6.28, a, kind: 0 }); if (g === 2 || g === 5 || g === 7) pts.push(p)
    }
    out.push({ grains, pts })
  }
  return out
}
// move grains apart where they run into each other
function settle(grains, times, R, floor, hill) {
  const ends = (g) => [add(g.c, g.d, -g.a * 0.62), add(g.c, g.d, g.a * 0.62)]
  for (let k = 0; k < times; k++) for (let i = 0; i < grains.length; i++) for (let j = i + 1; j < grains.length; j++) {
    const a = grains[i], b = grains[j]; if (Math.hypot(...add(a.c, b.c, -1)) > a.a + b.a) continue
    let best = 9, dv = null; for (const x of [...ends(a), a.c]) for (const y of [...ends(b), b.c]) { const d = add(x, y, -1), l = Math.hypot(...d); if (l < best) { best = l; dv = d } }
    const need = R * 1.75 - best; if (need > 0) { const n = norm(best < 1e-3 ? [r2(i), 0.5, r2(j)] : dv); if (!a.still) a.c = add(a.c, n, need * 0.3); if (!b.still) b.c = add(b.c, n, -need * 0.3) }
    if (floor) for (const g of [a, b]) if (g.c[1] < R * 0.85) g.c[1] = R * 0.85
    if (hill && j === grains.length - 1) { const u = (a.c[0] - hill.at[0]) / hill.rx, v = (a.c[2] - hill.at[2]) / hill.rz, k = Math.hypot(u, v), y = hill.h * Math.max(0, 1 - k * k) ** 0.9 + 0.045; a.c[1] += (Math.max(R * 0.85, y) - a.c[1]) * 0.35; if (k > 1.04) { a.c[0] -= u * 0.06; a.c[2] -= v * 0.06 } }
  }
}
function heap({ at, rx, rz, h, n, A, seed }) {
  const g = []; for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) ** 0.55, ph = i * 2.39996 + 0.5 * r2(i + seed), k = q * (1.03 + 0.10 * r2(i * 3 + seed)), x = Math.cos(ph) * k, z = Math.sin(ph) * k, y = h * Math.max(0, 1 - k * k) ** 0.9 + 0.035
    const yaw = rnd(i * 5 + seed) * 6.28, d0 = [Math.cos(yaw), 0, Math.sin(yaw)], slope = -(2 * h * (x * d0[0] / rx + z * d0[2] / rz)) * (k < 1 ? 1 : 0), d = norm([d0[0], slope * 0.8 + 0.22 * r2(i * 7 + seed), d0[2]]); g.push({ c: [at[0] + x * rx, Math.max(0.045, y), at[2] + z * rz], d, roll: rnd(i * 11 + seed) * 6.28, a: A * (0.92 + 0.18 * rnd(i * 13 + seed)), kind: 0 }) }
  return g
}
// bunches of near neighbours: a wide bunch would cast a false shadow around itself (its ball counts as "something near")
const bunches = (list) => { const b = [], left = [...list]; while (left.length) { const c = left[0].c, near = left.map((g) => [Math.hypot(...add(g.c, c, -1)), g]).sort((x, y) => x[0] - y[0]).slice(0, G).map((x) => x[1]); b.push({ grains: near, pts: null }); for (const g of near) left.splice(left.indexOf(g), 1) } return b }
const leavesOf = (list) => list.map((l, i) => { const x = norm(l.dir), z = norm(cross(x, l.up)), y = cross(z, x); return `${i ? 'else ' : ''}if(i==${i}){o.c=${v3(l.c)};o.m=${m3(x, y, z)};o.L=${f(l.L)};o.W=${f(l.W)};o.k=${f(l.k)};o.tw=${f(l.tw)};o.ph=${f(i * 3.1 + 1)};}` }).join('\n ')
const shapes = ({ ears, stems, piles = [], mound, leaves, R = 0.052, fat = 1 }) => {
  const all = [...ears, ...piles]; for (const b of all) while (b.grains.length < G) b.grains.push({ ...b.grains[0], a: 0.001 })
  const gs = all.flatMap((b) => b.grains), balls = all.map((b) => { const pts = [...b.grains.map((g) => g.c), ...(b.pts ?? [])], c = [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2); return [...c, Math.max(...b.grains.map((g) => Math.hypot(...add(g.c, c, -1)) + g.a), ...(b.pts ?? []).map((p) => Math.hypot(...add(p, c, -1)) + 0.03))] }).map((q) => (q[3] > 0.5 && q[1] < 0.45 ? [q[0], q[1], q[2], 20] : q))
  const NE = ears.length, SEG = 16, sp = stems.flatMap((s) => Array.from({ length: SEG + 1 }, (_, i) => bez(s.path, i / SEG)))
  return /* glsl */ `
#define NG ${all.length}
#define NE ${NE}
#define NL ${leaves.length}
const vec4 BL[NG]=vec4[NG](${balls.map(v4).join(',')});
const vec4 GA[NG*8]=vec4[NG*8](${gs.map((g) => v4([...g.c, g.roll + 10 * g.kind])).join(',')});
const vec4 GB[NG*8]=vec4[NG*8](${gs.map((g) => v4([...g.d, g.a])).join(',')});
const vec3 BR[NE*4]=vec3[NE*4](${ears.flatMap((b) => b.pts).map(v3).join(',')});
const vec3 SP[${sp.length}]=vec3[${sp.length}](${sp.map(v3).join(',')});
struct Leaf{vec3 c;mat3 m;float L,W,k,tw,ph;};
Leaf leaf(int i){Leaf o;
 ${leavesOf(leaves)}
 return o;}
const float R0=${f(R)};
vec3 grainQ(vec3 p,int i,out float A,out float kind){vec4 a=GA[i],b=GB[i];kind=floor(a.w/10.);float ro=a.w-10.*kind;vec3 y=normalize(cross(b.xyz,vec3(.23,.31,.92))),z=cross(b.xyz,y),v=p-a.xyz;A=b.w;vec3 q=vec3(dot(v,b.xyz),dot(v,y),dot(v,z));q.yz=rot(ro)*q.yz;return q;}
float grainD(vec3 p,int i){float A,kd;vec3 q=grainQ(p,i,A,kd);float r=${f(fat)}*R0*A/.15;
 if(kd>.5){float x=q.x/A;return sdEll(q-vec3(0.,.012*x*x,0.),vec3(A*.88,r*.86,r*.74))+.010*smoothstep(.45,.75,x)*smoothstep(-.02,.03,q.y);}
 float x=q.x/A;q.y-=.010*(1.-x*x);float d=sdEll(q,vec3(A,r,r*.80));float a=atan(q.z,q.y);d-=.0022*cos(a*8.)*smoothstep(1.,.6,abs(x));
 d=smin(d,length(vec3(max(abs(q.x-A*.96)-A*.10,0.),q.y+.006,q.z))-.007,.02);return smin(d,length(vec3(max(abs(q.x+A*.93)-A*.09,0.),q.y,q.z))-.019,.014);}
vec3 flatten(vec3 p,Leaf o,out float ta){vec3 q=(p-o.c)*o.m;q.yz=rot(o.tw*q.x)*q.yz;float g=sign(o.k),r=1./abs(o.k),a=atan(q.x,r-g*q.y);float s=a*r,h=g*(r-length(vec2(q.x,r-g*q.y)));ta=a*g;
 float e=sqrt(q.z*q.z+.0006)*.45+.02*sin(s*5.+o.ph)*q.z/o.W;return vec3(s,h-e,q.z);}
float leafW(float x,float W){x=sat(x);return W*(.55+.45*smoothstep(0.,.25,x))*pow(max(1.-pow(x,2.6),0.),.9)+.003;}
float leafD(vec3 p,Leaf o){float ta;vec3 q=flatten(p,o,ta);float x=q.x/o.L;float side=max(abs(q.z)-leafW(x,o.W),max(-q.x,q.x-o.L)),sl=abs(q.y)-.008-.012*exp(-q.z*q.z*2500.)*(1.-x);return (length(max(vec2(side,sl),0.))+min(max(side,sl),0.))*.8;}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
 for(int g=O;g<NG;g++){float b=length(p-BL[g].xyz)-BL[g].w;if(b>.12){r.x=min(r.x,b);continue;}
  for(int j=O;j<8;j++){int i=g*8+j;float d=length(p-GA[i].xyz)-GB[i].w;if(d>.10){r.x=min(r.x,d);continue;}d=grainD(p,i);if(d<r.x)r=vec2(d,(GA[i].w>9.5?14.+mod(float(i),2.):1.+mod(float(i),6.))+float(i)*.001);}
  if(g<NE)for(int j=O;j<3;j++){float d=sdCone(p,BR[g*4+j],BR[g*4+j+1],.016-.002*float(j),.014-.002*float(j));if(d<r.x)r=vec2(d,8.);}}
 for(int e=O;e<${stems.length};e++){for(int j=O;j<${SEG};j++){float t=float(j)/${SEG}.;float d=sdCone(p,SP[e*${SEG + 1}+j],SP[e*${SEG + 1}+j+1],mix(.045,.018,t),mix(.045,.018,t+.0625));if(d<r.x)r=vec2(d,7.);}}
 for(int i=O;i<NL;i++){float d=leafD(p,leaf(i));if(d<r.x)r=vec2(d,10.+float(i));}
 ${mound ? `{vec3 q=p-${v3([mound.at[0], -0.04, mound.at[2] - 0.05])};float d=sdEll(q,vec3(${f(mound.rx * 0.8)},${f(mound.h * 0.84 + 0.02)},${f(mound.rz * 0.64)}));if(d<r.x)r=vec2(d,9.);}` : ''}
 return r;}
float bump(vec3 p,float id){
 if(id<6.6){int i=int(fract(id)*1000.+.5);float A,k;vec3 q=grainQ(p,i,A,k);float a=atan(q.z,q.y),x=q.x/A;return .0045*pow(.5+.5*cos(a*8.),1.5)*smoothstep(1.,.7,abs(x))-.006*smoothstep(.22,.05,abs(abs(a)-1.75))*smoothstep(.95,.6,abs(x))+.004*vnoise(vec3(q.x*30.,a*9.,float(i)))+.0025*vnoise(vec3(q*120.));}
 if(id<8.6)return .004*vnoise(p*vec3(60.,14.,60.));if(id<9.6)return .02*vnoise(p*22.);
 if(id<13.5){Leaf o=leaf(int(id-9.5));float ta;vec3 q=flatten(p,o,ta);return .0035*cos(q.z/o.W*26.)+.004*vnoise(vec3(q.x*4.,q.z*60.,1.));}
 return .003*vnoise(p*30.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<6.6){int i=int(fract(id)*1000.+.5);float A,kd;vec3 q=grainQ(p,i,A,kd);float a=atan(q.z,q.y),x=q.x/A,h=h11(float(i)*1.7+3.),h2=h11(float(i)*2.9+8.),s=vnoise(vec3(q.x*16.,a*7.,float(i))),s2=vnoise(vec3(q.x*50.,a*16.,float(i)));
  u.deep=rgb(0x7d5418);u.dark=rgb(0xc08c30);u.mid=rgb(0xe6b54c);u.light=rgb(0xf8db82);u.hi=rgb(0xfff9e2);u.refl=rgb(0xecbe64);
  u.mid=mix(u.mid,rgb(0xedc768),h);u.light=mix(u.light,rgb(0xfae6a4),h2);if(h>.80){u.mid=mix(u.mid,rgb(0xbfb050),.6);u.dark=mix(u.dark,rgb(0x8c7a2c),.6);u.light=mix(u.light,rgb(0xe0d684),.6);}if(h2>.84){u.mid=mix(u.mid,rgb(0xd29240),.5);u.light=mix(u.light,rgb(0xe2ab60),.5);}
  float rib=pow(.5+.5*cos(a*8.),2.),seam=smoothstep(.16,.04,abs(abs(a)-1.75))*smoothstep(.95,.6,abs(x));
  u.gloss=.45;u.gpow=14.;u.contrast=1.12;u.detail=1.15;u.reflA=.6;u.lift=.07+(h-.5)*.14+(s-.5)*.28+(s2-.5)*.14+.10*rib-.20*seam;
  float base=smoothstep(-.80,-.90,x),tip=smoothstep(.84,.98,x);u.mid=mix(u.mid,rgb(0xe6cf8c),base);u.light=mix(u.light,rgb(0xf6e8ba),base);u.lift-=.22*smoothstep(.05,.01,abs(x+.79));u.mid=mix(u.mid,rgb(0x9a5a20),tip*.8);u.dark=mix(u.dark,rgb(0x6e3f14),tip*.8);u.light=mix(u.light,rgb(0xcf9240),tip*.7);
  u.dir=GB[i].xyz+.12*(s-.5)*cross(n,GB[i].xyz);u.len=.24;u.fine=.9;return;}
 if(id<8.6){float s=vnoise(p*vec3(40.,9.,40.));float low=smoothstep(1.9,.6,p.y);u.deep=rgb(0x6f5418);u.dark=rgb(0xa8863a);u.mid=rgb(0xd0b058);u.light=rgb(0xe9d48c);u.hi=rgb(0xfff8dc);u.refl=rgb(0xd6b45c);if(id<7.6){u.mid=mix(u.mid,rgb(0xb0b552),low);u.dark=mix(u.dark,rgb(0x7e8c34),low);u.light=mix(u.light,rgb(0xd8da90),low);}
  u.lift=(s-.5)*.3;u.gloss=.4;u.contrast=1.2;u.dir=vec3(.1,1.,0.);u.len=.35;return;}
 if(id<9.6){float s=vnoise(p*26.);u.deep=rgb(0x6a4414);u.dark=rgb(0x96681f);u.mid=rgb(0xbd8c36);u.light=rgb(0xdfb45c);u.hi=rgb(0xf4d894);u.refl=rgb(0xc08a3c);u.lift=-.18+(s-.5)*.4;u.gloss=.1;u.len=.15;return;}
 if(id<13.5){Leaf o=leaf(int(id-9.5));float ta;vec3 q=flatten(p,o,ta);float x=q.x/o.L,s=vnoise(vec3(q.x*2.5,q.z*46.,o.ph)),s2=vnoise(vec3(q.x*1.6,q.z*8.,o.ph+3.));bool back=q.y<0.;
  u.deep=rgb(0x4d6a20);u.dark=rgb(0x7f9c34);u.mid=rgb(0xb2c556);u.light=rgb(0xdae394);u.hi=rgb(0xfafbe0);u.refl=rgb(0xb4c25a);float dry=smoothstep(.45,1.,x+.35*(s2-.5));u.mid=mix(u.mid,rgb(0xd6b95e),dry);u.dark=mix(u.dark,rgb(0xa8873a),dry);u.light=mix(u.light,rgb(0xecdc9c),dry);
  if(back){u.mid=mix(u.mid,rgb(0xb9c47a),.5);u.light=mix(u.light,rgb(0xdfe4ac),.5);}
  float mr=smoothstep(.016,.004,abs(q.z));u.mid=mix(u.mid,rgb(0xe6e9ae),mr*.8);u.light=mix(u.light,rgb(0xf6f6d6),mr*.8);u.lift=(s-.5)*.34+.10*mr+.12;u.gloss=.5;u.gpow=16.;u.contrast=1.15;float th=sat(-dot(n,uL));u.lift+=.16*th;
  u.dir=o.m*vec3(cos(ta),sin(ta),0.);u.len=.55;u.fine=.5;return;}
 int i=int(fract(id)*1000.+.5);float A,kd;vec3 q=grainQ(p,i,A,kd);float s=vnoise(vec3(q.x*20.,q.y*70.,float(i))),x=q.x/A,h=h11(float(i)*3.1);
 u.deep=rgb(0x9c8c70);u.dark=rgb(0xc9bda0);u.mid=rgb(0xeae3cf);u.light=rgb(0xfaf7ec);u.hi=rgb(0xffffff);u.refl=rgb(0xf0e4c4);u.gloss=.8;u.gpow=26.;u.contrast=.9;u.lift=.12+(s-.5)*.22+.10*smoothstep(.4,.0,abs(x+.1))*(h-.2);u.lift-=.14*smoothstep(.6,.85,x)*smoothstep(-.01,.02,q.y);u.dir=GB[i].xyz;u.len=.2;u.fine=.8;
}` }
const pencils = ['#fffdf2', '#fff4d4', '#fbe6ac', '#f7d684', '#f3c45c', '#ecb044', '#df9a30', '#cc8424', '#b56e1c', '#985816', '#784212', '#56300e', '#e8d9a8', '#c9b45c', '#a89a40', '#7c7a2c', '#e4e9b4', '#c4cf74', '#a2b44c', '#7c9434', '#586e26', '#3c4e1c', '#efe9d8', '#cfc4aa', '#a3957a']
const husk = { color: ['#8a5216', '#9c6420', '#6e3f12'], w: 1.5, search: 0.1, press: 0.6 }, blade = { color: ['#55702a', '#6c8434', '#465c20'], w: 1.7, search: 0.35, press: 0.65 }, white = { color: ['#a8987a', '#8f8064'], w: 1.4, search: 0.05, press: 0.55 }
const husks = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, husk]))
const E1 = [[-1.72, 0.04, 0.0], [-1.05, 2.3, -0.4], [0.55, 4.0, -0.5], [1.95, 1.5, 0.0]], E2 = [[-1.5, 0.04, 0.2], [-0.85, 1.7, 0.0], [0.0, 2.75, 0.0], [0.86, 1.32, 0.3]], E3 = [[-1.6, 0.04, -0.15], [-1.2, 2.2, -0.3], [-1.75, 3.35, -0.2], [-2.05, 1.4, 0.25]]
const MOUND = { at: [0.72, 0, 0.85], rx: 1.2, rz: 0.75, h: 0.42 }
const ears = [...ear({ path: E1, from: 0.44, branches: 11, len: 1.0, seed: 2, A: 0.165, push: 0.5 }), ...ear({ path: E2, from: 0.5, branches: 8, len: 0.92, seed: 5, A: 0.165, push: 0.46 }), ...ear({ path: E3, from: 0.52, branches: 8, len: 0.92, seed: 8, A: 0.165, push: 0.46 })]
settle(ears.flatMap((e) => e.grains), 14, 0.06)
const pile = heap({ ...MOUND, n: 152, A: 0.165, seed: 3 }); settle(pile, 14, 0.05, true, MOUND)
// a front row that closes the foot of the heap
for (let i = 0; i < 24; i++) { const a = 0.12 + (Math.PI - 0.24) * ((i + 0.5) / 24) + 0.05 * r2(i + 70), k = i % 2 ? 0.98 + 0.05 * r2(i + 90) : 0.8 + 0.05 * r2(i + 90), yaw = a + 1.57 + 0.9 * r2(i + 50); pile.push({ c: [MOUND.at[0] + Math.cos(a) * k * MOUND.rx, i % 2 ? 0.05 : 0.17, MOUND.at[2] + Math.sin(a) * k * MOUND.rz], d: norm([Math.cos(yaw), 0.15 * r2(i + 30), Math.sin(yaw)]), roll: rnd(i + 60) * 6.28, a: 0.165 * (0.92 + 0.16 * rnd(i + 20)), kind: 0 }) }
settle(pile, 6, 0.05, true, MOUND)
const flat = (list, kind, A) => list.map(([x, z, yaw], i) => ({ c: [x, kind ? 0.04 : 0.046, z], d: [Math.cos(yaw), 0, Math.sin(yaw)], roll: kind ? 1.57 + 0.3 * r2(i) : rnd(i + 40) * 6, a: A * (0.94 + 0.12 * rnd(i * 3 + 9)), kind }))
const strays = flat([[-1.45, 0.88, 0.4], [-0.72, 1.62, 2.3], [2.0, 1.5, 0.7], [0.1, 1.85, 0.2], [-1.8, 1.08, 2.6]], 0, 0.165), polished = flat([[-1.38, 1.25, 0.5], [-1.1, 1.02, 2.2], [-0.95, 1.42, 0.1], [-0.66, 1.2, 1.1], [-1.5, 1.62, 2.7], [-0.5, 1.78, 2.5], [-0.30, 1.5, 0.35], [-1.08, 1.74, 0.5], [-1.85, 1.4, 1.3], [-0.45, 1.0, 0.2]], 1, 0.15)
export default {
  aspect: 0.88, seed: 9,
  camera: { eye: [0, 6.4, 13.6], at: [-0.04, 1.04, 0.1], fov: 20.5 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.26, 1, -0.1], step: 0.85,
  shapes: shapes({ ears, stems: [{ path: E1 }, { path: E2 }, { path: E3 }], piles: [...bunches(pile), ...bunches(strays), ...bunches(polished)], mound: MOUND, leaves: [
    { c: [-1.42, 0.85, -0.12], dir: [0.42, 0.9, -0.1], up: [-0.6, 0.3, 0.74], L: 2.9, W: 0.1, k: -0.5, tw: 0.3 },
    { c: [-1.6, 0.6, 0.05], dir: [-0.12, 0.98, 0.1], up: [0.62, 0.2, 0.75], L: 1.45, W: 0.095, k: -0.8, tw: -0.35 },
  ] }),
  pencils,
  edges: { ...husks, 7: { color: ['#8a7230', '#6f7a2c'], w: 1.4, search: 0.1 }, 8: { color: ['#8a6a24'], w: 1.2, search: 0, press: 0.5 }, 10: blade, 11: blade, 14: white, 15: white },
  ground: { cast: 0.14, amount: 1, reach: 0.5, tint: ['#d99a3c', '#b8762a', '#c9b45c'], tintShare: 0.24 },
}

// one bent ear with large grains
const E0 = [[-1.2, -1.45, 0], [-1.15, 1.35, 0], [0.35, 2.25, 0], [0.95, 0.15, 0.2]].map((p) => add(p, [0, 6, 0]))
const one = ear({ path: E0, from: 0.46, branches: 6, len: 1.32, seed: 4, A: 0.28, push: 0.56 }); settle(one.flatMap((e) => e.grains), 24, 0.1)
const thick = { color: ['#7a4812', '#8f5a1a'], w: 2.2, search: 0, press: 0.75 }
export const small = {
  aspect: 1, seed: 9,
  camera: { eye: [0, 7.6, 13.6], at: [0.0, 6.2, 0], fov: 15.1 },
  light: [-0.5, 1, 0.6], step: 0.8,
  shapes: shapes({ ears: one, stems: [{ path: E0 }], R: 0.047, leaves: [{ c: [-1.13, 5.35, -0.05], dir: [-0.02, 0.99, 0], up: [0.7, 0.1, 0.7], L: 1.35, W: 0.15, k: -0.45, tw: -0.3 }] }).replace('mix(.045,.018,t)', 'mix(.075,.04,t)').replace('mix(.045,.018,t+.0625)', 'mix(.075,.04,t+.0625)').replace('(.55+.45*smoothstep(0.,.25,x))', '(.25+.75*smoothstep(0.,.35,x))').replace('u.contrast=1.12', 'u.contrast=1.2').replace('u.lift=.07+(h-.5)*.14', 'u.lift=.23+(h-.5)*.18'),
  pencils,
  edges: { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, thick])), 7: { color: ['#6f7a2c', '#8a7230'], w: 2, search: 0 }, 8: { color: ['#8a6a24'], w: 1.4, search: 0 }, 10: { color: ['#55702a', '#6c8434'], w: 2.2, search: 0, press: 0.8 } },
  ground: { amount: 0 },
}
