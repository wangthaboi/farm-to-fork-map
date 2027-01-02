// BAMBOO: three cut culms of different heights, each with a slanted hollow end, and one thin side branch with narrow leaves.
import { bez, cross, f, m3, norm, v3 } from '../engine/light.mjs'
const v4 = (a) => `vec4(${a.map(f).join(',')})`, list = (t, name, l) => `const ${t} ${name}[${l.length}]=${t}[${l.length}](${l.join(',')});\n`
// culm: at = foot (x, z), lean per unit of height, r = radius, h = height of the cut, first node, gap between nodes, cut = way the cut face looks, hue (0 fresh green .. 1 yellow-green)
// leaf: c = foot, dir = way it grows, up = way its upper face looks, L = length, W = half width, k = bend (minus = hangs), tw = twist
const shapes = ({ culms, twigs, leaves, wall = 0.085 }) => {
  const SEG = 8, sp = twigs.flatMap((t) => Array.from({ length: SEG + 1 }, (_, i) => v4([...bez(t.path, i / SEG), t.r * (1 - 0.55 * (i / SEG))])))
  const frames = leaves.map((l) => { const x = norm(l.dir), z = norm(cross(x, l.up)); return m3(x, cross(z, x), z) })
  return `const int NC=${culms.length},NL=${leaves.length},NT=${twigs.length};const float WALL=${f(wall)};\n` +
    list('vec4', 'CA', culms.map((c) => v4([...c.at, ...c.lean]))) + list('vec4', 'CB', culms.map((c) => v4([c.r, c.h, c.first, c.gap]))) + list('vec4', 'CC', culms.map((c) => v4([...norm(c.cut), c.hue]))) +
    list('vec4', 'TW', sp) + list('mat3', 'LM', frames) + list('vec4', 'LA', leaves.map((l) => v4([...l.c, l.L]))) + list('vec3', 'LB', leaves.map((l) => v3([l.W, l.k, l.tw]))) + /* glsl */ `
vec3 inCulm(vec3 p,int i){p.xz-=CA[i].xy+CA[i].zw*p.y;return p;}
// distance along the culm to the nearest node, and the number of that node (none near the cut)
vec2 node(float y,int i){float t=(y-CB[i].z)/CB[i].w,k=min(floor(t+.5),floor((CB[i].y-CB[i].x*1.2-CB[i].z)/CB[i].w));return vec2((t-k)*CB[i].w,k);}
float culmR(float y,int i){float R=CB[i].x,d=node(y,i).x,b=R/.38;
 return R*(1.-.022*y)+b*(.026*exp(-pow((d-.045)/.042,2.))+.034*exp(-pow((d+.022)/.016,2.))-.014*exp(-pow((d-.004)/.012,2.)))-.006*(1.-smoothstep(.0,.35,abs(abs(d)-CB[i].w*.5)));}
// a culm: skin, cut face (+3) and hollow (+6)
vec2 culmD(vec3 p,int i){vec3 q=inCulm(p,i);float r=length(q.xz);float R=CB[i].x;if(r-R>.35||q.y>CB[i].y+.9)return vec2(max(r-R-.12,q.y-CB[i].y-.7),0.);
 float a=atan(q.z,q.x);float s=(r-culmR(q.y,i)-.005*sin(a*2.+float(i)))*.9;vec3 n=CC[i].xyz;float pl=dot(q-vec3(0.,CB[i].y,0.),n);
 float in0=max(r-R*(1.-.022*q.y)+.006+WALL*(1.-.35*smoothstep(.0,.5,-pl)),CB[i].y-R*2.6-q.y+.25*r*r);float d=smax(s,pl,.014);d=smax(d,-in0,.014);d=max(d,-q.y);
 float id=-in0>max(s,pl)-.004?7.:pl>s-.004?4.:1.;return vec2(d*.9,id+float(i));}
vec3 flatten(vec3 p,int i,out float ta){vec3 q=(p-LA[i].xyz)*LM[i];float k=LB[i].y;q.yz=rot(LB[i].z*q.x)*q.yz;float g=sign(k),r=1./abs(k),a=atan(q.x,r-g*q.y);float s=a*r,h=g*(r-length(vec2(q.x,r-g*q.y)));ta=a*g;
 float e=.30*(sqrt(q.z*q.z+.0009)-.03)+.012*sin(s*7.+float(i)*2.);return vec3(s,h-e,q.z);}
float leafW(float x,float W){x=sat(x);return W*pow(sin(PI*pow(x*.985+.015,.56)),.85)*(1.-.25*smoothstep(.5,1.,x))+.003;}
float leafD(vec3 p,int i){float ta;vec3 q=flatten(p,i,ta);float L=LA[i].w,x=q.x/L;float side=max(abs(q.z)-leafW(x,LB[i].x),max(-q.x,q.x-L)),sl=abs(q.y)-.008-.012*exp(-q.z*q.z*2000.)*(1.-x);
 return (length(max(vec2(side,sl),0.))+min(max(side,sl),0.))*.75;}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
 for(int i=O;i<NC;i++)r=U(r,culmD(p,i));
 for(int i=O;i<NT;i++)for(int j=O;j<${SEG};j++){vec4 a=TW[i*${SEG + 1}+j],b=TW[i*${SEG + 1}+j+1];float d=sdCone(p,a.xyz,b.xyz,a.w,b.w);if(j==0||j==4)d=min(d,length(p-a.xyz)-a.w*1.45);r=U(r,vec2(d,10.));}
 for(int i=O;i<NL;i++){float L=LA[i].w;vec3 md=LA[i].xyz+LM[i]*vec3(L*.48,L*L*.12*LB[i].y,0.);float b=length(p-md)-L*.56;if(b>.3){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(leafD(p,i),11.+float(i)));}
 return r;}
float bump(vec3 p,float id){
 if(id<3.5){int i=int(id-.5);vec3 q=inCulm(p,i);float a=atan(q.z,q.x);return .0035*vnoise(vec3(cos(a)*26.,q.y*1.4,sin(a)*26.))+.003*vnoise(vec3(cos(a)*70.,q.y*3.,sin(a)*70.));}
 if(id<9.5)return .004*vnoise(p*40.);if(id<10.5)return .003*vnoise(p*40.);
 int i=int(id-10.5);float ta;vec3 q=flatten(p,i,ta);return .003*cos(q.z/LB[i].x*24.)-.008*exp(-q.z*q.z*9000.)*sign(q.y);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<9.5){int i=int(mod(id-.5,3.));vec3 q=inCulm(p,i);float a=atan(q.z,q.x),r=length(q.xz)/CB[i].x,h=CC[i].w;vec3 rad=normalize(vec3(q.x,0.,q.z)),up=normalize(vec3(CA[i].z,1.,CA[i].w)),round1=cross(up,rad);
  if(id<3.5){vec2 nd=node(q.y,i);float d=nd.x,s=vnoise(vec3(cos(a)*16.,q.y*.9,sin(a)*16.)+float(i)*9.),s2=vnoise(vec3(cos(a)*44.,q.y*2.2,sin(a)*44.)),t=vnoise(vec3(a*1.5,q.y*.9,float(i)*5.)),fl=vnoise(p*26.);
   u.deep=mix(rgb(0x173c17),rgb(0x40521a),h);u.dark=mix(rgb(0x3d7a2c),rgb(0x7a9230),h);u.mid=mix(rgb(0x72ad45),rgb(0xb0c04c),h);u.light=mix(rgb(0xafd277),rgb(0xdcdf86),h);u.hi=mix(rgb(0xf3fae2),rgb(0xfcfae0),h);u.refl=mix(rgb(0x9cc460),rgb(0xcdd070),h);
   u.mid=mix(u.mid,mix(rgb(0x94bd4e),rgb(0xc9c658),h),smoothstep(.35,.75,t));u.light=mix(u.light,mix(rgb(0xcbdd88),rgb(0xeae59a),h),smoothstep(.4,.8,s)*.7);u.dark=mix(u.dark,mix(rgb(0x2d6a34),rgb(0x66842e),h),smoothstep(.4,.75,s));
   // pale wax below each node, a dark ring in the groove, a brown scar on the ridge
   float wax=smoothstep(-.30,-.06,d)*step(d,-.03)*(.55+.45*s),ring=exp(-pow((d-.006)/.013,2.)),scar=exp(-pow((d+.024)/.014,2.));
   u.mid=mix(u.mid,rgb(0xd3dfb6),wax*.75);u.light=mix(u.light,rgb(0xeef2da),wax*.75);u.dark=mix(u.dark,rgb(0x8fae74),wax*.6);
   u.mid=mix(u.mid,rgb(0xc2b070),scar*.75);u.light=mix(u.light,rgb(0xe6dca6),scar*.7);u.dark=mix(u.dark,rgb(0x7c6c38),scar*.7);
   u.lift=.15+(s-.5)*.20+(s2-.5)*.16-.34*ring-.10*smoothstep(.16,.05,abs(d-.12))+.06*wax-.12*smoothstep(.72,.86,fl)*(1.-wax);u.contrast=1.45;u.gloss=.9;u.gpow=18.;u.reflA=.75;u.detail=1.1;
   // a soft long shine down the lit side
   float sh=exp(-pow((a-2.02)/.13,2.))*smoothstep(.06,.16,abs(d+.01))*(.5+.5*s);u.lift+=.20*sh;
   u.dir=abs(d)<.045?round1:up;u.len=abs(d)<.05?.2:.6;u.fine=.5;return;}
  float s=vnoise(vec3(cos(a)*r*34.,sin(a)*r*34.,q.y*3.)),s2=vnoise(p*60.);
  if(id<6.5){float out1=smoothstep(.90,1.0,r);u.deep=rgb(0x8a7a3c);u.dark=rgb(0xc2b468);u.mid=rgb(0xe9e1a8);u.light=rgb(0xf9f5d4);u.hi=rgb(0xfffef2);u.refl=rgb(0xe4dc98);u.mid=mix(u.mid,rgb(0xb7c968),out1);u.light=mix(u.light,rgb(0xd9e29a),out1);u.lift=.04+(s-.5)*.30-.20*smoothstep(.55,.85,s2)*(1.-out1);u.gloss=.1;u.contrast=.95;u.dir=rad;u.len=.1;u.fine=.9;u.reflA=.2;return;}
  float dp=(CB[i].y-q.y);u.deep=rgb(0x3c3212);u.dark=rgb(0x7c6c30);u.mid=rgb(0xbdac62);u.light=rgb(0xe8dda0);u.hi=rgb(0xfaf4cc);u.refl=rgb(0xc2b060);u.lift=.10-.45*smoothstep(.0,.9,dp+.25*(.5-.5*q.z/CB[i].x))+(vnoise(vec3(cos(a)*30.,q.y*2.,sin(a)*30.))-.5)*.3;u.gloss=.05;u.contrast=1.;u.dir=up;u.len=.3;u.fine=.7;u.reflA=.15;return;}
 if(id<10.5){float s=vnoise(p*vec3(30.,12.,30.));u.deep=rgb(0x3c5420);u.dark=rgb(0x6f8f36);u.mid=rgb(0xa6bd58);u.light=rgb(0xd4dd92);u.hi=rgb(0xfafbe0);u.refl=rgb(0xb4c868);u.lift=(s-.5)*.3+.04;u.gloss=.6;u.contrast=1.3;u.dir=vec3(1.,.35,.1);u.len=.35;return;}
 int i=int(id-10.5);float ta,W=LB[i].x,L=LA[i].w;vec3 q=flatten(p,i,ta);float x=q.x/L,ph=float(i)*3.1,w=q.z/leafW(x,W),s=vnoise(vec3(q.x*2.5,q.z*50.,ph)),s2=vnoise(vec3(q.x*1.6,q.z*9.,ph+3.)),h=h11(ph+2.);bool back=q.y<0.;
 u.deep=rgb(0x1a4420);u.dark=rgb(0x3b7a30);u.mid=rgb(0x74a840);u.light=rgb(0xb4d06e);u.hi=rgb(0xf6fbe0);u.refl=rgb(0x94bc54);u.mid=mix(u.mid,rgb(0x9cbd4a),h*.7);u.light=mix(u.light,rgb(0xd2de80),h*.7);u.dark=mix(u.dark,rgb(0x2c6a38),smoothstep(.4,.8,s2));
 if(back){u.mid=mix(u.mid,rgb(0xa8c480),.6);u.light=mix(u.light,rgb(0xd6e2b0),.6);u.dark=mix(u.dark,rgb(0x6c9450),.5);}
 float mr=smoothstep(.014,.004,abs(q.z));u.mid=mix(u.mid,rgb(0xd6e39a),mr*.8);u.light=mix(u.light,rgb(0xf0f4cc),mr*.8);float th=sat(-dot(n,uL)),tip=smoothstep(.90,1.,x);u.mid=mix(u.mid,rgb(0xb8cc50),th*.6);u.mid=mix(u.mid,rgb(0xc8a858),tip*.7);u.dark=mix(u.dark,rgb(0x8a6c30),tip*.7);
 u.lift=(s-.5)*.34+.08*mr+.05+.16*th+(q.z>0.?-.07:.05);u.gloss=.7;u.gpow=15.;u.contrast=1.25;u.dir=LM[i]*vec3(cos(ta),sin(ta),0.);u.len=.5;u.fine=.5;
}` }
const pencils = ['#fffff2', '#f8f8d8', '#eef0c0', '#e2e594', '#d2d870', '#bccb5a', '#a2bd4c', '#86ab40', '#6a9836', '#4f822e', '#3a6c2c', '#2b5828', '#1c4220', '#102c16', '#dfe8cc', '#b6cca0', '#86a874', '#f0e6b0', '#d6c88a', '#b0a05a', '#857638', '#5c5024', '#3a3216', '#c8b46a']
const green = { color: ['#2c5a24', '#3c6c28', '#214a20'], w: 2, search: 0.45, press: 0.72 }, cutE = { color: ['#7c6e34', '#6a6a2c', '#8f8040'], w: 1.6, search: 0, press: 0.6 }, blade = { color: ['#2a5c28', '#3c7030', '#1f4c22'], w: 1.7, search: 0.3, press: 0.7 }
const edgesOf = (n, c = green, l = blade, k = cutE) => ({ 1: c, 2: { ...c, color: ['#566a24', '#68782c', '#45581e'] }, 3: c, 4: k, 5: k, 6: k, 7: { ...k, press: 0.45 }, 8: { ...k, press: 0.45 }, 9: { ...k, press: 0.45 }, 10: { color: ['#4c6a26', '#5c7a2c'], w: 1.5, search: 0.1 }, ...Object.fromEntries(Array.from({ length: n }, (_, i) => [11 + i, l])) })
const T1 = [[-0.3, 2.98, 0.2], [0.3, 3.42, 0.36], [0.85, 3.66, 0.4], [1.42, 3.5, 0.45]], T2 = [[0.46, 3.42, 0.35], [0.8, 3.36, 0.5], [1.0, 3.1, 0.62], [1.16, 2.84, 0.7]]
const leaves = [
  { c: bez(T1, 1), dir: [0.92, -0.2, 0.25], up: [0.15, 0.7, 0.7], L: 1.3, W: 0.108, k: -0.5, tw: 0.15 },
  { c: bez(T1, 0.95), dir: [0.78, 0.5, 0.2], up: [-0.35, 0.5, 0.8], L: 1.4, W: 0.115, k: -0.62, tw: -0.15 },
  { c: bez(T1, 0.9), dir: [0.55, -0.78, 0.35], up: [0.55, 0.35, 0.75], L: 1.2, W: 0.1, k: -0.25, tw: 0.25 },
  { c: bez(T1, 0.66), dir: [0.38, 0.9, 0.1], up: [-0.6, 0.25, 0.75], L: 1.35, W: 0.112, k: -0.55, tw: 0.2 },
  { c: bez(T2, 1), dir: [0.66, -0.72, 0.3], up: [0.5, 0.45, 0.75], L: 1.25, W: 0.108, k: -0.3, tw: -0.2 },
  { c: bez(T2, 0.86), dir: [0.95, -0.12, 0.35], up: [0.15, 0.6, 0.8], L: 1.25, W: 0.105, k: -0.5, tw: 0.15 },
  { c: bez(T2, 0.93), dir: [0.1, -0.96, 0.3], up: [0.75, 0.15, 0.7], L: 1.1, W: 0.098, k: 0.25, tw: 0.15 },
  { c: bez(T1, 0.42), dir: [-0.1, 0.98, 0.15], up: [-0.6, 0.1, 0.8], L: 1.15, W: 0.1, k: 0.35, tw: -0.25 },
]
export default {
  aspect: 1.16, seed: 7,
  camera: { eye: [0, 6.6, 14.2], at: [0.42, 1.98, 0], fov: 18.9 },
  light: [-0.5, 1, 0.55], shadowLight: [-0.3, 1, -0.08], step: 0.8,
  shapes: shapes({ culms: [
    { at: [-0.5, -0.25], lean: [-0.03, -0.01], r: 0.42, h: 4.04, first: 0.5, gap: 1.22, cut: [-0.3, 0.72, 0.62], hue: 0.12 },
    { at: [0.42, 0.1], lean: [0.035, 0], r: 0.36, h: 2.72, first: 0.34, gap: 0.94, cut: [-0.25, 0.74, 0.62], hue: 0.9 },
    { at: [-1.14, 0.5], lean: [-0.05, 0.01], r: 0.33, h: 1.62, first: 0.3, gap: 0.82, cut: [-0.2, 0.74, 0.64], hue: 0.45 },
  ], twigs: [{ path: T1, r: 0.055 }, { path: T2, r: 0.032 }], leaves }),
  pencils, edges: edgesOf(leaves.length),
  ground: { cast: 0.2, reach: 0.6, tint: ['#8aa04c', '#a8a04c', '#6f8f44'], tintShare: 0.24 },
}
// for buttons: two thick culms and four large leaves
const S1 = [[-0.02, 1.86, 0.3], [0.25, 2.12, 0.4], [0.42, 2.26, 0.45], [0.62, 2.28, 0.5]], few = [
  { c: bez(S1, 1), dir: [0.9, -0.3, 0.25], up: [0.25, 0.65, 0.7], L: 1.3, W: 0.2, k: -0.5, tw: 0.15 },
  { c: bez(S1, 0.95), dir: [0.78, 0.6, 0.2], up: [-0.4, 0.5, 0.8], L: 1.35, W: 0.21, k: -0.5, tw: -0.15 },
  { c: bez(S1, 0.7), dir: [0.22, 0.95, 0.1], up: [-0.6, 0.2, 0.75], L: 1.2, W: 0.19, k: -0.35, tw: 0.2 },
]
const bold = { color: ['#245222', '#33602a'], w: 2.8, search: 0, press: 0.85 }, boldCut = { color: ['#5f5a26', '#73682e'], w: 2.4, search: 0, press: 0.75 }
export const small = {
  aspect: 1.1, seed: 7,
  camera: { eye: [0, 6.6, 14.2], at: [0.35, 1.36, 0], fov: 13.6 },
  light: [-0.5, 1, 0.55], shadowLight: [-0.3, 1, -0.08], step: 0.8,
  shapes: shapes({ wall: 0.12, culms: [
    { at: [-0.4, -0.2], lean: [-0.02, -0.01], r: 0.54, h: 2.62, first: 0.62, gap: 1.2, cut: [-0.3, 0.72, 0.62], hue: 0.12 },
    { at: [0.68, 0.3], lean: [0.04, 0], r: 0.45, h: 1.28, first: 0.52, gap: 1.3, cut: [-0.25, 0.74, 0.62], hue: 0.95 },
  ], twigs: [{ path: S1, r: 0.075 }], leaves: few }).replace('u.contrast=1.45', 'u.contrast=1.6'),
  pencils, edges: edgesOf(few.length, bold, bold, boldCut),
  ground: { amount: 0 },
}
