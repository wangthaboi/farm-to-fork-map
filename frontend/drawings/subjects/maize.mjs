// MAIZE: a ripe ear with its green husk peeled back and silk at the tip, and a broken piece that shows the cob.
import { D, add, bez, cross, f, m3, norm, r2, rnd, v3 } from '../engine/light.mjs'
// x along the ear toward its tip, y up, z toward the viewer
const lay = (axis) => { const x = norm(axis), y = norm(add([0, 1, 0], x, -x[1])); return [x, y, cross(x, y)] }
// husks: turn around the ear (0 up, 90 viewer), how far it stands off, bend (minus = peeled back), length, half width
const husksOf = (list, at, m, foot) => list.map((l, i) => { const rad = add(m[1].map((v) => v * Math.cos(l.turn * D)), m[2], Math.sin(l.turn * D)), c = Math.cos(l.open * D), s = Math.sin(l.open * D), x = add(m[0].map((v) => v * c), rad, s), y = add(rad.map((v) => -v * c), m[0], s), z = cross(x, y), p = add(add(at, m[0], foot), rad, l.off ?? 0.24)
  return `${i ? 'else ' : ''}if(i==${i}){o.c=${v3(p)};o.m=${m3(x, y, z)};o.L=${f(l.L)};o.W=${f(l.W)};o.k=${f(l.k)};o.cup=${f(l.cup)};o.tw=${f(l.tw ?? 0)};o.age=${f(l.age ?? 0.5)};o.ph=${f(i * 2.7 + 1.2)};}` }).join('\n ')
