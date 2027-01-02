// HEN: one russet-brown hen standing in side view, red comb and wattles, folded wing, dark tail, yellow legs.
import { f, v3 } from '../engine/light.mjs'
import { LOFT, chain, cones, table, tables } from './goat.mjs'
const body = table([[-0.78, 2.16, 1.34, 0.26], [-0.70, 2.24, 1.18, 0.40], [-0.55, 2.35, 1.00, 0.56], [-0.15, 2.28, 0.91, 0.62], [0.25, 2.19, 0.92, 0.60], [0.60, 2.19, 0.98, 0.55], [0.90, 2.28, 1.16, 0.46], [1.15, 2.42, 1.48, 0.34], [1.33, 2.50, 1.80, 0.21], [1.45, 2.47, 2.06, 0.08]], 30)
// outline of the folded wing, in its own axes from the shoulder back to the tip
const wing = table([[-0.02, 0.06, -0.10, 0.1], [0.06, 0.20, -0.28, 0.1], [0.25, 0.29, -0.44, 0.1], [0.60, 0.28, -0.52, 0.1], [0.95, 0.22, -0.46, 0.1], [1.30, 0.17, -0.27, 0.1], [1.60, 0.12, -0.08, 0.1], [1.72, 0.07, 0.01, 0.1]], 24)
const neck = chain([[-0.60, 1.92, 0, 0.47], [-0.84, 2.38, 0, 0.315], [-0.98, 2.76, 0, 0.205], [-1.04, 3.06, 0, 0.170]])
const LIFT = 0.16 // the whole bird is raised by this much; the feet reach down again
// tail feathers: angle, length, width, place sideways
const TAIL = (list) => list.map(([a, l, w, z]) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180), l, w, z])
const FAN = [[80, 1.16, 0.150, -0.14], [71, 1.30, 0.175, -0.10], [61, 1.36, 0.170, -0.05], [51, 1.33, 0.180, 0.0], [41, 1.20, 0.165, 0.05], [31, 1.08, 0.170, 0.09], [21, 0.92, 0.150, 0.13]]
const BROAD = [[78, 1.20, 0.215, -0.10], [63, 1.34, 0.225, -0.04], [47, 1.30, 0.225, 0.02], [31, 1.10, 0.215, 0.07], [17, 0.88, 0.190, 0.12]] // fewer and wider, for the small picture
// how the feathers flow over the body: a bending map w = a z + b z^2 that keeps right angles. Wanted ways at two places, as complex numbers
const flow = ([z1, w1], [z2, w2]) => { const sub = (p, q) => [p[0] - q[0], p[1] - q[1]], mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]], dz = sub(z2, z1), dw = sub(w2, w1), m = dz[0] ** 2 + dz[1] ** 2, b2 = mul(dw, [dz[0] / m, -dz[1] / m]), a = sub(w1, mul(b2, z1)); return `vec4(${[...a, b2[0] / 2, b2[1] / 2].map(f)})` }
// head, leg, plume: 1 in the large study; more in the small picture, so they still show
function build(o) {
const tail = TAIL(o.fan)
const leg = (x, z) => chain([[x - 0.02, 1.36, z * 0.9, 0.40], [x + 0.09, 1.00, z, 0.265], [x + 0.17, 0.72, z, 0.098]])
const thick = (l) => l.map(([a, ra, b, rb]) => [a, ra * o.leg, b, rb * o.leg])
const shank = (x, z) => { const a = [x - 0.03, 0.10 - LIFT, z], toe = (dx, dz, r = 1) => [[...a, 0.052 * r], [x - 0.03 + dx * 0.55, 0.066 - LIFT, z + dz * 0.55, 0.044 * r], [x - 0.03 + dx, 0.032 - LIFT, z + dz, 0.028 * r], [x - 0.03 + dx * 1.2, 0.012 - LIFT, z + dz * 1.2, 0.007]]
  return thick([...chain([[x + 0.17, 0.74, z, 0.078], [x + 0.145, 0.63, z, 0.060], [x + 0.04, 0.22, z, 0.046], [x - 0.01, 0.04, z, 0.050], [...a, 0.062]]), ...chain(toe(-0.36, 0.13)), ...chain(toe(-0.38, -0.05)), ...chain(toe(-0.16, 0.26)), ...chain(toe(0.20, 0.02, 0.9))]) }
const NX = 0.02, FX = -0.24, near = shank(NX, 0.24), farL = shank(FX, -0.24)
return tables({ bd: body, wg: wing }) + cones('NK', neck) + cones('TH', [...leg(NX, 0.24), ...leg(FX, -0.24)]) + cones('SH', [...near, ...farL]) +
  `const vec4 TF[${tail.length}]=vec4[${tail.length}](${tail.map((t) => `vec4(${t.slice(0, 4).map(f)})`)});const float TZ[${tail.length}]=float[${tail.length}](${tail.map((t) => f(t[4]))});
const vec4 FB=${flow([[-0.95, 1.55], [0.42, 0.88]], [[0.75, 1.45], [0.96, 0.10]])},FN=${flow([[-1.02, 2.95], [0.22, 0.97]], [[-0.35, 1.95], [0.80, 0.60]])};
const float LIFT=${f(LIFT)},HS=${f(o.head)},PS=${f(o.plume)};const vec3 HC=vec3(-1.00,2.86,0.);
vec3 atHead(vec3 p){return (p-HC)/HS+HC;}
const int NT=${tail.length},NSH=${near.length};
` + LOFT + /* glsl */ `
vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec2 along(vec2 z,vec4 k){return cm(k.xy,z)+cm(k.zw,cm(z,z));} // x = along the feathers, y = across
vec2 way(vec2 z,vec4 k){vec2 d=k.xy+2.*cm(k.zw,z);return normalize(vec2(d.x,-d.y));}
// ---- overlapping feathers in staggered rows; q.x runs toward the tips, rows after R do not exist
// x = height, y = number (below 0: no feather here), z = place across -1..1, w = way back from its own tip; gS = way past the tip lying over it
float gS;
vec4 plume(vec2 q,float L,float W,float sharp,float R){q/=vec2(L,W); float r0=floor(q.x)-1.; gS=9.;
 for(int i=O;i<5;i++){float r=r0+float(i); if(r>R)break; float a=q.y+.5*mod(r,2.),j=floor(a),v=2.*(a-j)-1.,h=h21(vec2(r*1.7+5.,j)),tip=r+1.+(h-.5)*.36-sharp*pow(abs(v),2.2);
  if(q.x<tip){float w=tip-q.x; return vec4(1.-.75*sat(w/1.7)-.22*v*v,r*7.+j*1.3+h,v,w);} gS=min(gS,q.x-tip);}
 return vec4(0.,-99.,0.,0.);}
const vec2 WO=vec2(-.58,1.90),WD=normalize(vec2(1.,.055)); // wing: place of the shoulder, way it lies
vec2 onWing(vec3 p){vec2 q=p.xy-WO;return vec2(dot(q,WD),dot(q,vec2(-WD.y,WD.x)));}
// tail feather i: along, across, sideways
vec3 onTail(vec3 p,int i){vec2 q=p.xy-vec2(1.02,2.06); vec2 d=TF[i].xy; vec2 t=vec2(dot(q,d),dot(q,vec2(-d.y,d.x))); t.y+=.16*t.x*t.x; return vec3(t,p.z-TZ[i]);}
float tooth(float x){float u=(x+1.235)/.395; if(u<0.||u>1.)return 0.; float k=abs(fract(u*5.)-.5)*2.; return (.115+.145*pow(1.-k,.85))*(.52+.56*sin(PI*pow(u,.85)*.92+.1));} // height of the comb
vec2 map(vec3 p){
 float far=sdBox(p-vec3(.25,1.85,0.),vec3(1.80,1.90,.70),.1); if(far>1.1)return vec2(far-.05,0.); p.y-=LIFT;
 float d=smin(loft(p,bdn,bdx),sdEll(rz(p-vec3(-.58,1.70,0.),.22),vec3(.60,.64,.50)),.14),b=d; vec2 r=vec2(9.,0.); // body and full breast
 {float n=9.; for(int i=O;i<3;i++)n=smin(n,cone(p*vec3(1.,1.,1.08),NKA[i],NKB[i]),.03); d=smin(d,n*.95,.22);}
 vec3 g=atHead(p); d=smin(d,sdEll(g-vec3(-1.08,3.13,0.),vec3(.205,.180,.155))*HS,.06); // skull
 if(p.y<1.75){float n=9.,m=9.; for(int i=O;i<2;i++){n=smin(n,cone(p,THA[i],THB[i]),.04);m=smin(m,cone(p,THA[i+2],THB[i+2]),.04);} d=smin(d,n,.12); r=U(r,vec2(m,2.));
  n=9.; for(int i=O;i<2*NSH;i++){float c=cone(p,SHA[i],SHB[i]); if(c<n)n=c;} r=U(r,vec2(max(n,-LIFT-p.y),4.));}
 // the folded wing lies on the body like a shell
 if(p.z>0.){vec2 q=onWing(p); vec4 w=look(wgn,wgx,q.x); float e=max(max(q.y-w.x,w.y-q.y)*.72,max(-q.x-.02,q.x-1.70)); float s=smax(b-.055-.02*smoothstep(1.,.0,q.x),e,.05); r=U(r,vec2(max(s,-.25-b),3.));}
 // tail
 if(p.x>.75&&p.y>1.7)for(int i=O;i<NT;i++){vec3 t=onTail(p,i); float u=sat(t.x/TF[i].z),w=TF[i].w*(.62+.38*smoothstep(0.,.45,u))*sqrt(max(1.-pow(u,7.),0.)); vec3 e=vec3(t.x-clamp(t.x,0.,TF[i].z),max(abs(t.y)-w,0.),max(abs(t.z+.5*t.y*t.y-.10*u*u)-.010,0.)); r=U(r,vec2((length(e)-.014)*.8,10.+float(i)));}
 // comb, wattles, ear, beak, eye
 if(p.y>2.3&&p.x<-.4){p=g; vec2 k=vec2(9.,0.); float co=max(abs(p.z+.012*sin(p.x*17.))-.030*(1.15-.9*sat((p.y-3.24)*3.)),max(max(p.y-3.24-tooth(p.x),3.14+.20*smoothstep(-1.02,-.85,p.x)-p.y),abs(p.x+1.037)-.19)); k=U(k,vec2((co-.014)*.5,5.));
  vec3 q=p-vec3(-1.215,2.885,0.);q.z=abs(q.z)-.055; q.xy=rot(.10)*q.xy; k=U(k,vec2(sdEll(q,vec3(.085+.02*sin(q.y*9.+1.),.165,.040))*.8,6.)); k=U(k,vec2(sdEll(p-vec3(-.965,3.000,.150),vec3(.055,.090,.030)),7.));
  float bk=sdCone(p*vec3(1.,1.,1.25),vec3(-1.20,3.135,0.),vec3(-1.460,3.045,0.),.096,.010),lw=sdCone(p*vec3(1.,1.,1.25),vec3(-1.18,3.060,0.),vec3(-1.400,3.012,0.),.064,.010); k=U(k,vec2(min(bk,lw)/1.1,8.)); k=U(k,vec2(length(p-vec3(-1.115,3.170,.112))-.050,9.)); r=U(r,vec2(k.x*HS,k.y));}
 r=U(r,vec2(d*.9,1.)); return r;}
// which feather lies on top at p: the layers are asked in the order they cover each other. gK: 1 neck, 2 body, 3 small wing feathers, 4 long wing feathers, 5 thigh
float gK; vec2 gD;
vec4 coat(vec3 p,float id){vec4 o; if(id>2.5){vec2 q=onWing(p); gD=WD; gK=3.; o=plume(q+vec2(.05,.07*sin(q.x*2.)),.150*PS,.165*PS,.85,PS>1.2?1.:2.); if(o.y>-50.)return o; float s=gS*.15; o=plume(q+vec2(.02-.30*abs(q.y+.1),0.),.36,.125*PS,.50,1.); if(o.y>-50.){gS=min(s,gS*.36)*6.;o.y+=40.;return o;}
   gK=4.; s=gS*.36; vec2 k=vec2(q.x,q.y+.05+.16*q.x*q.x*step(q.y,.2)); float j=floor(k.y/(.088*PS)+.3),v=2.*fract(k.y/(.088*PS)+.3)-1.; gD=normalize(vec2(1.,-.10)); gS=s*6.; return vec4(.55-.45*v,80.+j,v,(1.72-q.x+.04*j)/.15);}
 if(id<1.5){vec2 q=along(p.xy,FN)-along(vec2(-1.03,2.98),FN); gK=1.; gD=way(p.xy,FN); if(p.x<.3&&p.y>1.5){o=plume(q,.200*PS,.078*PS,1.5,floor(5./PS-.5)); if(o.y>-50.)return o;}}
 float s=id<1.5&&p.x<.3&&p.y>1.5?gS*.2:9.; gK=2.; gD=way(p.xy,FB); if(p.y<1.12){gK=5.;} o=plume(along(p.xy,FB)+7.,.150*PS,.155*PS,.85,999.); gS=min(gS,s/.15); return o;}
float bump(vec3 p,float id){p.y-=LIFT; if(id<3.5){if(p.x<-.95&&atHead(p).y>3.0)return .006*vnoise(p*40.); vec4 c=coat(p,id); float sh=exp(-c.z*c.z*90.); return (gK>3.5&&gK<4.5?.030:.036)*c.x+.006*sh+.006*vnoise2(vec2(c.w*3.-abs(c.z)*2.5+c.y,c.z*7.));}
 if(id<4.5)return .010*smoothstep(.2,.5,abs(fract(p.y*17.)-.5))+.003*vnoise(p*40.); if(id<7.5)return .014*vnoise(p*26.)+.006*vnoise(p*60.); if(id>9.5){int i=int(id-9.5); vec3 t=onTail(p,i); return .010*exp(-t.y*t.y*900.)+.006*vnoise2(vec2(t.x*9.-abs(t.y)*20.,t.y*50.));} return 0.;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 p.y-=LIFT; float t=vnoise(p*2.2); u.len=.3; vec3 p0=p; if(p.x<-.4&&p.y>2.3&&(id<1.5||id>4.5))p=atHead(p);
 if(id>8.5&&id<9.5){set(u,0x080504,0x3a1606,0xb4581a,0xe89a3c,0xfff8ec,0xc07030); float e=length(p.xy-vec2(-1.118,3.170)); u.lift=.16-1.1*smoothstep(.026,.020,e)-.5*smoothstep(.040,.048,e);u.gloss=2.4;u.gpow=40.;u.len=.08;u.fine=1.;return;}
 if(id>7.5&&id<8.5){set(u,0x553210,0x9c6826,0xdaa850,0xf4d488,0xfff6dc,0xd09848); u.lift=.03-.55*smoothstep(.010,.003,abs(p.y-3.050+.16*(p.x+1.2)*-1.*.0-.10*(p.x+1.2)))-.5*smoothstep(.016,.007,length(p.xy-vec2(-1.262,3.135)));u.gloss=.6;u.gpow=16.;u.len=.16;u.fine=.9;u.dir=vec3(1.,.3,0.);return;}
 bool skin=id<1.5&&p.x<-1.0&&p.y>2.96&&length((p.xy-vec2(-1.15,3.13))*vec2(.85,1.))<.150+.03*(vnoise(p*16.)-.5);
 if((id>4.5&&id<7.5)||skin){set(u,0x560a0c,0x961618,0xcc2c24,0xea6650,0xffe6da,0xd25a46); u.lift=.02+(vnoise(p*24.)-.5)*.28; u.gloss=.55;u.gpow=12.;u.contrast=1.3;u.len=.16;u.fine=.7;u.dir=id<5.5?vec3(.1,1.,0.):vec3(0.,1.,.2); if(id>6.5)blend(u,0x6a1a16,0xa83c30,0xd86a54,0xf2a890,0xfff0e6,.6); if(skin){float e=length((p.xy-vec2(-1.118,3.166))*vec2(.9,1.1));u.lift+=.10-.5*smoothstep(.066,.050,e);} return;}
 if(id>3.5&&id<4.5){set(u,0x5a3a10,0x9a6c20,0xd6a23c,0xf2cf74,0xfff4d0,0xd09a48); float sc=abs(fract(p.y*17.)-.5); u.lift=.02-.32*smoothstep(.40,.5,sc)+(vnoise(p*30.)-.5)*.2; u.gloss=.35;u.gpow=14.;u.contrast=1.25;u.dir=p.y>-.01?vec3(0.,1.,0.):vec3(1.,0.,.1);u.len=.16;u.fine=.9;if(p.z<0.)u.lift-=.14;return;}
 if(id>9.5){int i=int(id-9.5); vec3 q=onTail(p,i); float w=q.y/TF[i].w,sh=smoothstep(.10,.03,abs(w)),ba=vnoise2(vec2(q.x*8.-abs(q.y)*18.+float(i),q.y*46.)); // dark tail: brown-black with a cool green shine
  set(u,0x0a0809,0x1e1a1b,0x3e3a38,0x7c7c74,0xdfe2d6,0x7a5640); u.mid=mix(u.mid,rgb(0x2f4038),.55*t+.2);u.light=mix(u.light,rgb(0x6f8a7c),t*.6); float ro=smoothstep(.55,.15,q.x+.2*(ba-.5)); blend(u,0x2a0f07,0x5a2814,0x8c4826,0xbe7a4a,0xf0d2b0,ro*.8);
  u.lift=.04+.14*sh+(ba-.5)*.36-.16*smoothstep(.75,1.,abs(w)); u.gloss=.5;u.gpow=9.;u.contrast=1.3;u.reflA=.6;u.len=.32;u.fine=.5;u.dir=vec3(TF[i].xy+vec2(-TF[i].y,TF[i].x)*sign(w)*.45,0.);return;}
 p=p0; vec4 c=coat(p,id); float k=gK,s=gS,h=h11(c.y*3.7+2.),v=c.z,ba=vnoise2(vec2(c.w*4.-abs(v)*3.+c.y*3.,v*8.)),shaft=smoothstep(.16,.04,abs(v)),edge=smoothstep(.34,.10,c.w),under=smoothstep(.45,.0,s);
 set(u,0x2c0e06,0x642a12,0xa4522a,0xd88c50,0xfbe6c8,0xb4683c); u.mid=mix(u.mid,rgb(0x8c4020),t*.7); u.len=.20;u.contrast=1.28;u.detail=1.15;u.gloss=.26;u.gpow=8.;u.reflA=.6;u.fine=.6;u.top=.92;
 if(k<1.5)blend(u,0x40160a,0x843a14,0xc8702c,0xeeaa5c,0xfff0cc,.85); // golden neck
 else if(k<2.5)blend(u,0x3a170c,0x7c3c20,0xbc6e42,0xe6aa7a,0xfdeedd,.6*smoothstep(.4,-.6,p.x)); else if(k>4.5)blend(u,0x40200f,0x84502e,0xc08656,0xe8bc8c,0xfdf0de,.6);
 else if(k>3.5)blend(u,0x1c0a06,0x451d10,0x763819,0xac683c,0xefcca4,.85); else if(k>2.5)blend(u,0x2c0e06,0x622810,0x9c4a22,0xcc7c42,0xf8dcb4,.85);
 vec2 g=gD,o=vec2(-g.y,g.x); u.dir=vec3(g+o*sign(v)*(k<1.5?.25:.6)*smoothstep(.05,.3,abs(v)),0.);
 u.lift=.04+(h-.5)*.20+(ba-.5)*.34+.12*shaft+(k<1.5?.10:.20)*edge-.42*under-.10*smoothstep(.3,1.6,c.w); if(k>2.5&&k<4.5)u.lift-=.05; if(k>3.5&&k<4.5){u.lift+=.08-.34*smoothstep(-.55,-1.,v)-.0*edge;u.len=.5;} if(id>1.5&&id<2.5)u.lift-=.18;
 if(k<1.5)u.len=.26; if(p.y>2.95&&p.x<-.85){u.len=.14;u.lift+=.02;}
}`
}
const pencils = ['#fff4e2', '#fde2c0', '#f6c994', '#ecac68', '#dc8c46', '#c87032', '#ae5626', '#90421e', '#723016', '#54200e', '#38130a', '#200b07', '#fbd0c0', '#ee7a62', '#d83a2c', '#b01e1c', '#7a1012', '#f6d880', '#dcaa44', '#a87824', '#dfe2d6', '#8c9a8e', '#566a60', '#3c3a38', '#262224', '#121012']
const line = { color: ['#5a2410', '#42180a', '#74341a'], w: 1.9, search: 0.45, press: 0.65 }, red = { color: ['#7a1012', '#5c0a0c'], w: 1.7, search: 0.1, press: 0.7 }, quill = { color: ['#141012', '#2a2220'], w: 1.7, search: 0.3, press: 0.7 }
const edges = { 1: line, 2: { ...line, search: 0.2 }, 3: { ...line, w: 1.7, search: 0, press: 0.5 }, 4: { color: ['#7a5418', '#5a3a10'], w: 1.5, search: 0.1, press: 0.6 }, 5: red, 6: red, 7: { ...red, w: 1.5, press: 0.5 }, 8: { color: ['#6a441c'], w: 1.5, search: 0, press: 0.6 }, 9: { color: ['#1c0c06'], w: 1.5, search: 0 }, ...Object.fromEntries(FAN.map((_, i) => [10 + i, quill])) }
export default {
  aspect: 1.06, seed: 4, step: 0.82,
  camera: { eye: [0.1, 5.0, 17], at: [0.22, 1.76, 0], fov: 14.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.06],
  shapes: build({ head: 1, leg: 1, plume: 1, fan: FAN }), pencils, edges,
  voice: { amount: 0.75, hide: 0.42 },
  ground: { cast: 1.0, reach: 0.5, tint: ['#c08a48', '#a8743c', '#c8a060'], tintShare: 0.22 },
}
// for buttons: the same hen with a bigger head, sturdier legs, large feathers and a broad tail, almost no shadow
export const small = {
  aspect: 1, seed: 4, step: 0.82,
  camera: { eye: [0.1, 5.0, 17], at: [0.20, 1.92, 0], fov: 13.9 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.06],
  shapes: build({ head: 1.32, leg: 1.35, plume: 1.55, fan: BROAD }), pencils, edges, voice: { amount: 0.5, hide: 0.4 },
  ground: { cast: 0.05, amount: 0.4, reach: 0.5, tint: ['#c08a48'] },
}
