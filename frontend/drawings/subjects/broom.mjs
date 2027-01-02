// BROOM GRASS (amliso): a harvested bundle of long thin stalks with feathery, drooping flower plumes, tied with a cord near the foot.
import { add, bez, cross, f, m3, norm, r2, rnd, v3 } from '../engine/light.mjs'
const v4 = (a) => `vec4(${a.map(f).join(',')})`, list = (t, name, l) => `const ${t} ${name}[${l.length}]=${t}[${l.length}](${l.join(',')});\n`
// plume: at = where the stalk ends, dir = way it starts, side = way it bends over, k = how strongly, L = length, W = widest radius, hue (0 green .. 1 straw)
// The bundle lies on the ground: A = along the stalks, B = to the right of them, C = up. at(t, s, h) = a place t from the foot, s to the right, h high.
const A = norm([0.72, 0, -0.7]), B = [-A[2], 0, A[0]], FOOT = [-2.1, 0, 1.5], TIE = 0.95, at = (t, s, h) => add(add(add(FOOT, A, t), B, s), [0, 1, 0], h)
const shapes = ({ plumes, bare = 0, turns = 2, tieR = 0.17, stalk = 0.027, hairs = 40, pitch = 0.085, hair = 0.0095, core = 0.42, seed = 1 }) => {
  const P = plumes.map((p) => { const x = norm(p.dir), y0 = norm(add(p.side, x, -(p.side[0] * x[0] + p.side[1] * x[1] + p.side[2] * x[2]))).map((v) => -v), z = cross(x, y0), r = 1 / p.k
    const on = (s) => { const a = s / r; return add(add(p.at, x, Math.sin(a) * r), y0, (Math.cos(a) - 1) * r) }, pts = [0, 0.25, 0.5, 0.75, 1].map((t) => on(t * p.L)), c = [0, 1, 2].map((i) => (Math.min(...pts.map((q) => q[i])) + Math.max(...pts.map((q) => q[i]))) / 2), R = Math.max(...pts.map((q) => Math.hypot(...add(q, c, -1)))) + p.W * 1.1
    return { ...p, x, y: y0, z, c, R } })
  // stalks: from the foot through the cord, then a gentle bend to the plume; the spare ones end inside a plume
  const S = [...P.map((p) => ({ at: p.at, dir: p.x })), ...Array.from({ length: bare }, (_, i) => { const p = P[i % P.length]; return { at: add(add(add(p.at, p.x, 0.35), B, 0.2 * r2(i + seed)), [0, 1, 0], -0.14 * rnd(i + 8)), dir: p.x } })]
  const SEG = 6, H = tieR + 0.07, pts = S.flatMap((s, i) => { const a = i * 2.39996 + seed, q = tieR * 0.82 * Math.sqrt((i + 0.6) / S.length), x = Math.cos(a) * q, y = Math.sin(a) * q, t = at(TIE, x, H + y), foot = at(0.12 * r2(i + 60), x * 1.9 + 0.06 * r2(i + 40), Math.max(0.03, H + y * 1.5 - 0.04)), up = norm(add(t, foot, -1)), d = Math.hypot(...add(s.at, t, -1)), c = [t, add(t, up, d * 0.34), add(s.at, s.dir, -d * 0.34), s.at]; return [foot, ...Array.from({ length: SEG + 1 }, (_, k) => bez(c, k / SEG))] })
  return `const int NP=${P.length},NS=${S.length},SG=${SEG + 2};const float TIE=${f(TIE)},TR=${f(tieR)};\nconst vec3 DOWN=${v3(norm([0.3, -0.25, 1]))},AX=${v3(A)};\n// place around the cord: y along the stalks, z up\nvec3 atTie(vec3 p){return (p-${v3(at(TIE, 0, H))})*${m3(B, A, [0, 1, 0])};}\n` + list('vec4', 'PB', P.map((p) => v4([...p.c, p.R]))) + list('vec3', 'PA', P.map((p) => v3(p.at))) + list('mat3', 'PM', P.map((p) => m3(p.x, p.y, p.z))) + list('vec4', 'PK', P.map((p) => v4([1 / p.k, p.L, p.W, p.hue]))) + list('vec3', 'SP', pts.map(v3)) + /* glsl */ `
const float LEAN=2.3,NH=${f(hairs)},PU=${f(pitch)},HT=${f(hair)};
// how wide the plume is along its length
float wide(float x){x=sat(x);return pow(sat(x*6.+.02),.5)*(1.-.60*x);}
// place in a plume: s along its bent middle, r away from it, a around it, w = width there; hair: u = where on the middle the hair starts
struct Q{float s,r,a,w,u,ta,h,z;};
Q inPlume(vec3 p,int i){Q o;vec3 q=(p-PA[i])*PM[i];float R=PK[i].x;o.ta=atan(q.x,R+q.y);o.s=o.ta*R;o.h=length(vec2(q.x,R+q.y))-R;o.z=q.z;
 float hy=-dot(cos(o.ta)*PM[i][1]+sin(o.ta)*PM[i][0],DOWN);float fi=float(i);o.h+=.05*sin(o.s*3.+fi*2.)*sat(o.s);o.z+=.05*sin(o.s*2.6+fi*3.)*sat(o.s);
 float rr=o.h*o.h+o.z*o.z,h0=o.h+1.5*hy*rr/(1.+2.*rr);o.r=length(vec2(h0,o.z));o.a=atan(o.z,h0);o.u=o.s-o.r*LEAN+.05*sin(o.a*3.+fi);o.w=PK[i].z*wide(o.u/PK[i].y);return o;}
// one hair of the plume: x = distance to it, y = its number
vec2 hairD(Q o,float fi){float n=o.a/(2.*PI)*NH,ia=floor(n);float v=o.u/PU+h11(ia*3.1+fi*7.)*3.,iv=floor(v);float k=h21(vec2(mod(ia,NH)+fi*41.,iv));float k2=fract(k*7.7);
 float da=(n-ia-.5-.34*(k-.5))*2.*PI/NH*max(o.r,.02),du=(v-iv-.5-.3*(k2-.5))*PU*.40;float end=o.w*(.50+.55*k2+.35*step(.90,k2));float x=o.r/max(end,.01);
 float th=HT*(1.3-.85*x)*(1.+.28*sin(o.s*60.+k*40.)*step(.25,x));return vec2(max(length(vec2(da,du))-th,(o.r-end)*.5),k);}
vec2 plumeD(vec3 p,int i){Q o=inPlume(p,i);float L=PK[i].y,far=length(vec3(o.h,o.z,max(max(-o.s,o.s-L*1.12),0.)))-PK[i].z*mix(1.25,.74,sat(o.s/L))-.07;if(far>.05)return vec2(far,0.); // far = true distance, so that no false shadow falls around it
 float out1=max((o.r-o.w*1.42-.01)*.5,max(-o.s-.03,o.u-L));if(out1>.08)return vec2(out1*.8,0.);
 vec2 h=hairD(o,float(i));float c=max((o.r-o.w*${f(core)}-.010)*.6,max(-o.s,o.u-L));float d=min(min(h.x,.035),c);if(out1>0.)d=max(d,out1*.6);return vec2(d,1.+float(i));}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
 for(int i=O;i<NP;i++){float b=length(p-PB[i].xyz)-PB[i].w;if(b>1.2){r=U(r,vec2(b,0.));continue;}r=U(r,plumeD(p,i));}
 for(int i=O;i<NS;i++)for(int j=O;j<SG-1;j++){vec3 a=SP[i*SG+j],b=SP[i*SG+j+1];float t=${f(stalk)}*(1.12-.06*float(j));float d=sdCone(p,a,b,t,t*.95);if(d<r.x)r=vec2(d,16.+mod(float(i),3.));}
 vec3 q=atTie(p);float b=length(q)-.5;if(b>.6)r=U(r,vec2(b,0.));else{float a=atan(q.z,q.x),l=length(q.xz);float y=q.y+.02*sin(a)+.012*sin(a*2.+1.);float k=clamp(floor(y/.052+.5),-${f(turns)},${f(turns)});
  float d=length(vec2(l-TR-.035-.008*sin(a*3.+k*2.),y-k*.052-.010*sin(a+k)))-.030;r=U(r,vec2(d*.8,20.));
  vec3 e=q-vec3(.03,.0,TR+.07);r=U(r,vec2(min(length(e*vec3(.8,1.,1.))-.062,min(sdCaps(e,vec3(0),vec3(.22,-.16,-.06),.020),sdCaps(e,vec3(0),vec3(.14,-.30,-.07),.019))),21.));}
 r.x=max(r.x,.002-p.y);return r;}
float bump(vec3 p,float id){if(id<15.5){int i=int(id-.5);Q o=inPlume(p,i);vec2 h=hairD(o,float(i));return .012*smoothstep(.02,-.006,h.x)+.004*vnoise(p*40.);}
 if(id<19.5)return .003*vnoise(p*vec3(60.,10.,60.));vec3 q=atTie(p);float a=atan(q.z,q.x);return .006*sin(a*46.+q.y*120.)+.003*vnoise(p*50.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<15.5){int i=int(id-.5);Q o=inPlume(p,i);vec2 h=hairD(o,float(i));float x=o.r/max(o.w,.01),t=o.s/PK[i].y,hue=PK[i].w,s=vnoise(vec3(o.a*3.,o.u*3.,float(i)));
  u.deep=mix(rgb(0x566018),rgb(0x7a5c1e),hue);u.dark=mix(rgb(0x949a38),rgb(0xb48e3a),hue);u.mid=mix(rgb(0xc6c45a),rgb(0xdcb962),hue);u.light=mix(rgb(0xe6e096),rgb(0xf3dd9e),hue);u.hi=rgb(0xfefae2);u.refl=mix(rgb(0xccc566),rgb(0xe0bc66),hue);
  float gr=smoothstep(.50,.0,t+.25*(s-.5));u.mid=mix(u.mid,rgb(0xa9b84e),gr*.6);u.dark=mix(u.dark,rgb(0x748a30),gr*.6);
  float tip=smoothstep(.45,1.,x);u.mid=mix(u.mid,rgb(0xdcc274),tip*.5);u.light=mix(u.light,rgb(0xf4e6b0),tip*.5);
  float th=sat(-dot(n,uL));u.lift=.13+(h.y-.5)*.34+(s-.5)*.18-.30*smoothstep(.70,.28,x)+.20*th+.12*tip;u.gloss=.25;u.gpow=10.;u.contrast=1.1;u.reflA=.4;u.detail=.8;
  vec3 T=PM[i]*vec3(cos(o.ta),-sin(o.ta),0.),H=PM[i]*vec3(sin(o.ta),cos(o.ta),0.),Z=PM[i][2];u.dir=T*.95+(H*o.h+Z*o.z)/max(length(vec2(o.h,o.z)),.01)*.42+DOWN*.35*x;u.len=.5;u.fine=.7;return;}
 if(id<19.5){float s=vnoise(p*vec3(50.,7.,50.)),low=smoothstep(2.4,.4,dot(p-${v3(FOOT)},AX));u.deep=rgb(0x4a4a18);u.dark=rgb(0x8a8634);u.mid=rgb(0xc0b75a);u.light=rgb(0xe4db94);u.hi=rgb(0xfcf7d8);u.refl=rgb(0xc8b85c);u.mid=mix(u.mid,rgb(0xcfae5c),low*.7);u.light=mix(u.light,rgb(0xeed79a),low*.7);u.dark=mix(u.dark,rgb(0x94702c),low*.7);
  u.lift=.06+(s-.5)*.3+(mod(id,3.)-1.)*.06;u.gloss=.5;u.gpow=14.;u.contrast=1.3;u.dir=AX;u.len=.5;u.fine=.6;return;}
 float s=vnoise(p*40.);vec3 q=atTie(p);u.deep=rgb(0x4a2c12);u.dark=rgb(0x85582a);u.mid=rgb(0xbd8c50);u.light=rgb(0xe4c08a);u.hi=rgb(0xfbeed0);u.refl=rgb(0xc08c48);u.lift=.05+(s-.5)*.3;u.gloss=.1;u.contrast=1.3;u.dir=id<20.5?${m3(B, A, [0, 1, 0])}*vec3(-q.z,.1,q.x):vec3(.3,0.,1.);u.len=.14;u.fine=.9;
}` }
const pencils = ['#fffdf0', '#fbf4d2', '#f5e8b4', '#eedb94', '#e6cb74', '#d9b658', '#c89e42', '#b08434', '#946a28', '#74501e', '#553814', '#38260e', '#e6e6a0', '#d2d47c', '#bcc05c', '#a2aa46', '#858f38', '#68742c', '#4c5822', '#343e18', '#d0a468', '#a87440', '#7c5028']
const stem = { color: ['#6c5c24', '#7c6a2c', '#54481c'], w: 1.5, search: 0.15, press: 0.55 }, cordE = { color: ['#5e3a18', '#744a22'], w: 1.6, search: 0, press: 0.6 }
// t, s, h = where the plume starts, out = how much it points to the side, side = way it bends over (1 right, -1 left)
const plume = (t, s, h, out, side, k, L, W, hue) => ({ at: at(t, s, h), dir: add(add(A, B, out), [0, 1, 0], -0.06), side: B.map((v) => v * side), k, L, W, hue })
const plumes = [
  plume(3.05, -0.1, 0.36, -0.02, 1, 0.16, 2.0, 0.32, 0.35),
  plume(2.95, 0.2, 0.36, 0.16, 1, 0.5, 2.1, 0.32, 0.6),
  plume(2.8, -0.38, 0.36, -0.2, -1, 0.25, 1.9, 0.32, 0.6),
  plume(2.6, 0.5, 0.42, 0.42, 1, 0.8, 2.0, 0.32, 0.35),
  plume(2.45, -0.55, 0.42, -0.4, -1, 0.44, 1.7, 0.31, 0.3),
  plume(2.3, 0.65, 0.5, 0.6, 1, 0.9, 1.8, 0.31, 0.65),
  plume(2.65, 0.08, 0.72, 0.08, 1, 0.5, 1.9, 0.32, 0.5),
  plume(2.25, 0.36, 0.8, 0.3, 1, 0.82, 1.7, 0.30, 0.3),
  plume(2.3, -0.22, 0.8, -0.14, -1, 0.22, 1.7, 0.31, 0.7),
  plume(2.0, 0.06, 0.98, 0.08, 1, 0.6, 1.5, 0.29, 0.4),
]
export default {
  aspect: 1.0, seed: 4,
  camera: { eye: [0, 11.4, 10.4], at: [0.0, 0.3, -0.3], fov: 21.4 },
  light: [-0.5, 1, 0.55], shadowLight: [-0.3, 1, -0.08], step: 0.54,
  shapes: shapes({ plumes, bare: 11, stalk: 0.023 }), pencils,
  edges: { 16: stem, 17: stem, 18: stem, 20: cordE, 21: cordE },
  ground: { cast: 0.07, reach: 0.34, amount: 0.9, tint: ['#c8a44c', '#a8a04c', '#d8b864'], tintShare: 0.26 },
}

