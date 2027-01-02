// EGGS: six hen eggs, brown and cream, on straw in a low basket woven from bamboo strips.
import { add, cross, f, norm, r2, rnd, v3 } from '../engine/light.mjs'
const H = 0.74, SHORT = 0.80 // height of the basket; an egg's half width compared with its half length
// c = middle, ax = the way the pointed end looks, L = half length, kind: 0 cream, 1 brown, k = its own number
const EGGS = [
  { c: [-0.66, 0.96, -0.56], ax: [0.75, 0.25, -0.55], L: 0.56, kind: 0.9, k: 1 },
  { c: [0.34, 0.97, -0.78], ax: [-0.9, 0.22, 0.1], L: 0.55, kind: 0.1, k: 2 },
  { c: [0.95, 0.95, -0.02], ax: [-0.25, 0.35, -0.9], L: 0.56, kind: 0.72, k: 3 },
  { c: [-0.84, 0.93, 0.42], ax: [-0.5, 0.2, 0.75], L: 0.56, kind: 0.05, k: 4 },
  { c: [0.36, 0.95, 0.72], ax: [0.85, 0.14, 0.42], L: 0.58, kind: 0, k: 5 },
  { c: [-0.06, 1.33, -0.06], ax: [-0.86, 0.16, 0.36], L: 0.58, kind: 1, k: 6 },
]
// loose straws: start, end, sideways sag, thickness. The first ones lie across the rim, the others between the eggs.
const STRAWS = Array.from({ length: 72 }, (_, i) => {
  const out = i < 20, a = i * 2.39996 + 0.5 * r2(i + 3), r = out ? 1.34 + 0.10 * rnd(i + 9) : 0.55 + 0.72 * Math.sqrt(rnd(i + 9)), m = [r * Math.cos(a), (out ? 0.90 : 0.84) + 0.10 * rnd(i + 17), r * Math.sin(a) * 0.98]
  const w = out ? (r2(i + 31) < 0 ? -1 : 1) * (0.25 + 0.35 * rnd(i + 37)) : 1.3 * r2(i + 31), t = norm([-Math.sin(a) + w * Math.cos(a), out ? 0.10 * r2(i + 41) + 0.08 * w : 0.16 * r2(i + 41), Math.cos(a) + w * Math.sin(a)]), l = 0.24 + 0.24 * rnd(i + 53)
  return [add(m, t, -l), add(m, t, l), 0.09 * r2(i + 61), 0.011 + 0.009 * rnd(i + 71)]
})
const shapes = (o) => `const int NE=${o.eggs.length},NS=${o.straws.length};
const vec4 EC[NE]=vec4[NE](${o.eggs.map((e) => `vec4(${v3(e.c)},${f(e.L)})`)});
const vec3 EA[NE]=vec3[NE](${o.eggs.map((e) => v3(norm(e.ax)))});
const vec2 EK[NE]=vec2[NE](${o.eggs.map((e) => `vec2(${f(e.kind)},${f(e.k)})`)});
const vec4 S0[NS]=vec4[NS](${o.straws.map((s) => `vec4(${v3(s[0])},${f(s[2])})`)});
const vec4 S1[NS]=vec4[NS](${o.straws.map((s) => `vec4(${v3(s[1])},${f(s[3])})`)});
const float TALL=${f(H)},NV=${f(o.staves)},NR=${f(o.rows)};
` + /* glsl */ `
float wallR(float y){float t=sat(y/TALL);return 1.04+.50*sqrt(t*.96+.04)-.05*t*t;}
float egg(vec3 p,int i,out vec3 q){vec3 v=p-EC[i].xyz; float L=EC[i].w,x=dot(v,EA[i]); q=vec3(x,length(v-EA[i]*x),0.)/L; // pointed end at +x
 float w=${f(SHORT)}*(1.-.15*q.x-.05*q.x*q.x); return sdEll(vec3(q.xy,0.),vec3(1.,w,w))*L*.96;}
float bed(vec2 c){return .70+.05*sin(c.x*3.+c.y*2.)+.04*sin(c.y*5.-c.x*2.)+.10*smoothstep(.6,1.1,length(c))-.16*smoothstep(1.12,1.42,length(c));}
vec2 map(vec3 p){
 float r=length(p.xz),a=atan(p.z,p.x),y=p.y,far=max(r-1.85,y-2.); if(far>.4)return vec2(far,0.);
 // the basket: a thin wall, a foot ring and a rim of two hoops bound with a strip
 float wob=.014*sin(a*3.+1.)+.008*sin(a*7.); float R=wallR(y)+wob; vec2 h=vec2(r-R,y-TALL);
 float wall=max(max(abs(h.x)-.030,h.y),-y)*.8; vec2 o=vec2(wall,1.);
 float rim=length(vec2((r-wallR(TALL)-wob)*.80,y-TALL-.01*sin(a*5.)))-.088; o=U(o,vec2(rim*.85,2.));
 o=U(o,vec2(length(vec2(r-wallR(0.)-.01,y-.055))-.060,3.));
 float in1=max(r-wallR(y)+.02,y-bed(p.xz)); o=U(o,vec2(max(in1,-y)*.8,4.));
 if(y>.45){vec3 q; for(int i=O;i<NE;i++){float d=egg(p,i,q); if(d<o.x)o=vec2(d,10.+float(i));}
  float d=9.; for(int i=O;i<NS;i++){vec3 A=S0[i].xyz,B=S1[i].xyz,e=B-A,v=p-A; float t=sat(dot(v,e)/dot(e,e)); vec3 c=A+e*t; c.y+=S0[i].w*4.*t*(1.-t); d=min(d,length(p-c)-S1[i].w);} o=U(o,vec2(d*.9,5.));}
 return o;}
// ---- woven strips: x = height, y = which lies on top (1 = upright), z = its number, w = place across the strip
vec4 weave(vec2 q){vec2 i=floor(q),f=2.*fract(q)-1.; f.x/=.80+.10*h11(i.x+3.); f.y/=.90+.06*h11(i.y+9.); vec2 e=max(1.-f*f*f*f,0.);
 vec2 s=vec2(sin(PI*(q.y+i.x)),sin(PI*(q.x+i.y+1.))); vec2 h=e*(.55+.45*s); return h.x>h.y?vec4(h.x,1.,i.x,f.x):vec4(h.y,0.,i.y+71.,f.y);}
vec2 cloth(vec3 p){float a=atan(p.z,p.x);return vec2(a/(2.*PI)*NV,(p.y/TALL+.012*sin(a*4.))*NR);}
// straw bed: layers of short straight pieces lying every way. x = height, y = number, z = way it points
vec3 straw(vec2 q){vec3 o=vec3(0.); for(int k=O;k<7;k++){float f=float(k),a=f*2.4+.4; vec2 v=rot(a)*q; v.y+=.05*sin(v.x*2.3+f*2.); float w=.046,i=floor(v.y/w),h=h11(i+f*37.); a+=(h-.5)*.25; float c=fract(v.y/w)*2.-1.,e=v.x/.42+h*9.; float on=step(.52,h11(floor(e)*3.1+i+f*17.))*smoothstep(.0,.06,.5-abs(fract(e)-.5)); float t=on*(f*.11+.30*sqrt(max(1.-c*c,0.))); if(t>o.x)o=vec3(t,h+f,-a);} return o;}
float bump(vec3 p,float id){
 if(id>9.5)return .0045*vnoise(p*42.)+.0035*vnoise(p*90.)+.006*vnoise(p*7.);
 if(id<1.5){vec2 q=cloth(p); vec4 w=weave(q); vec2 g=w.y>.5?vec2(q.x*26.,q.y*1.2):vec2(q.y*18.,q.x*1.0); return .052*w.x+.004*vnoise(vec3(g,w.z));}
 if(id<2.5){float a=atan(p.z,p.x),v=atan(p.y-TALL,length(p.xz)-wallR(TALL)); float b=abs(fract(a*${f(o.bind)}/(2.*PI)+v*.16)-.5)*2.; return .030*sqrt(max(1.-b*b,0.))+.004*vnoise(p*30.);}
 if(id<3.5)return .004*vnoise(p*30.); if(id<4.5)return .07*straw(p.xz).x; return .002*vnoise(p*50.);}
void set(inout Surf u,int a,int b,int c,int d,int e,int f){u.deep=rgb(a);u.dark=rgb(b);u.mid=rgb(c);u.light=rgb(d);u.hi=rgb(e);u.refl=rgb(f);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 float r=length(p.xz),a=atan(p.z,p.x); vec3 rnd1=vec3(-sin(a),0.,cos(a)),Y=vec3(0,1,0);
 if(id>9.5){int i=int(id-9.5); vec3 q; egg(p,i,q); float k=EK[i].y,br=EK[i].x; vec3 ax=EA[i],v=(p-EC[i].xyz)/EC[i].w;
  // shell: matt, soft sheen, fine specks; brown ones darker toward the blunt end
  set(u,0x8a6a4a,0xc4a078,0xecd3ae,0xfaecd2,0xfffaf0,0xeccb98); Surf b=u; set(b,0x552912,0x92532a,0xc28150,0xdfab7a,0xfae6ce,0xd29a60);
  u.deep=mix(u.deep,b.deep,br);u.dark=mix(u.dark,b.dark,br);u.mid=mix(u.mid,b.mid,br);u.light=mix(u.light,b.light,br);u.hi=mix(u.hi,b.hi,br);u.refl=mix(u.refl,b.refl,br);
  float cl=vnoise(v*3.+k*7.)-.5; u.mid=mix(u.mid,u.dark,.25*sat(cl*2.)); vec3 c=cell3(v*15.+k*3.); float sp=smoothstep(.20,.10,c.x)*step(.62,c.z)+.8*smoothstep(.16,.06,cell3(v*27.+k).x);
  u.lift=.02+cl*.12-.16*sp*(.35+.65*br)-.10*br*sat(-q.x)+.05*(vnoise(v*21.)-.5); u.gloss=.50;u.gpow=9.;u.contrast=1.22;u.detail=.9;u.reflA=.55;u.len=.42;u.fine=.4;u.top=.93;
  vec3 d=normalize(cross(n,ax)+.001); float tw=(vnoise(v*2.4+k)-.5)*.9; u.dir=d*cos(tw)+cross(n,d)*sin(tw);return;}
 if(id<1.5){vec2 q=cloth(p); vec4 w=weave(q); float h=h11(w.z*1.9+2.),fib=vnoise(vec3(w.y>.5?vec2(q.x*16.,q.y*.9):vec2(q.y*13.,q.x*.7),w.z)),blot=vnoise(p*2.2+5.); bool in1=dot(n.xz,p.xz)<0.;
  set(u,0x3e2712,0x7c5526,0xb98a48,0xe2bd7c,0xfbecc6,0xc99450); u.mid=mix(u.mid,rgb(0x9c7436),h*.8);u.light=mix(u.light,rgb(0xcfa862),h*.8); u.mid=mix(u.mid,rgb(0xa98f4a),smoothstep(.55,.8,h11(w.z*3.3)));
  float gap=smoothstep(.40,.06,w.x); u.lift=.07-.42*gap+(h-.5)*.14+(fib-.5)*.34-.07*smoothstep(.55,.9,blot); if(in1)u.lift-=.2;
  u.gloss=.22;u.gpow=14.;u.contrast=1.2;u.detail=1.;u.reflA=.5;u.len=.24;u.fine=.8;u.top=.90;u.dir=w.y>.5?normalize(cross(rnd1,n)):rnd1;return;}
 if(id<3.5){float v=atan(p.y-TALL,r-wallR(TALL)),tt=a*${f(o.bind)}/(2.*PI)+v*.16,b=abs(fract(tt)-.5)*2.,h=h11(floor(tt)+4.);
  set(u,0x3a2410,0x7a5324,0xb78646,0xe4bd7c,0xfdeecb,0xc08a48); u.mid=mix(u.mid,rgb(0xa06f34),h*.7); u.contrast=1.2;u.lift=.06+(h-.5)*.16+(vnoise(vec3(v*9.,fract(tt)*3.,floor(tt)))-.5)*.3; u.len=.16;u.fine=.9;u.gloss=.25;u.gpow=16.;
  u.dir=normalize(cross(rnd1,n)+rnd1*.25); if(id<2.5)u.lift-=.40*smoothstep(.72,1.,b); else {u.dir=rnd1;u.lift-=.12;} return;}
 set(u,0x4e3410,0x94702a,0xd0aa54,0xeed38a,0xfdf4cf,0xd8ab5a); u.len=.3;u.fine=.9;u.gloss=.3;u.gpow=14.;
 if(id<4.5){vec3 s=straw(p.xz); u.lift=-.42+.62*s.x+(fract(s.y*7.)-.5)*.26;u.dir=vec3(cos(s.z),0.,sin(s.z));return;}
 float d=9.; for(int i=O;i<NS;i++){vec3 A=S0[i].xyz,e=S1[i].xyz-A,v=p-A; float t=sat(dot(v,e)/dot(e,e)); vec3 c=A+e*t; c.y+=S0[i].w*4.*t*(1.-t); float l=length(p-c); if(l<d){d=l;u.dir=normalize(e);u.lift=.05+(h11(float(i)*3.)-.5)*.3;}}
}`
const pencils = ['#fffaf0', '#fbeed6', '#f4dfbe', '#e6c8a0', '#cfa87c', '#ae8660', '#8a6a4a', '#f0c8a4', '#e0a478', '#cc8456', '#b0663c', '#8e4a28', '#66301a', '#3e1c10', '#f6e0a0', '#e4c274', '#c89c4c', '#a67a38', '#7e5a28', '#583c1a', '#38240f', '#22160a']
const edges = {
  1: { color: ['#6a4822', '#553816'], w: 1.7, search: 0.5, press: 0.6 }, 2: { color: ['#6a4822', '#4a300f'], w: 1.8, search: 0.5, press: 0.65 }, 3: { color: ['#4a300f'], w: 1.5, search: 0.2, press: 0.6 }, 5: { color: ['#7e5a28', '#5c3f18'], w: 1.3, search: 0, press: 0.5 },
  ...Object.fromEntries(EGGS.map((e, i) => [10 + i, e.kind > 0.5 ? { color: ['#7a3c1e', '#5c2a14', '#94502c'], w: 1.9, search: 0.2, press: 0.7 } : { color: ['#94704a', '#7c5a38', '#a8825a'], w: 1.8, search: 0.2, press: 0.65 }])),
}
export default {
  aspect: 0.82, seed: 9, step: 0.85,
  camera: { eye: [0, 8.4, 13.0], at: [0.04, 0.66, 0.0], fov: 15.4 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.1],
  shapes: shapes({ eggs: EGGS, straws: STRAWS, staves: 44, rows: 6, bind: 46 }),
  pencils, edges, voice: { amount: 0.7, hide: 0.42 },
  ground: { cast: 0.24, reach: 0.5, tint: ['#c08a48', '#b0743c', '#d8b070'], tintShare: 0.24 },
}
// for buttons: four big eggs in a smaller basket with a coarser weave, a few thick straws, almost no shadow
const FEW = [
  { c: [-0.52, 1.02, -0.34], ax: [0.75, 0.30, -0.45], L: 0.66, kind: 1, k: 1 },
  { c: [0.58, 1.02, -0.36], ax: [-0.6, 0.35, -0.5], L: 0.66, kind: 0.1, k: 2 },
  { c: [-0.56, 1.00, 0.52], ax: [-0.5, 0.2, 0.75], L: 0.66, kind: 0, k: 4 },
  { c: [0.52, 1.02, 0.54], ax: [0.85, 0.16, 0.42], L: 0.67, kind: 0.9, k: 5 },
]
export const small = {
  aspect: 1, seed: 9, step: 0.85,
  camera: { eye: [0, 8.4, 13.0], at: [0.02, 0.74, 0.0], fov: 13.2 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.1],
  shapes: shapes({ eggs: FEW, straws: STRAWS.filter((_, i) => i % 3 === 0).map(([a, b, c, r]) => [a, b, c, r * 1.9]), staves: 30, rows: 4, bind: 30 }).replace('u.contrast=1.22', 'u.contrast=1.36'),
  pencils, edges: { ...edges, 10: edges[10], 11: edges[11], 12: edges[11], 13: edges[10] }, voice: { amount: 0.5, hide: 0.4 },
  ground: { cast: 0.05, amount: 0.3, reach: 0.5, tint: ['#c08a48'] },
}
