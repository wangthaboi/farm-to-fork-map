// CAULIFLOWER: a cream-white curd (domes built of smaller domes, in uneven spirals) in its ribbed leaves, and one loose floret.
import { ball, cross, f, m3, norm, rnd, v3 } from '../engine/light.mjs'
const frameOf = (axis, spin = 0) => { const y = norm(axis), x0 = norm(cross(y, [0, 0, 1])), z0 = cross(x0, y), c = Math.cos(spin), s = Math.sin(spin); return [x0.map((v, i) => v * c + z0[i] * s), y, z0.map((v, i) => v * c - x0[i] * s)] }
const put = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2])
// the domes of a curd: a spiral from the top, smaller in the middle, never quite even. [centre, radius]
const curd = (at, m, { n, wide, R, flat, r0, r1, seed }) => Array.from({ length: n }, (_, i) => {
  const th = wide * ((i + 0.35) / n) ** 0.56 * (1 + 0.10 * (rnd(i + seed) - 0.5)), ph = i * 2.39996 + 0.45 * (rnd(i * 3 + seed) - 0.5), rr = R * (1 + 0.09 * (rnd(i * 5 + seed) - 0.5))
  const q = put(m, [Math.sin(th) * Math.cos(ph) * rr, Math.cos(th) * rr * flat, Math.sin(th) * Math.sin(ph) * rr]), r = (r0 + (r1 - r0) * (th / wide)) * (1 + 0.3 * (rnd(i * 7 + seed) - 0.5))
  return [q.map((v, k) => v + at[k]), r] })