// for buttons: five thick plumes on short stalks
const few = [
  plume(1.95, -0.2, 0.4, -0.16, -1, 0.14, 1.75, 0.52, 0.55),
  plume(2.0, 0.16, 0.4, 0.16, 1, 0.45, 1.85, 0.52, 0.25),
  plume(1.8, 0.42, 0.5, 0.48, 1, 0.85, 1.75, 0.5, 0.7),
  plume(1.75, -0.4, 0.5, -0.46, -1, 0.5, 1.5, 0.48, 0.2),
  plume(1.7, 0.06, 0.95, 0.12, 1, 0.55, 1.55, 0.48, 0.5),
]
const bold = { color: ['#5c4c1a', '#6c5a22'], w: 2, search: 0, press: 0.7 }
export const small = {
  aspect: 1.0, seed: 4,
  camera: { eye: [0, 11.4, 10.4], at: [-0.42, 0.3, 0.1], fov: 17.2 },
  light: [-0.5, 1, 0.55], shadowLight: [-0.3, 1, -0.08], step: 0.62,
  shapes: shapes({ plumes: few, bare: 6, tieR: 0.2, stalk: 0.046, hairs: 24, pitch: 0.13, hair: 0.02, core: 0.5 }).replace('1.+.28*sin', '1.+.10*sin').replace('u.lift=.13+', 'u.lift=.22+').replace('u.contrast=1.1;u.reflA=.4', 'u.contrast=1.25;u.reflA=.4'),
  pencils, edges: { 16: bold, 17: bold, 18: bold, 20: { ...cordE, w: 2.2, press: 0.75 }, 21: { ...cordE, w: 2.2, press: 0.75 } },
  ground: { amount: 0 },
}
