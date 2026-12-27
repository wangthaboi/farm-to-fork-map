// TEA of the Darjeeling hills: "two leaves and a bud" on a fresh sprig, with older leaves below.
import { cross, f, norm, v3 } from '../engine/light.mjs'
const Y0 = 12 // high above the ground: the sprig floats, without a shadow
const sx = (y) => 0.1 * Math.sin(1.25 * y + 0.6) - 0.07 * y, sz = (y) => 0.05 * Math.cos(1.7 * y)
// each leaf: height on the stem, way it leaves the stem, way its upper face looks, length, half width,
// bend (minus = arches back), cup (how far the sides rise), fold at the midrib, twist, age (0 young .. 1 old)
const mat = (dir, up) => { const x = norm(dir), z = norm(cross(x, up)), y = cross(z, x); return `mat3(${v3(x)},${v3(y)},${v3(z)})` }
const leaves = (list) => list.map((l, i) => `${i ? 'else ' : ''}if(i==${i}){o.c=${v3([sx(l.y), l.y + Y0, sz(l.y)])};o.m=${mat(l.dir, l.up)};o.L=${f(l.L)};o.W=${f(l.W)};o.k=${f(l.k)};o.cup=${f(l.cup)};o.fold=${f(l.fold)};o.tw=${f(l.tw)};o.age=${f(l.age)};o.ph=${f(i * 3.7 + 1.3)};}`).join('\n ')
const shapes = ({ list, low, bold = 0 }) => /* glsl */ `
#define NL ${list.length}
struct Leaf{vec3 c;mat3 m;float L,W,k,cup,fold,tw,age,ph;};
Leaf leaf(int i){Leaf o;
 ${leaves(list)}
 return o;}
const float Y0=${f(Y0)};
vec2 stemAt(float y){return vec2(.1*sin(1.25*y+.6)-.07*y,.05*cos(1.7*y));}
// outline of the blade: wedge at the foot, widest in the middle, drawn-out tip, small teeth pointing forward
float wid(float s,float W){s=sat((s-.055)/.945);float a=sin(PI*pow(s,.88));return W*pow(max(a,0.),mix(1.02,1.55,smoothstep(.55,1.,s)))*1.03+.008*smoothstep(0.,.1,s);}
float teeth(float s,float L,float ph){float t=s*L*9.6+ph+.6*sin(s*9.+ph);float r=fract(t);return .014*pow(r,1.6)*smoothstep(.12,.28,s)*smoothstep(.95,.8,s)*(.6+.8*h11(floor(t)+ph));}
// the bent leaf laid flat: x along it, y height over the sheet, z across; a = angle turned by the bend
vec3 flatten(vec3 p,Leaf o,out float a){
 vec3 q=(p-o.c)*o.m; q.yz=rot(o.tw*q.x)*q.yz;
 float g=sign(o.k),r=1./abs(o.k); a=atan(q.x,r-g*q.y); float s=a*r,h=g*(r-length(vec2(q.x,r-g*q.y))); a*=g;
 float x=s/o.L,z=q.z,w=wid(x,o.W)+.05,u=min(abs(z)/w,1.3),sd=z>0.?1.:0.;
 float e=o.cup*o.W*u*u*smoothstep(-.05,.35,x) + o.fold*(sqrt(z*z+.0012)-.034);
 e+=o.W*.13*u*u*sin(x*(11.+2.*sd)+o.ph+sd*2.3)*smoothstep(.05,.3,x)*smoothstep(1.05,.75,x);
 e+=-.10*o.L*max(x-.55,0.)*max(x-.55,0.)*3.*(1.+.5*sin(o.ph*2.)) ;
 return vec3(s,h-e,z);}
float blade(vec3 p,Leaf o){float a;vec3 q=flatten(p,o,a);float x=q.x/o.L;
 float w=wid(x,o.W)+teeth(x,o.L,o.ph);float side=max(abs(q.z)-w,max(-q.x-.02,q.x-o.L))*.8;
 float rib=.034*(1.15-x)*exp(-q.z*q.z*900.);float th=.011+(q.y<0.?rib:rib*.12);float sl=abs(q.y)-th;
 float d=length(max(vec2(side,sl),0.))+min(max(side,sl),0.);
 float pt=length(vec2(q.y+.012,q.z))-mix(.042,.022,smoothstep(-.05,.3,x));pt=max(pt,max(-q.x-.05,q.x-.3*o.L));
 return smin(d,pt,.03)*.82;}
vec3 budAxis(float t){return vec3(-.10*sin(t*3.)+.30*t*t,t,.05*t);}
float budD(vec3 p,out float t){vec2 b=stemAt(.62);vec3 q=p-vec3(b.x-.005,.55+Y0,b.y);t=q.y/1.9;float tt=sat(t);vec3 c=budAxis(tt);
 vec2 e=q.xz-c.xz;float a=atan(e.y,e.x);
 float r=.150*pow(max(sin(PI*pow(tt,.62)),0.),.72)*(1.-.32*tt)+.028*smoothstep(.25,0.,tt)+.004;
 float seam=a-2.2*tt-1.05;seam=atan(sin(seam),cos(seam)); r*=1.+.10*smoothstep(.9,.0,abs(seam))*step(0.,seam)-.07*smoothstep(-.5,0.,seam)*step(seam,0.); r*=1.+.05*cos(a*2.+tt*2.);
 float d=(length(e)-r)*.75;return max(d,max(q.y-1.9,-q.y-.05)*.8);}
float stemD(vec3 p){float y=p.y-Y0;vec2 c=stemAt(y);vec2 e=p.xz-c;float k=smoothstep(.7,${f(low)},y);float a=atan(e.y,e.x);
 float r=mix(.042,.070,k)+.004*sin(a*5.+y*2.);
 for(int i=O;i<NL;i++){Leaf o=leaf(i);float d=(p.y-o.c.y+.03);r+=.017*exp(-d*d*160.);}
 float d=(length(e)-r)*.9;for(int i=O+2;i<NL;i++){Leaf o=leaf(i);vec3 q=p-o.c,g=normalize(vec3(o.m[0].x*.55,.9,.25));d=smin(d,sdCone(q,g*.05,g*.27,.045,.006),.03);}return smax(d,max(y-.68,dot(vec3(e.x,y-(${f(low)}),e.y),normalize(vec3(-.35,-1.,-.55)))),.008);}
vec2 map(vec3 p){
 vec2 r=vec2(1e3,0.);
 vec3 m=p-vec3(0.,Y0+${f((low + 2.5) / 2)},0.);float far=length(m)-4.2;if(far>.5)return vec2(far,0.);
 for(int i=O;i<NL;i++){Leaf o=leaf(i);vec3 mid=o.c+o.m*vec3(o.L*.48,o.k*o.L*o.L*.10,0.);float b=length(p-mid)-o.L*.60;if(b>.25){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(blade(p,o),1.+float(i)));}
 float t;vec2 bd=vec2(length(p-vec3(.08,Y0+1.5,0.))-1.15,0.);if(bd.x<.2)bd=vec2(budD(p,t),20.);r=U(r,bd);
 vec2 st=vec2(stemD(p),22.);if(dot(p-vec3(stemAt(${f(low)}).x,Y0+(${f(low)}),stemAt(${f(low)}).y),normalize(vec3(-.35,-1.,-.55)))>-.012)st.y=23.;
 r=U(r,st);return r;}
// side veins: leave the midrib at an angle, run forward and loop near the edge into the next one
const float NV=8.5;
float vein(float x,float z,Leaf o,out float u){float w=wid(x,o.W)+.02;u=abs(z)/w;float sd=z>0.?.47:0.;return (x-.15*u-.09*u*u*u-.16*pow(smoothstep(.62,1.02,u),2.))*NV+sd+.18*sin(x*7.+o.ph+sd*5.);}
float leafBump(vec3 p,Leaf o){float a,u;vec3 q=flatten(p,o,a);float x=q.x/o.L,ph=vein(x,q.z,o,u);
 float v=abs(fract(ph)-.5)*2.,sg=q.y>0.?1.:-.8; float in0=smoothstep(.0,.12,u)*smoothstep(1.02,.8,u)*smoothstep(0.,.08,x);
 float puff=.017*mix(.75,1.3,o.age)*(1.-pow(1.-v,2.2))*in0*o.W*2.;float groove=-.010*smoothstep(.2,.03,v)*smoothstep(.95,.7,u);
 float mid=-.016*smoothstep(.035,.004,abs(q.z));vec4 c=cell2(q.xz*17.+o.ph);float net=.0035*smoothstep(0.,.35,c.y-c.x);
 return sg*(puff+groove+mid)+net+.004*vnoise(vec3(q.x*9.,q.z*9.,o.ph));}
float bump(vec3 p,float id){
 if(id<19.)return leafBump(p,leaf(int(id-.5)));
 if(id<21.){float t;budD(p,t);vec2 b=stemAt(.62);float a=atan(p.z-b.y,p.x-b.x-budAxis(sat(t)).x);return .012*vnoise(vec3(p.y*9.,cos(a)*22.,sin(a)*22.))+.007*vnoise(vec3(p.y*22.,cos(a)*50.,sin(a)*50.));}
 return .008*vnoise(vec3(p.x*40.,p.y*6.,p.z*40.))+.003*vnoise(p*60.);}
void leafSkin(vec3 p,vec3 n,float id,inout Surf u){
 Leaf o=leaf(int(id-.5));float a,w;vec3 q=flatten(p,o,a);float x=q.x/o.L,ph=vein(x,q.z,o,w),v=abs(fract(ph)-.5)*2.;bool back=q.y<0.;float g=o.age;
 float n1=vnoise(vec3(q.x*2.4,q.z*2.4,o.ph)),n2=vnoise(vec3(q.x*7.,q.z*9.,o.ph+4.)),n3=vnoise(vec3(q.x*26.,q.z*26.,o.ph));
 // upper face: young = yellow-green, old = deep green
 u.deep=mix(rgb(0x37510f),rgb(0x0d2a1a),g);u.dark=mix(rgb(0x64881a),rgb(0x1d4d2a),g);u.mid=mix(rgb(0x97b829),rgb(0x37783a),g);u.light=mix(rgb(0xc4d850),rgb(0x72ab52),g);u.hi=mix(rgb(0xfafbd8),rgb(0xf0f8e6),g);u.refl=mix(rgb(0xa9c238),rgb(0x4f8f52),g);
 u.mid=mix(u.mid,mix(rgb(0xb4c632),rgb(0x4f8a34),g),smoothstep(.35,.75,n1));u.light=mix(u.light,mix(rgb(0xdce26a),rgb(0x93bd58),g),smoothstep(.4,.8,n2)*.7);u.dark=mix(u.dark,mix(rgb(0x4f7a22),rgb(0x1a4636),g),smoothstep(.5,.8,n2));
 u.gloss=mix(1.15,1.25,g);u.gpow=mix(15.,20.,g);u.contrast=1.12;u.detail=1.2;u.reflA=.45;u.lift=mix(.0,-.04,g)+(n2-.5)*.16+(n3-.5)*.10;u.top=.80;
 if(back){u.deep=mix(rgb(0x4d6a22),rgb(0x2f5a34),g);u.dark=mix(rgb(0x7d9b3a),rgb(0x688f58),g);u.mid=mix(rgb(0xabc25a),rgb(0xa3be74),g);u.light=mix(rgb(0xd2de90),rgb(0xd0dfa2),g);u.hi=rgb(0xf6f9e0);u.refl=u.mid;u.gloss=.18;u.lift=.02+(n2-.5)*.14;u.contrast=.95;}
 // light coming through from the other side
 float th=sat(-dot(n,uL));u.lift+=.16*th*(1.-.5*g);u.mid=mix(u.mid,mix(rgb(0xb9cf2c),rgb(0x6fa336),g),th*.7);u.dark=mix(u.dark,mix(rgb(0x93b01e),rgb(0x47832c),g),th*.7);
 // veins
 float mr=smoothstep(.030*(1.2-x)+.006,.010*(1.2-x)+.001,abs(q.z)),sv=smoothstep(.20,.05,v)*smoothstep(1.,.72,w)*smoothstep(0.,.08,x)*(1.-.35*x);
 vec4 c=cell2(q.xz*17.+o.ph);float net=smoothstep(.13,.02,c.y-c.x);
 vec3 vc=mix(rgb(0xdfe690),rgb(0xb7d18a),g);float vk=max(mr,sv*.62+net*.12);
 u.mid=mix(u.mid,vc,vk*.85);u.dark=mix(u.dark,mix(vc,u.dark,.45),vk*.8);u.light=mix(u.light,mix(vc,vec3(1),.25),vk*.8);u.lift+=.12*vk;
 float sh=smoothstep(.5,.2,abs(v-.34))*0.;u.lift-=.10*smoothstep(.05,.02,abs(abs(q.z)-.045*(1.2-x)-.01))*(back?.3:1.)+sh;
 u.lift-=.09*smoothstep(.17,.0,abs(v-.30))*smoothstep(.95,.7,w)*(back?.4:1.);
 // edge: a thin warm rim with brown tooth tips, a warmer tip
 float ed=smoothstep(.93,1.0,abs(q.z)/(wid(x,o.W)+.004));u.mid=mix(u.mid,mix(rgb(0xd3d66a),rgb(0x9ab04e),g),ed*.5);u.lift+=.05*ed;
 float tipk=smoothstep(.86,1.,x);u.mid=mix(u.mid,mix(rgb(0xc2a63a),rgb(0x6d7a34),g),tipk*.6);u.dark=mix(u.dark,mix(rgb(0x8a6a22),rgb(0x4c4f22),g),tipk*.6);
 if(x<.1)u.mid=mix(u.mid,rgb(0xb8c860),smoothstep(.1,.0,x)*.6);
 // strokes run along the side veins
 vec3 ex=o.m*vec3(cos(a),sin(a),0.),ez=o.m[2];float sg=q.z>0.?1.:-1.;float al=.62+.5*w+(n1-.5)*.4;
 u.dir=normalize(ex*al+ez*sg*.8);if(mr>.4)u.dir=ex;u.len=.34;u.fine=.85;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<19.){leafSkin(p,n,id,u);return;}
 if(id<21.){float t;budD(p,t);vec2 b=stemAt(.62);float a=atan(p.z-b.y,p.x-b.x-budAxis(sat(t)).x);float s=vnoise(vec3(p.y*6.,cos(a)*26.,sin(a)*26.)),s2=vnoise(vec3(p.y*16.,cos(a)*60.,sin(a)*60.));
  u.deep=rgb(0x6c8534);u.dark=rgb(0xa3b860);u.mid=rgb(0xd0db98);u.light=rgb(0xedf1cc);u.hi=rgb(0xfffff2);u.refl=rgb(0xc9d67e);
  u.mid=mix(u.mid,rgb(0xaec45a),smoothstep(.35,.05,t)*.8);u.dark=mix(u.dark,rgb(0x7f9e34),smoothstep(.35,.05,t)*.8);
  float sm=a-2.2*t-1.05;sm=atan(sin(sm),cos(sm));u.gloss=.55;u.gpow=8.;u.contrast=1.2;u.lift=.05+(s-.5)*.34+(s2-.5)*.26-.30*smoothstep(.22,.0,abs(sm+.10));u.dir=vec3(.12,1.,0.)+.25*(s-.5)*vec3(1,0,0);u.len=.3;u.fine=.4;return;}
 float s=vnoise(vec3(p.x*46.,p.y*5.,p.z*46.));
 if(id>22.5){u.deep=rgb(0x7d8a3c);u.dark=rgb(0xa9b25a);u.mid=rgb(0xd0d48a);u.light=rgb(0xeceab8);u.hi=rgb(0xfffdf0);u.lift=.1;u.gloss=.2;u.len=.1;return;}
 float k=smoothstep(.6,${f(low)},p.y-Y0);u.deep=rgb(0x3a5418);u.dark=mix(rgb(0x6d8f2a),rgb(0x5a7a2c),k);u.mid=mix(rgb(0xa3bd4a),rgb(0x86a044),k);u.light=mix(rgb(0xcfdc80),rgb(0xb8c878),k);u.hi=rgb(0xf9fbe0);u.refl=rgb(0xa8bc4c);
 u.mid=mix(u.mid,rgb(0x9a7a44),k*.35*smoothstep(.4,.7,s));u.gloss=.8;u.gpow=12.;u.lift=(s-.5)*.36+.02;u.contrast=1.55;u.dir=vec3(0,1,0);u.len=.4;
}`
const pencils = ['#fffff0', '#f6f8d4', '#e8ecb0', '#d8e07c', '#c6d650', '#b0c634', '#96b428', '#7da022', '#64881e', '#4c7220', '#3a6428', '#2a5630', '#1f4a2c', '#163a24', '#0f2c1c', '#6fa04c', '#92ba62', '#b6d08c', '#4f8a40', '#cdbb58', '#a08a3c', '#6d5a28', '#35501a']
const green = { color: ['#3f6420', '#527a24', '#2f5220'], w: 1.8, search: 0.35, press: 0.7 }, dark = { color: ['#173c22', '#24502a', '#123020'], w: 1.9, search: 0.35, press: 0.75 }
export default {
  aspect: 1.38, seed: 5,
  camera: { eye: [0.3, Y0 + 2.6, 15], at: [-0.02, Y0 - 0.2, 0], fov: 17.6 },
  light: [-0.55, 0.8, 0.62], step: 0.62,
  shapes: shapes({ low: -2.95, list: [
    { y: 0.52, dir: [0.34, 0.92, 0.3], up: [-0.7, 0.3, 0.62], L: 2.1, W: 0.37, k: -0.25, cup: 0.5, fold: 0.5, tw: 0.16, age: 0.0 },
    { y: 0.0, dir: [-0.42, 0.89, 0.2], up: [0.6, 0.22, 0.76], L: 2.55, W: 0.5, k: -0.3, cup: 0.32, fold: 0.26, tw: -0.16, age: 0.2 },
    { y: -0.95, dir: [0.62, 0.74, 0.35], up: [-0.42, 0.55, 0.7], L: 2.35, W: 0.56, k: -0.5, cup: 0.25, fold: 0.2, tw: 0.22, age: 0.72 },
    { y: -1.66, dir: [-0.6, 0.72, 0.5], up: [0.6, 0.74, -0.22], L: 2.4, W: 0.66, k: -0.5, cup: 0.2, fold: 0.16, tw: -0.12, age: 0.95 },
  ] }),
  pencils,
  edges: { 1: green, 2: green, 3: dark, 4: dark, 20: { color: ['#7f9a3c', '#9ab050', '#6a8630'], w: 1.4, search: 0.9, press: 0.5 }, 22: { with: [23], color: ['#4c6a20', '#5f7a2c'], w: 1.6, search: 0.2 } },
  ground: { amount: 0 },
}