const loose = (list, at, mh) => list.map((l, i) => { const x = ball(l.az, l.el), side = norm(cross(x, [0, 1, 0])), up = cross(side, x), c = Math.cos(l.roll), s = Math.sin(l.roll), y = up.map((u, k) => u * c + side[k] * s), z = cross(x, y), foot = put(mh, [x[0] * 0.2, -1.0 + (l.drop ?? 0), x[2] * 0.16]); return `${i ? 'else ' : ''}if(i==${i}){o.c=${v3(foot.map((v, k) => v + at[k]))};o.m=${m3(put(mh, x), put(mh, y), put(mh, z))};o.k=${f(l.k)};o.L=${f(l.L)};o.W=${f(l.W)};o.curl=${f(l.curl)};o.back=${f(l.back)};o.ph=${f(i * 2.3 + 0.7)};}` }).join('\n ')
const shapes = ({ head, headM, domes, single, stalks, leaves, sub = 21 }) => { const all = [...domes, ...(single ?? [])]; return /* glsl */ `
#define NA ${domes.length}
#define NB ${all.length}
#define NL ${leaves.length}
#define NS ${sub}
const vec3 cW=${v3(head)};
const vec4 F[NB]=vec4[NB](${all.map(([c, r]) => `vec4(${[...c, r].map(f).join(',')})`).join(',')});
struct Loose{vec3 c;mat3 m;float k,L,W,curl,back,ph;};
Loose loose(int i){Loose o;
 ${loose(leaves, head, headM)}
 return o;}
vec3 mid0(int i){return i<NA?cW-.0*cW:${v3(single ? single.reduce((a, [c]) => a.map((v, k) => v + c[k] / single.length), [0, 0, 0]) : [0, 0, 0])};}
// x = distance, y = which dome, z = depth of the crease between domes, w = crease between the small domes
vec4 curdD(vec3 p,int from,int to,vec3 core){
 float a=9.,b=9.;int ia=from;for(int i=O+from;i<to;i++){float d=length(p-F[i].xyz)-F[i].w;if(d<a){b=a;a=d;ia=i;}else if(d<b)b=d;}
 vec4 g=F[ia];float fi=float(ia);vec3 nn=normalize(g.xyz-core);vec3 x=normalize(cross(nn,vec3(.31,.17,.93))),y=cross(nn,x);vec3 q=(p-g.xyz)*mat3(x,y,nn)/g.w;
 float s=9.,s2=9.,spin=h11(fi*3.1)*6.28;if(a<.12){for(int j=O;j<NS;j++){float fj=float(j),z=1.-(fj+.4)/float(NS)*1.12,r=sqrt(max(1.-z*z,0.)),ph=fj*2.39996+spin;vec2 jj=(h22(vec2(fj,fi))-.5)*.22;vec3 c=vec3(cos(ph)*r+jj.x,sin(ph)*r+jj.y,z)*.70;float d=length(q-c)-(.315+.13*h21(vec2(fi,fj)));if(d<s){s2=s;s=d;}else if(d<s2)s2=d;}
  s=min(s,length(q)-.84)*g.w;}else s=a-.03;
 return vec4(s,fi,b-a,(s2*g.w-s));}
vec3 flatten(vec3 p,Loose o,out float u,out float an,out float ta){
 vec3 q=(p-o.c)*o.m;float r=1./o.k,a=atan(q.x,r-q.y),s=a*r,h=r-length(vec2(q.x,r-q.y));ta=a;
 float xc=o.L*.60,ax=s>xc?o.L*.40:o.L*.60;vec2 g=vec2((s-xc)/ax,q.z/o.W);u=length(g);an=atan(g.y,g.x);
 float rim=smoothstep(.45,1.05,u),t=max(s-o.L*.55,0.);
 float e=q.z*q.z*.62*(1.-.3*rim)-o.curl*rim*rim*.6-o.back*t*t+(.050*sin(an*6.+o.ph+.8*sin(an*2.+o.ph))+.030*sin(an*13.+o.ph*2.+sin(an*5.)))*rim*rim*smoothstep(3.,2.,abs(an));
 e+=.07*(vnoise2(vec2(s,q.z)*2.4+o.ph)-.5);
 return vec3(s,h-e,q.z);}
float looseD(vec3 p,Loose o){float u,an,ta;vec3 q=flatten(p,o,u,an,ta);
 float ed=1.+.06*sin(an*5.+o.ph*2.)+.025*sin(an*12.+o.ph*3.)+.010*sin(an*27.+o.ph);float side=(u-ed)*o.W*.7,z=abs(q.z),x=q.x/o.L;
 float wr=.165*(1.-.82*x)*smoothstep(1.02,.8,x)+.008;float rib=(.115*(1.-x)*(1.-.4*x)+.004)*sqrt(max(0.,1.-z*z/(wr*wr)));float th=.013+(q.y<0.?rib:rib*.12);float sl=abs(q.y)-th;
 float d=length(max(vec2(side,sl),0.))+min(max(side,sl),0.);
 return smin(d,max(length(vec2(q.y+.035,q.z*.72))-.115+.05*x,max(-q.x-.02,q.x-o.L*.4)),.05)*.62;}
vec2 map(vec3 p){
 vec2 r=vec2(1e3,0.);float b=length(p-cW)-1.12;
 if(b>.7)r=vec2(b,0.);else{vec4 c=curdD(p,0,NA,cW);r=vec2(min(c.x,length(p-cW)-.80),1.+mod(c.y,6.));}
 for(int i=O;i<NL;i++){Loose o=loose(i);vec3 mid=o.c+o.m*vec3(o.L*.48,o.L*o.L*.15*o.k,0.);b=length(p-mid)-o.L*.64;if(b>.7){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(looseD(p,o),10.+float(i)));}
 #ifdef SINGLE
 vec3 m=mid0(NA);b=length(p-m)-.95;if(b>.7)r=U(r,vec2(b,0.));else{vec4 c=curdD(p,NA,NB,m-${v3(stalks ? stalks.up : [0, 0, 0])}*.35);r=U(r,vec2(c.x,1.+mod(c.y,6.)));
  float st=1e3;${(stalks?.list ?? []).map(([a, c, r1, r2]) => `st=smin(st,sdCone(p,${v3(a)},${v3(c)},${f(r1)},${f(r2)}),.05);`).join('')}
  ${stalks ? `float cut=dot(p-${v3(stalks.cut)},${v3(stalks.down)});float w=st>cut?8.:9.;st=smax(st,cut,.012);r=U(r,vec2(st,w));` : ''}}
 #endif
 return r;}
vec3 ribs(vec2 q,float ph,float L){float z=abs(q.y),sd=q.y>0.?.47:.0,x=q.x/L;
 float wm=.165*(1.-.82*x)*smoothstep(1.02,.8,x)+.008,mid=smoothstep(1.05,.80,(z+.012*(vnoise2(vec2(q.x*7.,ph))-.5))/wm);
 float wob=.16*(vnoise2(q*2.6+ph)-.5)+.05*(vnoise2(q*7.+ph)-.5);float t=(q.x-z*.62-.22*z*z+wob)*4.+sd+ph*.37,k=abs(fract(t)-.5)/4.,w=.030*exp(-z*1.9)+.006;
 float sec=smoothstep(w,w*.25,k)*smoothstep(1.,.9,x);
 float t2=(z*.8+q.x*.62-.6*wob+.22*(vnoise2(q*5.+ph+3.)-.5))*6.+sd*2.+h11(floor(t)+ph)*3.,k2=abs(fract(t2)-.5)/6.;float thr=smoothstep(.011,.002,k2)*smoothstep(.04,.14,z)*smoothstep(.25,.7,vnoise2(q*4.+ph*3.));
 return vec3(mid,sec,thr);}
float bump(vec3 p,float id){
 if(id<6.5){vec3 c=cell3(p*27.);vec3 c2=cell3(p*62.+3.);return .0145*sqrt(max(0.,1.-c.x*c.x*1.25))+.0045*sqrt(max(0.,1.-c2.x*c2.x*1.3))+.006*vnoise(p*13.);}
 if(id<9.5)return id<8.5?.012*vnoise(p*vec3(9.,30.,30.)):.008*vnoise(p*34.);
 Loose o=loose(int(id-9.5));float u,an,ta;vec3 q=flatten(p,o,u,an,ta);vec3 v=ribs(q.xz,o.ph,o.L);float sg=q.y<0.?1.:-.7;
 return sg*(.018*v.y+.006*v.z)*(1.-v.x)+v.x*.006*vnoise(vec3(q.x*5.,q.z*50.,1.))+(1.-v.x)*(.020*vnoise(vec3(q.xz*6.5,o.ph))+.007*vnoise(vec3(q.xz*20.,o.ph)));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<6.5){bool lone=length(p-cW)>1.25;vec4 c=lone?curdD(p,NA,NB,mid0(NA)-vec3(0.,.2,0.)):curdD(p,0,NA,cW);float h=h11(c.y*5.3+2.),n1=vnoise(p*3.1),n2=vnoise(p*24.),n3=vnoise(p*11.);vec3 g=cell3(p*27.);
  u.deep=rgb(0xa48858);u.dark=rgb(0xdccba2);u.mid=rgb(0xf3ebd2);u.light=rgb(0xfdfaee);u.hi=rgb(0xfffffd);u.refl=rgb(0xf1e8c6);
  u.mid=mix(u.mid,rgb(0xf4e8b4),smoothstep(.45,.8,n1)*.6);u.dark=mix(u.dark,rgb(0xc9bd80),smoothstep(.5,.8,n3)*.6);u.light=mix(u.light,rgb(0xfbf3d6),h*.6);
  u.gloss=.12;u.gpow=8.;u.contrast=.98;u.detail=1.15;u.reflA=.5;u.top=.96;
  float cr=smoothstep(.085,.0,c.z),cs=smoothstep(.035,.0,c.w),gr=smoothstep(.16,.0,g.y-g.x);
  u.lift=.21+(h-.5)*.07+(n2-.5)*.12-.24*cr-.14*cs-.13*gr;
  u.refl=mix(u.refl,rgb(0xd5d692),.5*smoothstep(.3,-.4,dot(n,vec3(0,1,0))));
  vec3 ax=normalize(F[int(c.y+.5)].xyz-cW+vec3(.01,.4,.2));float tw=(n3-.5)*3.;vec3 d0=normalize(cross(n,ax));u.dir=d0*cos(tw)+cross(n,d0)*sin(tw);u.len=.13;u.fine=.85;return;}
 if(id<9.5){float s=vnoise(p*vec3(10.,34.,34.));bool cut=id>8.5;u.deep=rgb(0x7f8a4a);u.dark=rgb(0xb9bd78);u.mid=rgb(0xe0dfae);u.light=rgb(0xf4f1d2);u.hi=rgb(0xfffef4);u.refl=rgb(0xe6dfae);u.lift=(s-.5)*.3+.04;u.gloss=.25;u.dir=${stalks ? v3(stalks.down) : 'vec3(0,1,0)'};u.len=.4;
  if(cut){float r=length(p-${stalks ? v3(stalks.cut) : 'vec3(0)'});u.dark=rgb(0xc9bb82);u.mid=rgb(0xece2b8);u.light=rgb(0xfaf5dc);u.lift=.02+(vnoise(p*30.)-.5)*.3-.12*smoothstep(.09,.13,r)+.1*smoothstep(.10,.05,r);u.len=.15;}return;}
 Loose o=loose(int(id-9.5));float r,an,ta;vec3 q=flatten(p,o,r,an,ta);bool inner=q.y>0.;vec3 v=ribs(q.xz,o.ph,o.L);vec2 w=q.xz;float ph=o.ph;
 float n1=vnoise2(w*2.1+ph),n2=vnoise2(w*6.5+ph*2.),n3=vnoise2(w*23.+ph),x=q.x/o.L;
 u.deep=rgb(0x1e4422);u.dark=rgb(0x4f843c);u.mid=rgb(0x88b856);u.light=rgb(0xbcd688);u.hi=rgb(0xf6fae4);u.refl=rgb(0x9abf62);
 if(!inner){u.dark=mix(u.dark,rgb(0x55855a),.5);u.mid=mix(u.mid,rgb(0x93ba78),.6);u.light=mix(u.light,rgb(0xc4dba4),.6);}
 u.mid=mix(u.mid,rgb(0x9fc25a),smoothstep(.4,.75,n1));u.dark=mix(u.dark,rgb(0x2f6a48),smoothstep(.45,.8,n2));u.light=mix(u.light,rgb(0xd3df88),smoothstep(.45,.8,n2)*.7);
 u.gloss=.38;u.gpow=12.;u.contrast=1.12;u.detail=1.15;u.reflA=.5;u.top=.86;u.lift=.03+(n2-.5)*.2+(n3-.5)*.12;
 vec3 vc=rgb(0xe3ebbe);float vk=max(v.y*.85,v.z*.4);u.mid=mix(u.mid,vc,vk*.85);u.dark=mix(u.dark,mix(vc,u.dark,.45),vk*.8);u.light=mix(u.light,rgb(0xf6f9e2),vk*.8);u.lift+=.09*vk;
 // thick pale midrib
 float s=vnoise2(vec2(w.x*4.,w.y*46.+ph));float foot=smoothstep(.5,.0,x);vec3 a=mix(rgb(0xdfe8b8),rgb(0xeff0d2),foot),b=mix(rgb(0xecf2cc),rgb(0xfbfae8),foot),c=mix(rgb(0xb4c984),rgb(0xcdd29c),foot);
 u.mid=mix(u.mid,a,v.x);u.light=mix(u.light,b,v.x);u.dark=mix(u.dark,c,v.x);u.deep=mix(u.deep,rgb(0x7c9250),v.x);u.lift=mix(u.lift,(s-.5)*.26+.02,v.x);
 float e=smoothstep(.05,.005,(1.-r)*o.W*.8);u.mid=mix(u.mid,rgb(0xcfdc8c),e*.5);u.light=mix(u.light,rgb(0xeff3c4),e*.5);u.lift+=.05*e;
 float th=sat(-dot(n,uL));u.lift+=.12*th*(1.-v.x);u.mid=mix(u.mid,rgb(0x9dc64e),th*.5*(1.-v.x));u.dark=mix(u.dark,rgb(0x5f9438),th*.5*(1.-v.x));
 vec3 ex=o.m*vec3(cos(ta),sin(ta),0.),ez=o.m[2];float sg=w.y>0.?1.:-1.;u.dir=normalize(ex*(.8+.5*(n1-.5))+ez*sg*.62);if(v.x>.4)u.dir=ex;u.len=.4;u.fine=.75;}
`.replaceAll('#ifdef SINGLE', single ? '#if 1' : '#if 0') }
const pencils = ['#fffffa', '#fdf8e8', '#f8eecf', '#f2e0ae', '#ead092', '#ddbb74', '#c9a05a', '#ab8044', '#e8dcb8', '#d8c698', '#bda678', '#8a6032', '#6a4826', '#d6cf94', '#b9b272', '#eef3cc', '#d3e09c', '#b4cd74', '#94b856', '#76a048', '#58863c', '#3f6c34', '#2c552e', '#1c3f24', '#5c9064', '#8cb486']
const leaf = { color: ['#2c5a2c', '#3f7034', '#1f4626'], w: 1.9, search: 0.4, press: 0.7 }, dome = { color: ['#b89a68', '#c8ae80', '#a68654'], w: 1.4, search: 0.12, press: 0.42 }
const domes = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, dome]))
const HEAD = [-0.2, 1.08, -0.4], hm = frameOf([-0.1, 0.92, 0.36]), LONE = [1.2, 0.42, 1.25], down = norm([0.62, -0.3, 0.72]), up = down.map((v) => -v), lm = frameOf(up, 0.4)
const single = curd(LONE.map((v, k) => v + up[k] * 0.02), lm, { n: 11, wide: 1.4, R: 0.33, flat: 0.8, r0: 0.18, r1: 0.17, seed: 31 })
export default {
  aspect: 0.88, seed: 7,
  camera: { eye: [0, 7.2, 13.2], at: [0.02, 0.92, -0.1], fov: 17.8 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.26, 1, -0.1], step: 0.8,
  shapes: shapes({
    head: HEAD, headM: hm, domes: curd(HEAD, hm, { n: 46, wide: 1.72, R: 0.81, flat: 0.93, r0: 0.185, r1: 0.27, seed: 5 }), single,
    stalks: { up, down, cut: LONE.map((v, k) => v + down[k] * 0.6), list: [[LONE.map((v, k) => v + down[k] * 0.7), LONE.map((v, k) => v + down[k] * 0.2), 0.14, 0.17], ...single.slice(2, 8).map(([c]) => [LONE.map((v, k) => v + down[k] * 0.24), c, 0.09, 0.08])] },
    leaves: [
      { az: 58, el: 4, k: 0.9, L: 1.95, W: 0.58, curl: 0.2, back: 0.14, roll: -0.08 },
      { az: 110, el: 2, k: 0.9, L: 1.92, W: 0.6, curl: 0.24, back: 0.16, roll: 0.1 },
      { az: 162, el: 4, k: 0.88, L: 2.3, W: 0.6, curl: 0.22, back: 0.3, roll: -0.08 },
      { az: 208, el: 4, k: 0.88, L: 2.5, W: 0.62, curl: 0.18, back: 0.22, roll: 0.1 },
      { az: 256, el: 4, k: 0.9, L: 2.55, W: 0.64, curl: 0.16, back: 0.14, roll: 0.05 },
      { az: 306, el: 4, k: 0.88, L: 2.5, W: 0.62, curl: 0.16, back: 0.2, roll: -0.05 },
      { az: 14, el: 5, k: 0.62, L: 2.05, W: 0.6, curl: 0.2, back: 0.7, roll: -0.05 },
    ],
  }),
  pencils,
  edges: { ...domes, 8: { with: [9], color: ['#9aa056', '#b0a868'], w: 1.6, search: 0.2 }, 10: leaf, 11: leaf, 12: leaf, 13: leaf, 14: leaf, 15: leaf, 16: leaf },
  ground: { cast: 0.2, reach: 0.75, tint: ['#8aa858', '#c9a86a', '#6f9048'], tintShare: 0.2 },
}
const ONE = [0, 1.08, 0], om = frameOf([-0.03, 0.9, 0.44]), strong = { color: ['#2c5a2c', '#3f7034'], w: 2.6, search: 0.1, press: 0.8 }, soft = { color: ['#a8865a', '#96744a'], w: 1.9, search: 0, press: 0.55 }
export const small = {
  aspect: 1, seed: 7,
  camera: { eye: [0, 6.8, 13.2], at: [0.05, 1.1, 0], fov: 14.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.26, 1, -0.1], step: 0.8,
  shapes: shapes({
    head: ONE, headM: om, domes: curd(ONE, om, { n: 25, wide: 1.72, R: 0.78, flat: 0.93, r0: 0.28, r1: 0.35, seed: 11 }), sub: 13,
    leaves: [
      { az: 58, el: 2, k: 0.9, L: 1.95, W: 0.66, curl: 0.24, back: 0.2, roll: -0.12 },
      { az: 122, el: 2, k: 0.9, L: 1.95, W: 0.66, curl: 0.24, back: 0.2, roll: 0.12 },
      { az: 182, el: 4, k: 0.86, L: 2.3, W: 0.66, curl: 0.2, back: 0.35, roll: -0.08 },
      { az: 236, el: 4, k: 0.88, L: 2.5, W: 0.68, curl: 0.18, back: 0.22, roll: 0.1 },
      { az: 300, el: 4, k: 0.88, L: 2.5, W: 0.68, curl: 0.16, back: 0.2, roll: 0.0 },
      { az: -2, el: 4, k: 0.84, L: 2.3, W: 0.66, curl: 0.2, back: 0.4, roll: 0.08 },
    ],
  }).replace('.0145*sqrt', '.008*sqrt').replace('-.24*cr-', '-.34*cr-').replace('u.contrast=.98;', 'u.contrast=1.08;').replace('v.y*.85,v.z*.4', 'v.y,0.').replace('w=.030*exp(-z*1.9)+.006', 'w=.05*exp(-z*1.5)+.012').replace('u.top=.86;u.lift=.03', 'u.top=.9;u.lift=.08'),
  pencils,
  edges: { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, soft])), 10: strong, 11: strong, 12: strong, 13: strong, 14: strong, 15: strong },
  ground: { cast: 0.05, amount: 0.3, reach: 0.6, tint: ['#8aa858'], tintShare: 0.3 },
}