const shapes = ({ at, m, len, R, rows, pitch, husks, foot, silk = [], piece }) => { const SEG = 9, sp = silk.flatMap((c) => Array.from({ length: SEG + 1 }, (_, i) => bez(c, i / SEG))), mid = sp.length ? sp.reduce((a, p) => add(a, p, 1 / sp.length), [0, 0, 0]) : [0, 0, 0], far = sp.length ? Math.max(...sp.map((p) => Math.hypot(...add(p, mid, -1)))) + 0.03 : 0; return /* glsl */ `
#define NL ${husks.length}
const vec3 cE=${v3(at)};const mat3 mE=${m3(...m)};const float LE=${f(len)},RE=${f(R)},NR=${f(rows)},PT=${f(pitch)};
${piece ? `const vec3 cP=${v3(piece.at)};const mat3 mP=${m3(...piece.m)};const float LP=${f(piece.len)};` : 'const mat3 mP=mat3(1.);'}
struct Husk{vec3 c;mat3 m;float L,W,k,cup,tw,age,ph;};
Husk husk(int i){Husk o;
 ${husksOf(husks, at, m, foot)}
 return o;}
// thickness of the ear along its length; t from 0 (foot) to 1 (tip)
float fatE(float t){t=sat(t);return RE*(.66+.34*sqrt(smoothstep(-.02,.17,t)))*(1.-.30*smoothstep(.35,1.,t))*sqrt(max(1.-pow(t,16.),.0));}
struct Kern{vec3 u;vec3 h;float row,no,r;};
// the kernel nearest to q: place inside it (u), its half size (h), row and number
Kern kernAt(vec3 q,float k,float r){Kern c;float a=atan(q.z,q.y)/(2.*PI)*NR+.10*q.x+.13*sin(q.x*2.3+k)+k;float i=floor(a);c.row=mod(i,NR);c.r=r;
 float x=q.x/PT+.5*mod(c.row,2.)+.38*h11(c.row*3.7+k)+.22*sin(q.x*1.9+c.row*1.3);float j=floor(x);c.no=j;float hh=h11(c.row*17.3+j*3.1+k),h2=h11(c.row*7.7+j*5.3+k*2.);
 float wu=PI*r/NR;c.u=vec3((a-i-.5)*2.*wu+.012*(h2-.5)*smoothstep(.1,.3,r),(x-j-.5)*PT+.012*(hh-.5),length(q.yz)-r-.022*(hh-.5)+.03);c.h=vec3(wu*(.95+.05*h2),PT*(.475+.03*hh),.075);return c;}
float kernD(Kern c){float e=min(c.h.x,c.h.y)*.62;float d=sdBox(c.u,c.h,e);d+=.5*(c.u.x*c.u.x/(c.h.x*c.h.x)*.020+c.u.y*c.u.y/(c.h.y*c.h.y)*.008);return d*.72;}
vec2 earD(vec3 q,float k,float x0,float x1){float t=(q.x+LE*.5)/LE,r=fatE(t);float l=length(q.yz);
 if(l-r>.16)return vec2(l-r-.06,0.);float cob=smax((l-max(r-.075,0.))*.8,max(q.x-x1,x0-q.x),.03);Kern c=kernAt(q,k,r);float d=max(kernD(c),max(q.x-x1,x0-q.x)-.01);
 return d<cob?vec2(d,1.+mod(c.row+2.*mod(c.no,2.),4.)):vec2(cob,5.);}
vec3 flatten(vec3 p,Husk o,out float ta){vec3 q=(p-o.c)*o.m;q.yz=rot(o.tw*q.x)*q.yz;float g=sign(o.k),r=1./abs(o.k),a=atan(q.x,r-g*q.y);float s=a*r,h=g*(r-length(vec2(q.x,r-g*q.y)));ta=a*g;
 float x=s/o.L,u=q.z/o.W,e=o.cup*q.z*q.z/o.W*(1.-.5*smoothstep(.5,1.,x))+.035*sin(s*4.2+o.ph+(q.z>0.?1.7:0.))*u*u+.05*(vnoise2(vec2(s*1.3,q.z*2.)+o.ph)-.5)+.012*sin(u*7.+o.ph)*smoothstep(1.,.3,x);return vec3(s,h-e,q.z);}
float huskW(float x,float W){x=sat(x);return W*(.62+.38*smoothstep(0.,.3,x))*pow(max(1.-pow(x,2.4),0.),.95)+.004;}
float huskD(vec3 p,Husk o){float ta;vec3 q=flatten(p,o,ta);float x=q.x/o.L;float side=max((abs(q.z)-huskW(x,o.W)-.02*sin(x*17.+o.ph))*.85,max(-q.x-.05,q.x-o.L)),sl=abs(q.y)-.011-.012*(1.-x);return (length(max(vec2(side,sl),0.))+min(max(side,sl),0.))*.6;}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
 vec3 q=(p-cE)*mE;float b=length(vec3(max(abs(q.x)-LE*.5,0.),q.yz))-RE-.06;if(b>.7)r=vec2(b,0.);else r=earD(q,0.,-LE*.5,LE*.5);
 {float st=sdCone(q,vec3(-LE*.5-.42,-.03,.02),vec3(-LE*.5+.1,0,0),RE*.36,RE*.62);float cut=-(q.x+LE*.5+.40+.12*q.z);r=U(r,vec2(smax(st*.9,cut,.012),cut>st-.005?7.:6.));}
 for(int i=O;i<NL;i++){Husk o=husk(i);vec3 md=o.c+o.m*vec3(o.L*.47,o.L*o.L*.12*o.k,0.);b=length(p-md)-o.L*.60;if(b>.7){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(huskD(p,o),10.+float(i)));}
 ${sp.length ? `b=length(p-${v3(mid)})-${f(far)};if(b>.7)r=U(r,vec2(b,0.));else for(int i=O;i<${silk.length};i++)for(int j=O;j<${SEG};j++){float d=sdCaps(p,SK[i*${SEG + 1}+j],SK[i*${SEG + 1}+j+1],.0056);if(d<r.x)r=vec2(d,20.+mod(float(i),3.));}` : ''}
 ${piece ? `q=(p-cP)*mP;b=length(vec3(max(abs(q.x)-LP*.5,0.),q.yz))-RE-.06;if(b>.7)r=U(r,vec2(b,0.));else{vec3 e=q;e.x-=.0;float l=length(q.yz),a=atan(q.z,q.y);float jag=.035*sin(floor(a/(2.*PI)*NR+3.)*2.1);
  vec2 w=earD(e,3.,-LP*.5-.03+jag,LP*.5);float fc=-(q.x+LP*.5);if(w.y>.5&&fc>-.045+.03*0.-jag*step(RE*.62,l)&&l<RE*1.1)w.y=8.;w.x=smax(w.x,-(q.x+LP*.5+.05*smoothstep(RE*.66,RE*.55,l)+(-jag+.03)*step(RE*.62,l)),.008);r=U(r,w);}` : ''}
 return r;}
float bump(vec3 p,float id){
 if(id<4.5){vec3 q=(p-cE)*mE;float k=0.;${piece ? 'if(abs(q.x)>LE*.5+.05||length(q.yz)>RE+.08){q=(p-cP)*mP;k=3.;}' : ''}float t=(q.x+LE*.5)/LE;Kern c=kernAt(q,k,fatE(t));vec2 u=c.u.xy/c.h.xy;float h=h11(c.row*11.+c.no*2.3+k);
  return -.012*h*exp(-dot(u*vec2(1.5,2.2),u*vec2(1.5,2.2))*1.6)+.006*vnoise(vec3(u*2.2,c.row+c.no*7.))+.0025*vnoise(p*45.);}
 if(id<5.5)return .012*vnoise(p*40.);if(id<7.5)return .008*vnoise(p*vec3(26.));
 if(id<8.5)return .014*vnoise(p*30.)+.005*vnoise(p*70.);
 if(id>19.5)return 0.;
 Husk o=husk(int(id-9.5));float ta;vec3 q=flatten(p,o,ta);float x=q.x/o.L,w=q.z/huskW(x,o.W);float ln=abs(fract(w*8.+.15*sin(q.x*3.+o.ph))-.5)*2.;return (q.y>0.?-1.:1.)*.0065*smoothstep(.75,1.,ln)*smoothstep(.95,.86,abs(w))+.012*vnoise(vec3(q.x*2.6,w*9.,o.ph))+.004*vnoise(vec3(q.x*9.,w*34.,o.ph));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 q=(p-cE)*mE;float k=0.;vec3 ax=mE[0];
 ${piece ? 'if((abs(q.x)>LE*.5+.05||length(q.yz)>RE+.08)){q=(p-cP)*mP;k=3.;ax=mP[0];}' : ''}
 if(id<5.5){float t=(q.x+LE*.5)/LE,r=fatE(t);Kern c=kernAt(q,k,r);float h=h11(c.row*17.3+c.no*3.1+k+2.),h2=h11(c.row*5.9+c.no*8.3+k),n2=vnoise(p*17.),n3=vnoise(p*48.),tip=smoothstep(.80,1.,t);vec2 v=c.u.xy/c.h.xy;
  u.deep=rgb(0xa85a08);u.dark=rgb(0xe49c18);u.mid=rgb(0xf8c02c);u.light=rgb(0xfddf62);u.hi=rgb(0xfffcea);u.refl=rgb(0xf8b440);
  u.mid=mix(u.mid,rgb(0xf3a81e),h*.65);u.light=mix(u.light,rgb(0xfee680),h2*.8);if(h2>.86){u.mid=mix(u.mid,rgb(0xf8d067),.7);u.light=mix(u.light,rgb(0xfff0ae),.7);}if(h>.9)u.dark=rgb(0xd07c12);
  u.mid=mix(u.mid,rgb(0xf9cf5e),tip*.6);u.light=mix(u.light,rgb(0xfdeaa4),tip*.6);
  float edge=smoothstep(.55,1.02,max(abs(v.x),abs(v.y))),crown=exp(-dot(v*vec2(1.3,2.),v*vec2(1.3,2.)));
  u.gloss=1.5;u.gpow=24.;u.contrast=1.14;u.detail=1.2;u.reflA=.55;u.top=.84;u.lift=.10+(h-.5)*.13+(n2-.5)*.12+(n3-.5)*.10-.17*edge+.05*crown;
  if(id>4.5){u.deep=rgb(0x8c4a0c);u.dark=rgb(0xc47c1e);u.mid=rgb(0xe2a640);u.light=rgb(0xefc678);u.gloss=.1;u.lift=-.12+tip*.3;if(t>.9){u.dark=rgb(0xc99a50);u.mid=rgb(0xe9cc8c);u.light=rgb(0xf8e8c0);}}
  vec3 d0=normalize(cross(n,ax));u.dir=normalize(d0+ax*(.25*v.x+.3*(n2-.5)));u.len=.16;u.fine=.95;return;}
 if(id<7.5){float s=vnoise(vec3(q.x*6.,q.yz*30.));u.deep=rgb(0x4c6420);u.dark=rgb(0x86a044);u.mid=rgb(0xb8cb74);u.light=rgb(0xdde6aa);u.hi=rgb(0xfbfce6);u.refl=rgb(0xbccc78);u.lift=(s-.5)*.3;u.gloss=.3;u.dir=ax;u.len=.35;
  if(id>6.5){float l=length(q.yz);u.dark=rgb(0xb8a868);u.mid=rgb(0xe0d5a0);u.light=rgb(0xf4eecb);u.lift=(vnoise(p*40.)-.5)*.4-.15*smoothstep(RE*.26,RE*.34,l);u.len=.12;}return;}
 if(id<8.5){ // broken end: kernels cut across, chaff, woody ring, white pith
  float l=length(q.yz)/RE,a=atan(q.z,q.y),s=vnoise(p*26.),s2=vnoise(vec3(a*14.,l*7.,2.)),s3=vnoise(p*60.);float ka=a/(2.*PI)*NR+.10*q.x+.13*sin(q.x*2.3+3.)+3.,kf=abs(fract(ka)-.5)*2.,h=h11(floor(ka)*3.3);
  vec3 rad=normalize(mP[1]*q.y+mP[2]*q.z);u.dir=rad;u.len=.16;u.fine=1.;u.gloss=.15;u.contrast=.8;u.reflA=.15;
  if(l>.62){float in0=smoothstep(1.02,.66,l);u.deep=rgb(0x9a4c08);u.dark=rgb(0xdd9420);u.mid=mix(rgb(0xf8c038),rgb(0xfbe8b4),smoothstep(.25,.75,in0));u.light=mix(rgb(0xfdde6c),rgb(0xfff7de),smoothstep(.2,.7,in0));u.hi=rgb(0xfffdf0);u.refl=rgb(0xf8c860);
   u.lift=.08+(h-.5)*.14+(s-.5)*.25-.50*smoothstep(.76,.98,kf+.12*(s3-.5))-.3*smoothstep(.69,.63,l);}
  else{float ring=smoothstep(.30,.36,l)*smoothstep(.47,.42,l),pith=smoothstep(.36,.30,l);u.deep=rgb(0x8a5a30);u.dark=rgb(0xbf9058);u.mid=rgb(0xe3c594);u.light=rgb(0xf5e6c6);u.hi=rgb(0xfffaee);u.refl=rgb(0xe8cc9c);
   u.mid=mix(u.mid,rgb(0xd8a878),smoothstep(.5,.6,l)*.6);u.lift=.04+(s2-.5)*.55+(s3-.5)*.2-.24*ring;u.dark=mix(u.dark,rgb(0xd8cba8),pith);u.mid=mix(u.mid,rgb(0xf4ecd6),pith);u.light=mix(u.light,rgb(0xfffaf0),pith);if(pith>.5){u.lift=.10+(s3-.5)*.35;}}
  return;}
 if(id>19.5){float h=fract(id*.37);u.deep=rgb(0x7a4a18);u.dark=rgb(0xb07c34);u.mid=mix(rgb(0xd6ab58),rgb(0xc88a48),h);u.light=rgb(0xf0d694);u.hi=rgb(0xfff6d8);u.refl=rgb(0xdcb060);u.lift=.08;u.gloss=.5;u.dir=vec3(.5,-.4,.3);u.len=.4;return;}
 Husk o=husk(int(id-9.5));float ta;vec3 l=flatten(p,o,ta);float x=l.x/o.L,w=l.z/huskW(x,o.W);bool inner=l.y>0.;float s=vnoise(vec3(l.x*2.2,w*20.,o.ph)),s2=vnoise(vec3(l.x*7.,w*46.,o.ph+2.)),s3=vnoise(vec3(l.x*1.5,w*2.5,o.ph+5.));float ln=smoothstep(.70,.98,abs(fract(w*8.+.15*sin(l.x*3.+o.ph))-.5)*2.)*smoothstep(.95,.86,abs(w));
 u.deep=rgb(0x3a5a1a);u.dark=rgb(0x6c9030);u.mid=rgb(0xa0c04e);u.light=rgb(0xcfdf88);u.hi=rgb(0xfafce2);u.refl=rgb(0xb2ca60);u.mid=mix(u.mid,rgb(0xbccf62),smoothstep(.4,.7,s3));u.dark=mix(u.dark,rgb(0x4f7c34),smoothstep(.5,.8,s3));
 if(inner){u.deep=rgb(0x76823a);u.dark=rgb(0xafbb68);u.mid=rgb(0xdbe0a0);u.light=rgb(0xf2f1ca);u.hi=rgb(0xfffff0);u.refl=rgb(0xdcdf98);u.mid=mix(u.mid,rgb(0xc6d67c),smoothstep(.35,.7,s3)*.8);u.light=mix(u.light,rgb(0xe6edb0),smoothstep(.4,.7,s3)*.6);}
 float dry=smoothstep(.62,1.05,x+.3*(s-.5));u.mid=mix(u.mid,rgb(0xddc27c),dry*.8);u.dark=mix(u.dark,rgb(0xb08c48),dry*.8);u.light=mix(u.light,rgb(0xf2e3b4),dry*.8);u.deep=mix(u.deep,rgb(0x7a5a28),dry*.8);
 float ed=smoothstep(.90,1.,abs(w));u.lift=.02+(s-.5)*.34+(s2-.5)*.22+(inner?-.12:.12)*ln+.05*ed;u.gloss=.38;u.gpow=13.;u.contrast=1.15;u.reflA=.45;float th=sat(-dot(n,uL));u.lift+=.18*th;u.mid=mix(u.mid,rgb(0xc4d660),th*.4);
 u.detail=mix(1.1,.4,ed);u.dir=o.m*vec3(cos(ta),sin(ta),-.12*w);u.len=.6;u.fine=.5;
}`.replace('struct Husk{', `${sp.length ? `const vec3 SK[${sp.length}]=vec3[${sp.length}](${sp.map(v3).join(',')});` : ''}\nstruct Husk{`) }
const pencils = ['#fffef4', '#fff8d8', '#feeea6', '#fde272', '#fcd048', '#f9bc28', '#f3a418', '#e68c10', '#d2730c', '#b45a0a', '#8f420a', '#642c0a', '#f0dcae', '#d9b878', '#b48c50', '#eef2c4', '#d4e08e', '#b6cc62', '#96b444', '#769a36', '#567c2c', '#3c5c20', '#28421a', '#c8a45c']
const seed0 = { color: ['#b4600c', '#c9740f', '#97480a'], w: 1.5, search: 0.05, press: 0.55 }, leaf = { color: ['#55742a', '#6a8a34', '#42601f'], w: 1.8, search: 0.4, press: 0.65 }, silkE = { color: ['#8a5c24'], w: 1.1, search: 0, press: 0.3 }
const kernels = { 1: seed0, 2: seed0, 3: seed0, 4: seed0 }
const AX = lay([0.78, 0.42, -0.5]), AT = [0.3, 1.14, -0.35], LEN = 3.1, TIP = add(AT, AX[0], LEN / 2 - 0.08)
const threads = (n, at, m, reach) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + 0.5 * r2(i), s = [0, Math.cos(a), Math.sin(a)], out = add(add(m[0].map((v) => v * 0.0), m[1], s[1]), m[2], s[2]), p0 = add(at, out, 0.10), L = reach * (0.7 + 0.5 * rnd(i + 3)); const w = add(m[1].map((v) => v * r2(i + 21)), m[2], r2(i + 33)); return [p0, add(add(p0, m[0], L * 0.38), out, 0.03), add(add(add(p0, m[0], L * 0.75), out, L * 0.22), w, L * 0.16), add(add(add(p0, m[0], L * (0.95 + 0.25 * r2(i + 9))), out, L * (0.42 + 0.2 * r2(i + 5))), [0, -1, 0], L * (0.3 + 0.25 * rnd(i + 14)))] })
export default {
  aspect: 0.9, seed: 8,
  camera: { eye: [0, 7.0, 13.4], at: [0.02, 0.92, 0], fov: 19.3 },
  light: [-0.5, 1, 0.46], shadowLight: [-0.26, 1, -0.1], step: 0.75,
  shapes: shapes({ at: AT, m: AX, len: LEN, R: 0.44, rows: 14, pitch: 0.125, foot: -LEN / 2 - 0.1,
    husks: [
      { turn: 100, open: 52, k: 0.62, L: 1.75, W: 0.46, cup: 0.55, tw: 0.1 },
      { turn: 30, open: 74, k: -0.62, L: 2.1, W: 0.42, cup: 0.42, tw: 0.2 },
      { turn: -30, open: 54, k: -0.42, L: 2.3, W: 0.46, cup: 0.4, tw: -0.12 },
      { turn: 66, open: 116, k: -0.3, L: 1.6, W: 0.44, cup: 0.35, tw: 0.0 },
      { turn: 200, open: 50, k: 0.62, L: 1.9, W: 0.46, cup: 0.55 },
      { turn: -80, open: 48, k: 0.35, L: 2.0, W: 0.46, cup: 0.5, tw: 0.1 },
    ],
    silk: threads(42, TIP, AX, 0.85),
    piece: { at: [1.08, 0.46, 1.12], m: lay([0.5, 0.0, -0.86]), len: 1.15 } }),
  pencils,
  edges: { ...kernels, 5: { color: ['#a0601c'], w: 1.3, search: 0, press: 0.4 }, 6: { with: [7], color: ['#6a8a34'], w: 1.6, search: 0.1 }, 8: { color: ['#a0651c', '#b87a2c'], w: 1.6, search: 0.1, press: 0.6 }, 10: leaf, 11: leaf, 12: leaf, 13: leaf, 14: leaf, 15: leaf, 20: silkE, 21: silkE, 22: silkE },
  ground: { cast: 0.11, reach: 0.8, tint: ['#e0a030', '#9ab04c', '#c98424'], tintShare: 0.22 },
}

