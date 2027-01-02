// GOAT: a small dark hill goat standing in side view, short horns swept back, beard, drooping ear, upright tail.
import { bez, f, v3 } from '../engine/light.mjs'
// ---- bodies drawn by their outline (the pig and the hen use this too).
// A list of stations [place along x, top, bottom, half width, height of the widest line 0..1] becomes an even table, read back as a smooth shape.
export function table(list, n) {
  const x0 = list[0][0], x1 = list.at(-1)[0], at = (x) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] < x) i++; const g = (k) => list[Math.min(Math.max(k, 0), list.length - 1)], a = g(i), b = g(i + 1), t = Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1), h = b[0] - a[0]
    return [1, 2, 3, 4].map((c) => { const v = (l) => l[c] ?? 0.5, slope = (k) => { const p = g(k - 1), q = g(k + 1); return q[0] === p[0] ? 0 : (v(q) - v(p)) / (q[0] - p[0]) }, m0 = slope(i) * h, m1 = slope(i + 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * v(a) + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * v(b) + (t ** 3 - t * t) * m1 }) }
  return { x0, x1, n, rows: Array.from({ length: n }, (_, k) => at(x0 + ((x1 - x0) * k) / (n - 1))) }
}
export const tables = (list) => { const all = Object.entries(list); let b = 0; const rows = all.flatMap(([, t]) => t.rows); return `const vec4 TB[${rows.length}]=vec4[${rows.length}](${rows.map((r) => `vec4(${r.map(f)})`)});\n` + all.map(([k, t]) => { const s = `const ivec2 ${k}n=ivec2(${b},${t.n});const vec2 ${k}x=vec2(${f(t.x0)},${f(t.x1)});\n`; b += t.n; return s }).join('') }
// limbs and horns: rows of cones [from, radius, to, radius]
export const cones = (name, list) => `const vec4 ${name}A[${list.length}]=vec4[${list.length}](${list.map((c) => `vec4(${v3(c[0])},${f(c[1])})`)}),${name}B[${list.length}]=vec4[${list.length}](${list.map((c) => `vec4(${v3(c[2])},${f(c[3])})`)});\n`
export const chain = (pts) => pts.slice(1).map((p, i) => [pts[i].slice(0, 3), pts[i][3], p.slice(0, 3), p[3]])
// a head has its own axes: along it to the nose, up to the forehead, and out to our side. tilt = how far it looks down, yaw = how far it turns to us, size = bigger for the small pictures
export function headFrame(at, tilt, yaw, size = 1) {
  const a = Math.cos(tilt), b = Math.sin(tilt), c = Math.cos(yaw), d = Math.sin(yaw), x = [-a * c, -b, a * d], y = [-b * c, a, b * d], z = [d, 0, c]
  return { x, y, z, on: (s, t, w) => at.map((v, i) => v + (x[i] * s + y[i] * t + z[i] * w) * size), code: `const vec3 HX=${v3(x)},HY=${v3(y)},HZ=${v3(z)};const float HS=${f(size)};vec3 toHead(vec3 p){vec3 q=(p-${v3(at)})/HS;return vec3(dot(q,HX),dot(q,HY),dot(q,HZ));}\n` }
}
export const LOFT = /* glsl */ `
float loft(vec3 p,ivec2 b,vec2 x){float t=sat((p.x-x.x)/(x.y-x.x))*float(b.y-1); int i=clamp(int(t+.5),1,b.y-2); float k=t-float(i); vec4 A=TB[b.x+i-1],B=TB[b.x+i],C=TB[b.x+i+1];
 vec4 v=.5*A*(.5-k)*(.5-k)+B*(.75-k*k)+.5*C*(.5+k)*(.5+k),g=(A*(k-.5)-2.*k*B+C*(k+.5))*float(b.y-1)/(x.y-x.x);
 float cy=mix(v.y,v.x,v.w); vec3 q=vec3(p.x-clamp(p.x,x.x,x.y),p.y-cy,p.z); vec2 r=vec2(q.y>0.?v.x-cy:cy-v.y,v.z); vec2 e=q.yz/r; float k0=length(e),k1=length(e/r); float d=k0<1e-3?-min(r.x,r.y):k0*(k0-1.)/k1;
 vec2 m=e/max(k0,1e-3); float s=(q.y>0.?g.x:-g.y)*m.x*m.x+g.z*m.y*m.y; float c=min(r.x,r.y),o=abs(q.x); d*=mix(1./sqrt(1.+s*s/(1.+6.*max(d,0.)*max(d,0.))),1.,smoothstep(0.,.14,o)); return o==0.?d:length(vec2(o,max(d+c,0.)))-c;} // past the ends the shape closes as a round cap
vec4 look(ivec2 b,vec2 x,float px){float t=sat((px-x.x)/(x.y-x.x))*float(b.y-1); int i=clamp(int(t+.5),1,b.y-2); float k=t-float(i); return .5*TB[b.x+i-1]*(.5-k)*(.5-k)+TB[b.x+i]*(.75-k*k)+.5*TB[b.x+i+1]*(.5+k)*(.5+k);}
float cone(vec3 p,vec4 a,vec4 b){vec3 q=p-a.xyz,d=b.xyz-a.xyz;float h=sat(dot(q,d)/dot(d,d));return length(q-d*h)-mix(a.w,b.w,h);}
void set(inout Surf u,int a,int b,int c,int d,int e,int f){u.deep=rgb(a);u.dark=rgb(b);u.mid=rgb(c);u.light=rgb(d);u.hi=rgb(e);u.refl=rgb(f);}
void blend(inout Surf u,int a,int b,int c,int d,int e,float k){u.deep=mix(u.deep,rgb(a),k);u.dark=mix(u.dark,rgb(b),k);u.mid=mix(u.mid,rgb(c),k);u.light=mix(u.light,rgb(d),k);u.hi=mix(u.hi,rgb(e),k);}
// hair: noise drawn out along one fixed way h (in the side view); areas with different ways are blended, never bent
float hair(vec3 p,vec2 h,float s){return vnoise(vec3(dot(p.xy,vec2(-h.y,h.x)),dot(p.xy,h)*.11,p.z)*s);}
`
const body = table([[-0.92, 2.22, 1.42, 0.24], [-0.84, 2.36, 1.22, 0.36], [-0.72, 2.43, 1.16, 0.42, 0.45], [-0.30, 2.37, 1.07, 0.51, 0.42], [0.10, 2.32, 1.02, 0.57, 0.42], [0.50, 2.35, 1.07, 0.55, 0.45], [0.85, 2.39, 1.26, 0.47], [1.08, 2.36, 1.41, 0.42], [1.27, 2.20, 1.56, 0.22]], 30)
// the head, along its own axis from the back of the skull (0) to the lips
const head = table([[-0.13, 0.08, -0.08, 0.05], [-0.03, 0.20, -0.17, 0.15], [0.12, 0.245, -0.235, 0.175], [0.28, 0.235, -0.255, 0.185], [0.45, 0.175, -0.215, 0.150], [0.62, 0.130, -0.165, 0.118], [0.78, 0.118, -0.148, 0.108], [0.90, 0.100, -0.148, 0.102], [0.98, 0.040, -0.125, 0.075], [1.02, -0.02, -0.09, 0.03]], 24)
// the same soft noise with a shorter program: the coat asks for it very often, and the shader must still compile quickly
const QUICK = /* glsl */ `
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 n=dot(i,vec3(1.,57.,113.))+vec4(0.,57.,113.,170.)+uSeed,m=mix(fract(sin(n)*43758.5453),fract(sin(n+1.)*43758.5453),f.x);m.xy=mix(m.xz,m.yw,f.y);return mix(m.x,m.y,f.z);}
#define vnoise(x) nz(x)
`
// head, leg, hair: 1 in the large study; more in the small picture, so they still show
function build(o) {
const H = headFrame([-1.50, 2.98, 0], 0.62, 0.38, o.head), onHead = H.on
const fore = (x, z, k, g) => chain([[x + 0.06, 1.62, z * 0.9, 0.21], [x + 0.10, 1.28, z, 0.155], [x + k, 0.76, z, 0.088], [x + k + 0.005, 0.66, z, 0.072], [x + g, 0.27, z, 0.060], [x + g - 0.005, 0.20, z, 0.078], [x + g - 0.055, 0.06, z, 0.095]])
const hind = (x, z, s, h, g) => chain([[x + s + 0.16, 1.72, z * 0.9, 0.30], [x + s, 1.36, z, 0.205], [x + h - 0.10, 0.98, z, 0.105], [x + h, 0.80, z, 0.090], [x + h - 0.01, 0.68, z, 0.070], [x + g, 0.27, z, 0.060], [x + g - 0.01, 0.20, z, 0.080], [x + g - 0.07, 0.06, z, 0.097]])
const thick = (l) => l.map(([a, ra, b, rb]) => [a, a[1] < 1.3 ? ra * o.leg : ra, b, b[1] < 1.3 ? rb * o.leg : rb])
const near = thick([...fore(-0.82, 0.25, 0.01, 0.01), ...hind(0.0, 0.27, 0.80, 1.29, 1.20)]), far = thick([...fore(-0.82, -0.25, -0.17, -0.20), ...hind(0.0, -0.27, 0.62, 1.00, 0.87)])
const horn = (z) => { const c = [[0.06, 0.19, 0.08 * z], [-0.06, 0.42, 0.11 * z], [-0.34, 0.56, 0.17 * z], [-0.66, 0.50, 0.22 * z]].map((q) => onHead(...q)); return chain([0, 0.16, 0.33, 0.5, 0.67, 0.84, 1].map((t) => [...bez(c, t), (0.076 - 0.064 * t ** 1.25) * o.head])) }
const horns = [...horn(1), ...horn(-1)]
const tail = chain([[1.24, 2.16, 0, 0.10], [1.36, 2.36, 0, 0.078], [1.43, 2.56, 0, 0.066], [1.43, 2.80, 0, 0.010]])
const chin = onHead(0.70, -0.11, 0), beard = chain([[...chin, 0.080], [chin[0] + 0.02, chin[1] - 0.18, chin[2], 0.066], [chin[0] + 0.09, chin[1] - 0.46, chin[2], 0.008]])
return QUICK + tables({ bd: body, hd: head }) + cones('NL', near) + cones('FL', far) + cones('HN', horns) + cones('TL', tail) + cones('BR', beard) + LOFT + H.code + `const float HR=${f(o.hair)};` + /* glsl */ `
const float EL=.58; // the ear: a cupped leaf that hangs out to the side and back; the hollow side looks forward
const vec3 EX=normalize(vec3(-.08,-.84,.55)),EZ=normalize(vec3(.72,.05,.62)-EX*dot(vec3(.72,.05,.62),EX)),EY=cross(EZ,EX);
vec3 toEar(vec3 h,float s){h.z*=s;h-=vec3(.03,.09,.145);return vec3(dot(h,EX),dot(h,EY),dot(h,EZ));}
float earW(float t){return .125*pow(sat(sin(PI*pow(t,.72))),.9)+.012+.030*smoothstep(.25,0.,t);}
float ear(vec3 q){float t=sat(q.x/EL),w=earW(t),bend=q.z-2.2*q.y*q.y+.16*t*t; vec2 e=vec2(max(abs(q.y)-w,0.),max(abs(bend)-.010,0.)); return (length(vec3(e,q.x-clamp(q.x,0.,EL)))-.014)*.75;}
vec2 map(vec3 p){
 float far=sdBox(p-vec3(-.38,1.85,0.),vec3(2.0,1.85,.75),.1); if(far>1.1)return vec2(far-.05,0.); // near the ground the true distance is needed, or the shadow gets false patches
 float d=loft(p,bdn,bdx),x=9.; vec2 r=vec2(9.,0.);
 // chest, shoulder and thigh under the skin, the neck, the near legs
 d=smin(d,sdEll(rz(p-vec3(-.86,1.79,0.),.20),vec3(.45,.60,.36)),.16);
 d=smin(d,sdEll(rz(p-vec3(-.84,1.80,.20),.25),vec3(.27,.50,.24)),.16); d=smin(d,sdEll(rz(p-vec3(1.01,1.78,.21),-.22),vec3(.36,.60,.27)),.20);
 {vec3 q=p;q.z*=1.42; float n=sdCone(q,vec3(-.78,1.94,0.),vec3(-1.56,2.90,0.),.47,.205); d=smin(d,n/1.2,.22);}
 if(p.y<2.1){float a=9.,b=9.; for(int i=O;i<13;i++){float c=cone(p,NLA[i],NLB[i]); if(i<6)a=smin(a,c,.05);else b=smin(b,c,.06); c=i<6?cone(p,FLA[i],FLB[i]):9.; if(i<6)x=smin(x,c,.05);} d=smin(d,a,.14);d=smin(d,b,.16);
  a=9.; for(int i=O+6;i<13;i++)a=smin(a,cone(p,FLA[i],FLB[i]),.06); x=min(x,a); r=U(r,vec2(max(x,-p.y),2.));}
 // head group
 vec3 h=toHead(p); float hb=(length(h-vec3(.35,.1,0.))-1.05)*HS; if(hb>.8)r=U(r,vec2(hb,0.)); else {
  float k=loft(h,hdn,hdx); k=smin(k,sdEll(h-vec3(.27,.135,.0),vec3(.10,.06,.185)),.07); k=smax(k,-(length((h-vec3(.30,.085,.205))*vec3(1.,1.15,1.))-.062),.03); d=smin(d,k*HS,.10);
  float e=length(h-vec3(.30,.085,.140))-.055; r=U(r,vec2(e*HS,3.)); r=U(r,vec2(ear(toEar(h,1.))*HS,4.)); r=U(r,vec2(ear(toEar(h,-1.))*HS,6.));
  float o=9.; for(int i=O;i<12;i++)o=smin(o,cone(p,HNA[i],HNB[i]),.02); r=U(r,vec2(o,5.));
  float b=9.; for(int i=O;i<2;i++)b=smin(b,cone(p,BRA[i],BRB[i]),.05); b+=.008*sin(p.x*80.+p.y*14.)*sat((2.42-p.y)*5.); d=smin(d,b*.8,.05);}
 if(p.x>1.){vec3 q=p;q.z*=1.3; float t=9.; for(int i=O;i<3;i++)t=smin(t,cone(q,TLA[i],TLB[i]),.05); t+=.010*sin(p.x*70.-p.y*11.)*sat((p.y-2.4)*3.); d=smin(d,t*.85,.09);}
 // hollows: in front of the thigh, behind the shoulder, along the neck
 if(d<.3){vec2 e=(p.xy-vec2(.56,1.92))*vec2(1.3,.9); d+=.085*exp(-dot(e,e)*13.); e=(p.xy-vec2(-.46,1.62))*vec2(1.7,.7); d+=.060*exp(-dot(e,e)*13.); e=rot(-.25)*(p.xy-vec2(.66,1.45)); d+=.065*exp(-e.x*e.x*90.-e.y*e.y*9.);}
 r=U(r,vec2(max(d,-p.y)*.9,1.)); return r;}
// the way the hair lies: back along the body, down the neck, rump and legs, up the face. Shares of each: x neck, y legs, z rump, w face
const vec2 WB=normalize(vec2(.90,-.34)),WN=normalize(vec2(.66,-.75)),WL=normalize(vec2(.06,-1.)),WF=normalize(-HX.xy);
vec4 share(vec3 p){vec3 h=toHead(p); float n=smoothstep(-.45,-1.25,p.x+.25*(p.y-1.9)),l=p.x>1.2&&p.y>2.1?smoothstep(2.20,2.34,p.y):smoothstep(1.35,.95,p.y),q=smoothstep(.60,1.25,p.x)*smoothstep(2.35,1.85,p.y),f=p.x<-1.1?smoothstep(-.05,.22,h.x)*smoothstep(-.48,-.24,h.y):0.; return vec4(n,l,q,f);}
vec3 lie(vec3 p){vec4 k=share(p); vec2 b=mix(WB,WN,k.x);b=mix(b,WN,k.z);b=mix(b,WL,k.y);b=mix(b,WF,k.w); if(p.x>1.26&&p.y>2.2)b=vec2(.2,1.); vec3 h=toHead(p); if(h.y<-.17&&h.x>.6&&p.x<-1.4)b=vec2(.12,-1.); return vec3(normalize(b),0.);}
float coat(vec3 p,float s){vec4 k=share(p); float a=mix(hair(p,WB,s),hair(p+1.,WN,s),max(k.x,k.z)); a=mix(a,hair(p+2.,WL,s),k.y); return mix(a,hair(p+3.,WF,s),k.w);}
float bump(vec3 p,float id){if(id>4.5&&id<5.5)return .008*sin((p.x*.6+p.y)*62.+2.*vnoise(p*9.))+.005*vnoise(p*40.); if(id>2.5&&id<3.5)return 0.; if(p.y<.13)return .002*vnoise(p*30.); return HR*(.009*coat(p,62./HR)+.005*coat(p,120./HR)+.008*coat(p,30./HR));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 h=toHead(p),l=lie(p); float t=vnoise(p*2.3),s=coat(p,72./HR),s2=coat(p+3.,32./HR);
 if(id>2.5&&id<3.5){set(u,0x0c0806,0x2a170a,0x7a4a16,0xc08230,0xfff4dc,0x9a6a30); vec2 e=h.xy-vec2(.30,.085); e=rot(.5)*e; float pu=smoothstep(.016,.008,abs(e.y))*smoothstep(.040,.030,abs(e.x)); u.lift=.02-.9*pu-.6*smoothstep(.030,.046,length(e)); u.gloss=2.;u.gpow=40.;u.len=.1;u.fine=1.;return;}
 if(id>4.5&&id<5.5){set(u,0x17110d,0x3a2f26,0x6a5b4c,0xa69480,0xe8dcc8,0x8a7460); u.lift=.04+.05*sin((p.x*.6+p.y)*62.+2.*vnoise(p*9.))+(vnoise(p*30.)-.5)*.2;u.gloss=.5;u.gpow=14.;u.contrast=1.25;u.len=.2;u.fine=.9;u.dir=vec3(.5,.9,0.);return;}
 // coat: brown-black with warm lights; a darker line along the back
 set(u,0x0d0706,0x211510,0x432c20,0x86634d,0xecd9c0,0xa8825f); u.mid=mix(u.mid,rgb(0x33241e),t);u.light=mix(u.light,rgb(0x6f5a4f),t*.8);
 u.lift=-.01+(s-.5)*.30+(s2-.5)*.14; u.gloss=.34;u.gpow=7.;u.contrast=1.42;u.detail=1.15;u.reflA=.78;u.len=.34;u.fine=.5;u.top=.90;u.dir=l;
 if(id>1.5&&id<2.5)u.lift-=.14;
 // lighter marks: a stripe down the face, the muzzle, the inside of the ear, socks, the belly
 float face=step(p.x,-1.3)*step(1.9,p.y)*smoothstep(-.05,.1,h.x); float st=face*max(smoothstep(.075,.025,abs(h.y-.045-.11*(1.-h.x)+.06*(s-.5)))*smoothstep(.34,.46,h.x)*smoothstep(1.,.8,h.x),smoothstep(.82,.92,h.x+.14*(s-.5)));
 float sock=smoothstep(.66,.42,p.y+.30*(s-.5))*.8; float bel=smoothstep(1.30,1.05,p.y+.3*(s-.5))*smoothstep(-.65,-.35,p.x)*smoothstep(.75,.45,p.x)*.6; float m=max(st*.9,max(sock,bel)); if(id>1.5&&id<2.5)m*=.8;
 blend(u,0x4a3526,0x86684c,0xbd9c78,0xe2c8a4,0xfbf0dc,m);
 if(id>3.5){vec3 q=toEar(h,id<5.?1.:-1.); float t1=sat(q.x/EL),w=earW(t1); vec3 ez=HX*EZ.x+HY*EZ.y+HZ*EZ.z*(id<5.?1.:-1.),ex=HX*EX.x+HY*EX.y+HZ*EX.z*(id<5.?1.:-1.); float in1=step(0.,dot(n,ez))*smoothstep(1.,.62,abs(q.y)/w+.5*(s-.5))*smoothstep(.0,.12,t1)*smoothstep(1.,.8,t1); blend(u,0x2c1a15,0x6a463a,0xa27665,0xcfa591,0xf4e2d2,in1*.85);
  u.lift+=.15-.36*in1*smoothstep(.5,.0,abs(q.y)/w)*smoothstep(.75,.1,t1); u.dir=ex+cross(ez,ex)*q.y*2.5;u.len=.24;return;}
 if(p.y<.135){float fx=abs(p.z)-.26; set(u,0x0e0a08,0x2c231d,0x54473d,0x8e7f70,0xd8cab8,0x7c6654);u.lift=.02-.5*smoothstep(.014,.004,abs(fx));u.gloss=.5;u.gpow=18.;u.dir=vec3(.2,1.,0.);u.len=.14;}
 if(face>0.){ // nostril, mouth, lids
  float no=smoothstep(.030,.010,length((h.xy-vec2(.935,.030))*vec2(1.,1.9))),mo=smoothstep(.012,.003,abs(h.y+.070+.05*(h.x-.9)))*smoothstep(.70,.80,h.x); u.lift-=.7*no+.5*mo; float ey=length((h.xy-vec2(.30,.085))*vec2(1.,1.2)); u.lift-=.45*smoothstep(.085,.055,ey); u.lift+=.20*smoothstep(.03,.0,abs(ey-.105))*step(.085,h.y);}
}`
}
const pencils = ['#fff6e6', '#f4e2c6', '#e2c8a4', '#cbab86', '#b08c68', '#93704f', '#785840', '#614636', '#4e3a2f', '#3e2d24', '#30211a', '#221712', '#150e0b', '#8a7668', '#6c5b50', '#50443e', '#d6a68c', '#a87460', '#c98a2c', '#7a4a16', '#a99a88']
const dark = { color: ['#2a1c15', '#1c120d', '#3c2a20'], w: 1.9, search: 0.45, press: 0.7 }
const edges = { 1: dark, 2: { ...dark, search: 0.2 }, 3: { color: ['#150e0b'], w: 1.6, search: 0 }, 4: { ...dark, w: 1.6, search: 0.2 }, 5: { color: ['#2a201a', '#3e3228'], w: 1.7, search: 0.2 } }
export default {
  aspect: 1.0, seed: 3, step: 0.85,
  camera: { eye: [-0.3, 4.9, 17], at: [-0.28, 1.70, 0], fov: 15.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.06],
  shapes: build({ head: 1, leg: 1, hair: 1 }), pencils, edges,
  voice: { amount: 0.8, hide: 0.45 },
  ground: { cast: 1.0, reach: 0.55, tint: ['#a8804c', '#8a8a4c', '#b8905c'], tintShare: 0.22 },
}
// for buttons: the same goat with a bigger head, sturdier legs and coarser hair, almost no shadow
export const small = {
  aspect: 1, seed: 3, step: 0.85,
  camera: { eye: [-0.3, 4.9, 17], at: [-0.52, 1.88, 0], fov: 14.3 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.06],
  shapes: build({ head: 1.24, leg: 1.3, hair: 1.7 }).replace('u.lift=-.01+', 'u.lift=.12+'), pencils, edges, voice: { amount: 0.5, hide: 0.4 },
  ground: { cast: 0.05, amount: 0.4, reach: 0.5, tint: ['#a8804c'] },
}
