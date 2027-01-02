// CHHURPI: the hard smoked cheese of the hills: small blocks, ivory to amber brown, strung on a cord in a loop; three loose ones in front.
import { add, bez, cross, f, m3, norm, r2, rnd, v3 } from '../engine/light.mjs'
const arr = (t, name, l) => `const ${t} ${name}[${l.length}]=${t}[${l.length}](${l.join(',')});\n`
// n blocks on a ring of radius R, leaving a gap (degrees) where the bare cord shows; each has its own size, tilt and shade (0 ivory .. 1 dark)
function ring({ n, R, from, to, half, seed, y }) {
  return [...Array(n)].map((_, i) => {
    const a = ((from + ((to - from) * (i + 0.5)) / n) * Math.PI) / 180, h = half.map((v, k) => v * (1 + 0.13 * r2(seed + i * 3.3 + k))), out = [Math.cos(a), 0, Math.sin(a)], along = [-Math.sin(a), 0, Math.cos(a)]
    const roll = 0.34 * r2(seed + i * 5.1), x = norm(add(add(along, out, 0.16 * r2(seed + i * 7.7)), [0, 1, 0], 0.1 * r2(seed + i * 2.3))), up = norm(add(add([0, 1, 0], out, roll), x, -x[1])), z = cross(x, up)
    return { c: [out[0] * R, y + 0.02 * r2(i + seed), out[2] * R], x, y: up, z, h, k: rnd(seed * 1.9 + i * 4.7) }
  })
}
const loose = (c, yaw, h, k, tip = 0) => { const x = norm([Math.cos(yaw), tip, Math.sin(yaw)]), z = norm(cross(x, [0, 1, 0])); return { c, x, y: cross(z, x), z, h, k } }
const shapes = ({ blocks, R, Y, cord, knot, thick, pit, gap }) => `const int NB=${blocks.length},NS=${cord.length};\n` + arr('vec4', 'Bc', blocks.map((b) => `vec4(${v3(b.c)},${f(b.k)})`)) + arr('mat3', 'Bm', blocks.map((b) => m3(b.x, b.y, b.z))) + arr('vec3', 'Bh', blocks.map((b) => v3(b.h))) + arr('vec4', 'Sa', cord.map((s) => `vec4(${v3(s[0])},${f(s[2] ?? thick)})`)) + arr('vec4', 'Sb', cord.map((s) => `vec4(${v3(s[1])},${f(s[3] ?? 0)})`)) + /* glsl */ `
const float R=${f(R)},Y=${f(Y)},TK=${f(thick)}; const vec3 KN=${v3(knot)}; const vec2 GAP=vec2(${gap.map(f).join(',')});
int gB; vec3 gQ; // which block, and the place in its own space
float blockD(vec3 q,vec3 h,float k){float i=k*37.; q.y*=1.+.10*(k-.5)*q.x/h.x; q.z*=1.-.12*(fract(k*9.)-.5)*q.y/h.y; float d=sdBox(q,h,.075)+.045*(vnoise(q*2.6+i)-.5)+.016*(vnoise(q*8.+i)-.5); return d;}
vec2 map(vec3 p){vec2 r=vec2(9.,0.); gB=0;gQ=p;
 for(int i=O;i<NB;i++){vec3 q=p-Bc[i].xyz; vec3 h=Bh[i]; float b=length(q)-length(h)-.03; if(b>.12){r.x=min(r.x,b);continue;} q=q*Bm[i]; float d=blockD(q,h,Bc[i].w)*.9; if(d<r.x){r=vec2(d,1.+float(i));gB=i;gQ=q;}}
 float a=atan(p.z,p.x); float t=length(vec2(length(p.xz)-R,p.y-Y))-TK; if(a>GAP.x&&a<GAP.y)t=max(t,min(a-GAP.x,GAP.y-a)*R); if(t<r.x)r=vec2(t,28.); // the cord between the blocks
 float kb=length(p-KN)-${f(thick * 2.6)}; for(int i=O;i<NS;i++){float d=sdCaps(p,Sa[i].xyz,Sb[i].xyz,Sa[i].w); if(d<r.x)r=vec2(d,28.);}
 if(kb<.2){vec3 k=p-KN; float d=length(vec2(length(k.xy*vec2(1.,1.1))-TK*1.35,k.z))-TK*1.05; d=min(d,length(vec2(length(k.zy*vec2(.9,1.))-TK*1.3,k.x-TK*.5))-TK); if(d<r.x)r=vec2(d,29.);}
 return r;}
// the cord is two strands twisted: 1 on a strand, 0 in the groove; ax = the way the cord runs
float twist(vec3 p,out vec3 ax){float m=abs(length(vec2(length(p.xz)-R,p.y-Y))),s=atan(p.z,p.x)*R,g=atan(p.y-Y,length(p.xz)-R); ax=normalize(vec3(-p.z,0.,p.x));
 for(int i=O;i<NS;i++){vec3 a=Sa[i].xyz,d=Sb[i].xyz-a; float l=length(d),h=sat(dot(p-a,d)/(l*l)); vec3 e=p-a-d*h; float k=length(e)+(Sa[i].w<TK*.9?.02:0.); if(k<m){m=k;ax=d/l; vec3 x=normalize(cross(ax,vec3(0.,1.,0.)));s=Sb[i].w+h*l;g=atan(dot(e,cross(x,ax)),dot(e,x));}}
 return .5+.5*sin(2.*g-s*${(2.1 / thick).toFixed(2)});}
// small pits and a few short cracks from drying
float pits(vec3 q,float k){vec3 c=cell3(q*${pit.toFixed(1)}+k*40.); return smoothstep(.24,.08,c.x)*step(.86,c.z);}
float crack(vec3 q,float k){float a=q.z*.8+q.x*.5+.12*vnoise(q*6.+k*20.)+(k-.5)*.1; return smoothstep(.014,.002,abs(a))*step(.55,fract(k*5.))*smoothstep(.52,.64,vnoise(q*3.3+k*9.));}
float bump(vec3 p,float id){vec3 ax; if(id>27.5)return ${f(thick * 0.34)}*sqrt(twist(p,ax)); float k=Bc[gB].w; return .016*vnoise(gQ*7.+k*9.)+.006*vnoise(gQ*19.)+.003*vnoise(gQ*46.)-.012*crack(gQ,k)-.014*pits(gQ,k);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 map(p); float t2=vnoise(p*9.);
 if(id>27.5){vec3 ax; float tw=twist(p,ax),th=vnoise(p*40.); u.deep=rgb(0x3c2814);u.dark=rgb(0x79562e);u.mid=rgb(0xbb9258);u.light=rgb(0xe6c88e);u.hi=rgb(0xfcf0d2);u.refl=rgb(0xb88c54);
  u.lift=.0+(tw-.62)*.62+(th-.5)*.16;u.contrast=1.2;u.gloss=.1;u.len=.10;u.fine=1.;u.dir=ax+cross(n,ax)*.7;return;}
 float k=Bc[gB].w; vec3 q=gQ,h=Bh[gB],a=abs(q)/h; float t=vnoise(q*3.1+k*40.),t2b=vnoise(q*8.+k*13.),t3=vnoise(q*26.+k*7.),cr=crack(q,k),pt=pits(q,k);
 float two=max(min(a.x,a.y),max(min(a.y,a.z),min(a.x,a.z))),edge=smoothstep(.42,1.02,two+.26*(t2b-.5)+.14*(t-.5)); // dried through and glassy toward the edges
 // from fresh ivory through honey to smoke brown
 vec3 dp=rgb(0x94652c),dk=rgb(0xc99a58),md=rgb(0xecd5a4),lt=rgb(0xfbf0d2),rf=rgb(0xf0c67c),rd=rgb(0xc98a3a); float w=smoothstep(.30,.58,k),z=smoothstep(.66,.92,k);
 dp=mix(dp,rgb(0x6e3c12),w);dk=mix(dk,rgb(0xb97c34),w);md=mix(md,rgb(0xebc27c),w);lt=mix(lt,rgb(0xfae8bc),w);rf=mix(rf,rgb(0xe29c48),w);rd=mix(rd,rgb(0xa8601e),w);
 dp=mix(dp,rgb(0x3c1a0a),z);dk=mix(dk,rgb(0x743c16),z);md=mix(md,rgb(0xb87a3c),z);lt=mix(lt,rgb(0xe2b074),z);rf=mix(rf,rgb(0xb86a2e),z);rd=mix(rd,rgb(0x6a3410),z);
 float smoke=smoothstep(.52,.80,t*.75+.25*t2b); md=mix(md,rd,smoke*.25+edge*.72);lt=mix(lt,mix(md,rd,.35),smoke*.28+edge*.74); dk=mix(dk,mix(rd,dp,.35),edge*.6);
 u.deep=dp;u.dark=dk;u.mid=md;u.light=lt;u.hi=rgb(0xfffaea);u.refl=rf; float bloom=smoothstep(.56,.76,vnoise(q*4.+k*60.))*(1.-edge); u.light=mix(u.light,rgb(0xfdf6e4),bloom*.55);u.mid=mix(u.mid,rgb(0xefdcb4),bloom*.35);
 u.gloss=.55;u.gpow=18.;u.contrast=1.22;u.detail=1.1;u.reflA=.6;u.len=.22;u.fine=.45;u.top=.93; u.lift=.04+(t3-.5)*.14+(t2b-.5)*.12-.30*cr-.16*pt;
 vec3 f0=cross(n,normalize(uL+vec3(.25,0.,.6))); float tw=(vnoise(q*4.+k*5.)-.5)*1.3; u.dir=f0*cos(tw)+cross(n,f0)*sin(tw);
}`
const pencils = ['#fff8e6', '#fbedc8', '#f6dfa8', '#eecb84', '#e4b566', '#d79c48', '#c78434', '#b06c26', '#96561c', '#7a4216', '#5e3010', '#42200c', '#2a1408', '#f4ead4', '#d8c4a0', '#b89a70', '#90744e', '#684e32', '#a8683a', '#854a24']
const line = { color: ['#5a3414', '#74461c', '#42240e'], w: 1.8, search: 0.25, press: 0.65 }, string = { with: [29], color: ['#4e3820', '#6a4e30'], w: 1.4, search: 0.2, press: 0.6 }
const edgesFor = (n) => { const e = { 28: string }; for (let i = 1; i <= n; i++) e[i] = line; return e }
// the bare part of the cord sinks to the ground, is knotted, and its two ends lie loose
const run = (pts, n, thick) => { let s = 0; return [...Array(n)].map((_, i) => { const a = bez(pts, i / n), b = bez(pts, (i + 1) / n), at = s; s += Math.hypot(...add(b, a, -1)); return [a, b, thick, at] }) }
const onRing = (deg, R, y) => [Math.cos((deg * Math.PI) / 180) * R, y, Math.sin((deg * Math.PI) / 180) * R]
const tuft = (at, yaw, r) => [-0.34, -0.1, 0.14, 0.38].map((d, i) => { const k = r * (4 + (i % 3)); return [at, [at[0] + Math.cos(yaw + d) * k, r * 0.5, at[2] + Math.sin(yaw + d) * k], r * 0.42, 0] }) // the strands come apart at the end
const big = { R: 1.42, Y: 0.25 }, KNOT = [1.12, 0.06, 1.36]
const BLOCKS = [...ring({ n: 17, R: big.R, from: 74, to: 388, half: [0.19, 0.235, 0.285], seed: 4, y: big.Y }), loose([-1.25, 0.2, 2.0], 0.5, [0.34, 0.2, 0.23], 0.12), loose([-0.4, 0.19, 2.36], -0.25, [0.33, 0.19, 0.23], 0.9), loose([0.46, 0.2, 2.28], 0.8, [0.32, 0.2, 0.22], 0.46)]
export default {
  aspect: 0.86, seed: 6,
  camera: { eye: [0, 9.6, 11.6], at: [0.04, 0.16, 0.4], fov: 17.9 },
  light: [-0.5, 1, 0.45], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ ...big, blocks: BLOCKS, thick: 0.032, pit: 13, knot: KNOT, gap: [0.5, 1.27], cord: [...run([onRing(30, big.R, big.Y), [1.28, 0.16, 0.95], [1.22, 0.05, 1.1], KNOT], 5, 0.032), ...run([onRing(73, big.R, big.Y), [0.6, 0.06, 1.42], [0.85, 0.04, 1.5], KNOT], 5, 0.032), ...run([KNOT, [1.4, 0.12, 1.36], [1.72, 0.03, 1.5], [1.7, 0.032, 1.92]], 8, 0.032), ...run([KNOT, [1.22, 0.08, 1.62], [1.5, 0.03, 1.75], [1.34, 0.032, 2.16]], 8, 0.032), ...tuft([1.7, 0.032, 1.92], 1.75, 0.032), ...tuft([1.34, 0.032, 2.16], 1.95, 0.032)] }),
  pencils, edges: edgesFor(BLOCKS.length), voice: { amount: 0.55, hide: 0.4 },
  ground: { cast: 0.28, reach: 0.5, tint: ['#c08a48', '#a8703a', '#d8a860'], tintShare: 0.26 },
}
const few = { R: 1.24, Y: 0.4 }, KNOT2 = [1.16, 0.1, 1.28], SHADE = [0.2, 0.9, 0.45, 0.15, 0.7, 0.3, 0.95, 0.5]
const FEW = [...ring({ n: 8, R: few.R, from: 86, to: 386, half: [0.35, 0.4, 0.43], seed: 4, y: few.Y }).map((b, i) => ({ ...b, k: SHADE[i] })), loose([-0.75, 0.33, 2.25], 0.25, [0.52, 0.33, 0.36], 0.12)]
export const small = {
  aspect: 1, seed: 6,
  camera: { eye: [0, 11.2, 10.2], at: [0.06, 0.2, 0.42], fov: 16.6 },
  light: [-0.5, 1, 0.45], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ ...few, blocks: FEW, thick: 0.07, pit: 8, knot: KNOT2, gap: [0.42, 1.5], cord: [...run([onRing(25, few.R, few.Y), [1.25, 0.25, 0.9], [1.25, 0.1, 1.0], KNOT2], 4, 0.07), ...run([onRing(85, few.R, few.Y), [0.5, 0.15, 1.35], [0.8, 0.08, 1.45], KNOT2], 4, 0.07), ...run([KNOT2, [1.45, 0.14, 1.3], [1.75, 0.07, 1.5], [1.7, 0.07, 1.95]], 6, 0.07), ...run([KNOT2, [1.2, 0.12, 1.6], [1.4, 0.07, 1.8], [1.16, 0.07, 2.25]], 6, 0.07)] }),
  pencils, edges: edgesFor(FEW.length), voice: { amount: 0.4, hide: 0.35 }, ground: { cast: 0, amount: 0.3, reach: 0.5, tint: ['#c08a48', '#a8703a'] },
}