// one ear on a slant, large kernels
const A1 = lay([0.62, 0.86, -0.2]), P1 = [0.16, 5.3, 0], L1 = 2.5, T1 = add(P1, A1[0], L1 / 2 - 0.08)
const seedB = { color: ['#a5560a', '#b8660c'], w: 2.2, search: 0, press: 0.75 }, leafB = { color: ['#4c6c24', '#5f7f2e'], w: 2.6, search: 0, press: 0.8 }
export const small = {
  aspect: 1, seed: 8,
  camera: { eye: [-0.16, 6.6, 13.4], at: [-0.2, 5.16, 0], fov: 14.9 },
  light: [-0.5, 1, 0.6], step: 0.75,
  shapes: shapes({ at: P1, m: A1, len: L1, R: 0.62, rows: 11, pitch: 0.215, foot: -L1 / 2 - 0.12,
    husks: [
      { turn: 138, open: 54, k: 0.42, L: 2.0, W: 0.6, cup: 0.3, off: 0.38 },
      { turn: -8, open: 60, k: -0.42, L: 1.5, W: 0.5, cup: 0.4, tw: 0.1, off: 0.34 },
      { turn: 58, open: 56, k: 0.42, L: 1.6, W: 0.58, cup: 0.3, off: 0.38 },
    ],
    silk: threads(20, T1, A1, 0.5) }).replace(',.0056)', ',.013)').replace('u.contrast=1.14', 'u.contrast=1.25').replace('u.lift=.10+(h-.5)', 'u.lift=.15+(h-.5)').replace('w*8.+.15*sin(q.x', 'w*4.5+.15*sin(q.x').replace('w*8.+.15*sin(l.x', 'w*4.5+.15*sin(l.x'),
  pencils,
  edges: { 1: seedB, 2: seedB, 3: seedB, 4: seedB, 6: { with: [7], color: ['#5f7f2e'], w: 2, search: 0 }, 10: leafB, 11: leafB, 12: leafB, 13: leafB, 20: silkE, 21: silkE, 22: silkE },
  ground: { amount: 0 },
}
