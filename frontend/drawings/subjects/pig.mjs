// PIG: a rounded pink village pig with a few dark patches, standing in side view: short legs, flat snout, curled tail.
import { f, v3 } from '../engine/light.mjs'
import { LOFT, chain, cones, headFrame, table, tables } from './goat.mjs'
const body = table([[-0.98, 2.17, 0.80, 0.46], [-0.84, 2.25, 0.71, 0.54], [-0.62, 2.32, 0.64, 0.60, 0.45], [-0.18, 2.39, 0.57, 0.67, 0.42], [0.31, 2.39, 0.56, 0.69, 0.42], [0.75, 2.32, 0.66, 0.65, 0.46], [1.08, 2.18, 0.85, 0.57, 0.52], [1.30, 1.94, 1.06, 0.34]], 30)
// the head along its own axis: 0 back of the skull, 1.2 the flat end of the snout
const head = table([[-0.16, 0.20, -0.30, 0.18], [0.00, 0.37, -0.46, 0.36], [0.18, 0.42, -0.53, 0.42], [0.38, 0.37, -0.53, 0.40], [0.56, 0.255, -0.47, 0.330], [0.74, 0.180, -0.385, 0.265], [0.90, 0.150, -0.300, 0.215], [1.02, 0.140, -0.235, 0.186], [1.12, 0.145, -0.205, 0.175]], 26)
// head, leg, hair: 1 in the large study; more in the small picture, so they still show
function build(o) {
const H = headFrame([-1.16, 1.74, 0.02], 0.42, 0.52, o.head)
const fore = (x, z, k, g) => chain([[x, 1.06, z * 0.85, 0.30], [x + 0.03, 0.80, z, 0.225], [x + k, 0.46, z, 0.140], [x + k, 0.38, z, 0.120], [x + g, 0.19, z, 0.104], [x + g - 0.01, 0.15, z, 0.112], [x + g - 0.06, 0.045, z, 0.115]])
const hind = (x, z, s, h, g) => chain([[x + s + 0.14, 1.10, z * 0.85, 0.40], [x + s + 0.06, 0.84, z, 0.285], [x + h - 0.02, 0.56, z, 0.165], [x + h, 0.46, z, 0.140], [x + g + 0.01, 0.22, z, 0.108], [x + g, 0.16, z, 0.116], [x + g - 0.06, 0.045, z, 0.118]])
const thick = (l) => l.map(([a, ra, b, rb]) => [a, a[1] < 0.9 ? ra * o.leg : ra, b, b[1] < 0.9 ? rb * o.leg : rb])
const near = thick([...fore(-0.68, 0.34, 0.0, 0.0), ...hind(0.0, 0.36, 0.90, 1.13, 1.05)]), far = thick([...fore(-0.68, -0.34, -0.22, -0.26), ...hind(0.0, -0.36, 0.64, 0.80, 0.69)])
// the tail: a thin rope with one full loop
const tail = chain(Array.from({ length: 19 }, (_, i) => { const t = i / 18, a = 2 * Math.PI * 1.22 * t; return [1.40 + 0.40 * t - 0.125 * Math.sin(a), 1.78 + 0.02 * t + 0.135 * (1 - Math.cos(a)), 0.02 + 0.13 * t, (0.050 - 0.030 * t) * o.leg ** 1.6] }))
return tables({ bd: body, hd: head }) + cones('NL', near) + cones('FL', far) + cones('TL', tail) + LOFT + H.code + `const float HR=${f(o.hair)};` + /* glsl */ `
const float EL=.62; // the ear: a broad leaf that stands up and leans forward over the eye
const vec3 EX=normalize(vec3(.20,.90,.30)),EZ=normalize(vec3(.70,-.35,.55)-EX*dot(vec3(.70,-.35,.55),EX)),EY=cross(EZ,EX);
vec3 toEar(vec3 h,float s){h.z*=s;h-=vec3(.10,.30,.25);return vec3(dot(h,EX),dot(h,EY),dot(h,EZ));}
float earW(float t){return .245*pow(sat(1.-t),.60)*(.66+.34*smoothstep(0.,.35,t))+.006;}
float ear(vec3 q){float t=sat(q.x/EL),w=earW(t),bend=q.z-1.0*q.y*q.y-.20*t*t; vec2 e=vec2(max(abs(q.y)-w,0.),max(abs(bend)-.014,0.)); return (length(vec3(e,q.x-clamp(q.x,0.,EL)))-.018)*.7;}
vec2 map(vec3 p){
 float far=sdBox(p-vec3(-.17,1.30,.06),vec3(2.10,1.30,.86),.1); if(far>1.1)return vec2(far-.05,0.);
 float d=loft(p,bdn,bdx),x=9.; vec2 r=vec2(9.,0.);
 d=smin(d,sdEll(rz(p-vec3(-.70,1.32,.28),.15),vec3(.40,.56,.34)),.20); d=smin(d,sdEll(rz(p-vec3(.96,1.38,.28),-.20),vec3(.46,.66,.36)),.22);
 if(p.y<1.6){float a=9.,b=9.; for(int i=O;i<12;i++){float c=cone(p,NLA[i],NLB[i]),e=cone(p,FLA[i],FLB[i]); if(i<6){a=smin(a,c,.05);x=smin(x,e,.05);}else b=smin(b,c,.06);} d=smin(d,a,.16);d=smin(d,b,.18);
  a=9.; for(int i=O+6;i<12;i++)a=smin(a,cone(p,FLA[i],FLB[i]),.06); x=min(x,a); r=U(r,vec2(max(x,-p.y),2.));}
 vec3 h=toHead(p); float hb=(length(h-vec3(.50,.05,0.))-1.15)*HS; if(hb>.8)r=U(r,vec2(hb,0.)); else {
  float k=loft(h,hdn,hdx); k=smax(k,h.x-1.12,.03); k=smin(k,sdEll(h-vec3(.24,-.25,0.),vec3(.34,.25,.42)),.15); // cheeks
  vec2 sn=vec2(length(vec2((h.y+.028)*1.04,h.z))-.190,abs(h.x-1.105)-.035); k=smin(k,length(max(sn,0.))+min(max(sn.x,sn.y),0.)-.020,.05); // the flat disc of the snout
  vec3 no=vec3(h.x-1.18,h.y+.028,abs(h.z)-.072); k=smax(k,-(length(no*vec3(.8,.74,1.2))-.046),.02);
  k=smax(k,-(length((h-vec3(.50,.165,.335))*vec3(1.,1.2,1.))-.055),.03); d=smin(d,k*HS,.20);
  r=U(r,vec2((length(h-vec3(.50,.160,.258))-.050)*HS,3.)); r=U(r,vec2(ear(toEar(h,1.))*HS,4.)); r=U(r,vec2(ear(toEar(h,-1.))*HS,5.));}
 if(p.x>1.2&&p.y>1.3){float t=9.; for(int i=O;i<18;i++)t=smin(t,cone(p,TLA[i],TLB[i]),.012); r=U(r,vec2(t,6.));}
 // folds: behind the shoulder, in front of the thigh, at the neck
 if(d<.3){vec2 e=(p.xy-vec2(-.30,1.15))*vec2(1.7,.6); d+=.060*exp(-dot(e,e)*12.); e=rot(-.35)*(p.xy-vec2(.53,.98)); d+=.085*exp(-e.x*e.x*60.-e.y*e.y*6.); e=rot(.28)*(p.xy-vec2(-1.00,1.42)); d+=.060*exp(-e.x*e.x*120.-e.y*e.y*3.5); e=rot(.20)*(p.xy-vec2(-.88,1.36)); d+=.030*exp(-e.x*e.x*200.-e.y*e.y*5.);}
 r=U(r,vec2(max(d,-p.y)*.9,1.)); return r;}
vec3 lie(vec3 p){vec2 b=mix(vec2(.93,-.30),vec2(.25,-1.),smoothstep(1.25,.7,p.y)); return vec3(normalize(b),0.);}
float bristle(vec3 p,float s){return mix(hair(p,vec2(.952,-.307),s),hair(p+2.,vec2(.2425,-.970),s),smoothstep(1.25,.7,p.y));}
// dark patches with ragged edges: rump, back, shoulder, belly, round the eye
float patches(vec3 p,vec3 h){float w=.20*(vnoise(p*2.7)-.5)+.10*(bristle(p,20.)-.5)+.08*(bristle(p,50.)-.5); vec2 q=p.xy; float a=length((q-vec2(.98,2.00))*vec2(.95,1.))-.42,b=length((q-vec2(-.22,2.24))*vec2(.85,1.2))-.27,c=length((q-vec2(-.60,1.02))*vec2(1.3,1.))-.19,e=length((q-vec2(.36,1.02))*vec2(.9,1.2))-.14,g=length(h-vec3(.34,.26,.25))-.24; if(h.z<0.||h.x<0.)g=9.; return smoothstep(.04,-.04,min(min(min(a,b),min(c,e)),g)+w);}
float bump(vec3 p,float id){if(id>2.5&&id<3.5)return 0.; if(p.y<.12)return .002*vnoise(p*30.); vec3 h=toHead(p); float wr=h.x>.62&&h.x<1.08&&p.x<-1.5&&h.y>-.1?.010*sin(h.x*46.+2.*sin(h.z*6.)):0.; return HR*(.006*bristle(p,48./HR)+.004*bristle(p,90./HR))+.014*vnoise(p*6.)+.006*vnoise(p*17.)+wr;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 h=toHead(p); float t=vnoise(p*2.1),s=bristle(p,55./HR),s2=bristle(p+3.,22./HR);
 if(id>2.5&&id<3.5){set(u,0x0a0605,0x22140e,0x4a3020,0x7c5a40,0xfff6ea,0x8a6048); float e=length(h.xy-vec2(.50,.160)); u.lift=-.20*smoothstep(.02,.0,e)+.16*smoothstep(.030,.045,e);u.gloss=2.2;u.gpow=45.;u.len=.1;u.fine=1.;return;}
 set(u,0x74392f,0xae6b5b,0xdda593,0xf6d2c2,0xfff5ee,0xe2a28a); u.mid=mix(u.mid,rgb(0xd49a84),t*.8);u.light=mix(u.light,rgb(0xf2c9b2),t*.7);
 float red=smoothstep(.85,1.08,h.x)*step(p.x,-1.5); u.mid=mix(u.mid,rgb(0xd68a7c),red*.8);u.light=mix(u.light,rgb(0xf0b2a2),red*.7);
 u.lift=.05+(s-.5)*.22+(s2-.5)*.08; u.gloss=.32;u.gpow=8.;u.contrast=1.28;u.detail=1.15;u.reflA=.6;u.len=.34;u.fine=.5;u.top=.92;u.dir=lie(p);
 if(p.x<-1.3){vec3 d=normalize(cross(n,HX)+.001); u.dir=mix(u.dir,d,smoothstep(.45,.75,h.x));}
 if(id<2.5){float k=patches(p,h); blend(u,0x120c0a,0x2b1f1b,0x4c3b35,0x84705f,0xe4d2c4,k*.94);}
 if(id>1.5&&id<2.5)u.lift-=.16;
 if(id>3.5&&id<5.5){float sd=id<4.5?1.:-1.; vec3 q=toEar(h,sd); float t1=sat(q.x/EL),w=earW(t1); vec3 ex=HX*EX.x+HY*EX.y+HZ*EX.z*sd,ez=HX*EZ.x+HY*EZ.y+HZ*EZ.z*sd; float in1=step(0.,dot(n,ez)); u.len=.3;u.dir=ex+cross(ez,ex)*q.y*1.5; blend(u,0x6a2f28,0xa35c50,0xcd8a7c,0xe9b6a6,0xfff0e8,in1*smoothstep(1.,.7,abs(q.y)/w)*.8); u.lift-=in1*.26*smoothstep(.8,.0,t1)*smoothstep(.9,.1,abs(q.y)/w); if(id>4.5)u.lift-=.06;return;}
 if(id>5.5){u.len=.14;u.dir=cross(n,vec3(0.,.3,1.));return;}
 if(p.y<.125+.012*sin(p.x*20.)){float fx=abs(p.z)-.35; set(u,0x3a2620,0x6e5144,0xa58774,0xd6bda6,0xfbeee0,0xc09880);u.lift=-.5*smoothstep(.018,.005,abs(fx));u.gloss=.4;u.gpow=18.;u.dir=vec3(.2,1.,0.);u.len=.14;}
 if(p.x<-1.3){ // nostrils, mouth, wrinkles on the snout, lids
  vec3 q=vec3(0.,h.y+.028,abs(h.z)-.072); float no=h.x>1.06?smoothstep(.056,.036,length(q.yz*vec2(.74,1.2))):0.; u.lift-=.85*no;
  float my=-.185+.06*(h.x-.9)+1.1*pow(max(.72-h.x,0.),2.); float mo=smoothstep(.020,.006,abs(h.y-my))*smoothstep(.58,.66,h.x)*smoothstep(1.08,1.02,h.x); u.lift-=.85*mo;
  float wr=sin(h.x*46.+2.*sin(h.z*6.)); u.lift+=.07*wr*smoothstep(.62,.72,h.x)*smoothstep(1.05,1.0,h.x)*smoothstep(-.12,.0,h.y); u.lift-=.16*smoothstep(.030,.008,abs(h.x-1.05));
  float ey=length((h.xy-vec2(.50,.160))*vec2(.85,1.2)); u.lift-=.40*smoothstep(.090,.058,ey); u.lift+=.10*smoothstep(.03,.0,abs(ey-.11));}
}`
}
const pencils = ['#fff6ee', '#fde4d6', '#f8cfbc', '#f0b8a2', '#e5a08a', '#d68a76', '#c27462', '#a85c4c', '#8a463a', '#6c322a', '#4c211b', '#2e1411', '#e8d2c0', '#c0a694', '#967e70', '#74605a', '#584844', '#423430', '#2e2320', '#1c1412', '#f6dcb8', '#d8b48c']
const line = { color: ['#8a4a3c', '#6c362c', '#a25c4c'], w: 1.9, search: 0.45, press: 0.68 }
const edges = { 1: line, 2: { ...line, search: 0.2 }, 3: { color: ['#1c1412'], w: 1.6, search: 0 }, 4: { ...line, w: 1.7, search: 0.2 }, 5: { ...line, w: 1.7, search: 0.2 }, 6: { ...line, w: 1.6, search: 0 } }
export default {
  aspect: 0.76, seed: 6, step: 0.85,
  camera: { eye: [-0.2, 4.9, 17], at: [-0.14, 1.13, 0], fov: 16.0 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.2, 1, -0.06],
  shapes: build({ head: 1, leg: 1, hair: 1 }), pencils, edges,
  voice: { amount: 0.75, hide: 0.42 },
  ground: { cast: 1.0, reach: 0.55, tint: ['#c8806a', '#a8804c', '#d89a80'], tintShare: 0.22 },
}
// for buttons: the same pig with a bigger head, sturdier legs, a thicker tail and fewer hairs, almost no shadow
export const small = {
  aspect: 1, seed: 6, step: 0.85,
  camera: { eye: [-0.2, 4.9, 17], at: [-0.20, 1.22, 0], fov: 15.3 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.06],
  shapes: build({ head: 1.16, leg: 1.12, hair: 1.7 }), pencils, edges, voice: { amount: 0.5, hide: 0.4 },
  ground: { cast: 0.05, amount: 0.4, reach: 0.5, tint: ['#c8806a'] },
}