const vivid = { color: ['#4a7420', '#5f8a28', '#38601f'], w: 2.6, search: 0.1, press: 0.8 }
export const small = {
  aspect: 1, seed: 5,
  camera: { eye: [0.3, Y0 + 2.6, 15], at: [-0.03, Y0 + 0.88, 0], fov: 12.7 },
  light: [-0.55, 0.8, 0.62], step: 0.62,
  shapes: shapes({ low: -0.62, list: [
    { y: 0.52, dir: [0.42, 0.9, 0.3], up: [-0.7, 0.36, 0.7], L: 2.0, W: 0.46, k: -0.28, cup: 0.42, fold: 0.4, tw: 0.12, age: 0.05 },
    { y: 0.1, dir: [-0.5, 0.86, 0.2], up: [0.5, 0.26, 0.82], L: 2.25, W: 0.56, k: -0.3, cup: 0.3, fold: 0.26, tw: -0.14, age: 0.35 },
  ] }).replace('const float NV=8.5', 'const float NV=6.5').replace('u.contrast=1.12', 'u.contrast=1.3'),
  pencils,
  edges: { 1: vivid, 2: vivid, 20: { color: ['#6f8c34', '#86a044'], w: 2, search: 0.2, press: 0.7 }, 22: { with: [23], color: ['#4c6a20'], w: 2, search: 0 } },
  ground: { amount: 0 },
}
