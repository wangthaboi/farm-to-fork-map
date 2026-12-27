// CABBAGE: a whole head in its loose outer leaves, and a half cut through the core.
import { ball, cross, f, m3, norm, v3 } from '../engine/light.mjs'
// leaves wrapped tight around the head, from the inside out: [azimuth, elevation, size]; azimuth 90 = toward the viewer
const wrapped = (list) => list.map(([az, el, r], i) => { const a = ball(az, el), t = norm([0, 1, 0].map((y, k) => y - a[k] * a[1])); return `${i ? 'else ' : ''}if(i==${i}){m=${m3(t, a, cross(t, a))};r=${f(r)};}` }).join('\n ')
// loose leaves: azimuth, first slope up, bend, length, half width, outward curl, roll
const loose = (list, at) => list.map((l, i) => { const x = ball(l.az, l.el), side = norm(cross(x, [0, 1, 0])), up = cross(side, x), c = Math.cos(l.roll), s = Math.sin(l.roll), y = up.map((u, k) => u * c + side[k] * s), z = cross(x, y); return `${i ? 'else ' : ''}if(i==${i}){o.c=${v3([at[0] + x[0] * 0.12, at[1] - 0.9 + (l.drop ?? 0), at[2] + x[2] * 0.12])};o.m=${m3(x, y, z)};o.k=${f(l.k)};o.L=${f(l.L)};o.W=${f(l.W)};o.curl=${f(l.curl)};o.ph=${f(i * 2.9 + 1.1)};}` }).join('\n ')
const shapes = ({ whole, half, nH, tilt, leaves, wraps }) => { const x0 = norm(cross([0, 1, 0], nH)), y0 = cross(nH, x0), c = Math.cos(tilt), s = Math.sin(tilt), ex = x0.map((v, k) => v * c + y0[k] * s), ey = y0.map((v, k) => v * c - x0[k] * s); return /* glsl */ `
#define NW ${wraps.length}
#define NL ${leaves.length}
const vec3 cW=${v3(whole)},cH=${v3(half ?? [0, -90, 0])};
const mat3 mH=${m3(ex, ey, nH)};
void wrapAt(int i,out mat3 m,out float r){
 ${wrapped(wraps)}
}
struct Loose{vec3 c;mat3 m;float k,L,W,curl,ph;};
Loose loose(int i){Loose o;
 ${loose(leaves, whole)}
 return o;}
// ribs of a leaf seen flat; q.x from its foot, q.y across. x = midrib, y = side ribs, z = fine net
vec3 ribs(vec2 q,float ph){float z=abs(q.y),sd=q.y>0.?.47:.0;
 float wm=.085*exp(-q.x*.95)+.012,mid=smoothstep(1.,.25,(z+.02*(vnoise2(vec2(q.x*5.,ph))-.5))/wm);
 float wob=.16*(vnoise2(q*2.6+ph)-.5)+.05*(vnoise2(q*7.+ph)-.5); float t=(q.x-z*.78-.16*z*z+wob)*3.4+sd+ph*.37,k=abs(fract(t)-.5)/3.4,w=.034*exp(-z*1.5)+.007;
 float sec=smoothstep(w,w*.25,k);
 float t2=(z*.8+q.x*.62-.6*wob+.10*sin(q.x*6.+ph)+.22*(vnoise2(q*5.+ph+3.)-.5))*5.+sd*2.+h11(floor(t)+ph)*3.,k2=abs(fract(t2)-.5)/5.; float thr=smoothstep(.012,.002,k2)*smoothstep(.04,.14,z)*smoothstep(.25,.7,vnoise2(q*4.+ph*3.));
 vec4 c=cell2(q*9.+ph+.8*vec2(wob)*9.);float net=smoothstep(.12,.02,c.y-c.x);
 return vec3(mid,max(sec,thr*.42),net);}
// head: a ball whose size steps up where a leaf lies on top. gives back size, which leaf, and the place on that leaf
float headR(vec3 d,float k,out float which,out vec2 at,out float rim){float R=.955+.02*sin(d.x*3.+k)*d.y;which=0.;at=vec2(d.x,d.z)*1.3;rim=1.;
 for(int i=O;i<NW;i++){mat3 m;float r;wrapAt(i,m,r);vec3 q=d*m;float an=acos(clamp(q.y,-1.,1.));vec2 v=q.xz/max(length(q.xz),1e-4);float ph=atan(v.y,v.x),fi=float(i)+k;
  float e=r+.09*sin(ph*3.+fi*2.1)+.045*sin(ph*7.+fi*4.)+.022*sin(ph*15.+fi*1.7+sin(ph*4.)*2.); if(v.x<0.)e+=.5*v.x*v.x; float t=e-an;
  if(t>-.02){float h=.965+.020*float(i)+.030*smoothstep(.30,.0,t)*(1.+.5*sin(ph*9.+fi));h=mix(R,h,smoothstep(-.02,.004,t));if(h>=R||t>.004){R=max(h,R);which=float(i)+1.;at=vec2(v.x*an+1.35,v.y*an);rim=t;}}}
 return mix(R,.985,smoothstep(-.45,-.85,d.y));}
float headD(vec3 q,float k,out float which,out vec2 at,out float rim){vec3 e=q*vec3(1.,1.09,1.);float l=length(e);return (l-headR(e/max(l,1e-4),k,which,at,rim)*1.0)*.72;}
// a loose leaf laid flat
vec3 flatten(vec3 p,Loose o,out float u,out float an,out float ta){
 vec3 q=(p-o.c)*o.m;float r=1./o.k,a=atan(q.x,r-q.y),s=a*r,h=r-length(vec2(q.x,r-q.y));ta=a;
 float xc=o.L*.60,ax=s>xc?o.L*.40:o.L*.62;vec2 g=vec2((s-xc)/ax,q.z/o.W);u=length(g);an=atan(g.y,g.x);
 float rim=smoothstep(.45,1.05,u);
 float e=q.z*q.z*o.k*.52*(1.-.35*rim)-o.curl*rim*rim+(.075*sin(an*6.+o.ph+.8*sin(an*2.+o.ph))+.036*sin(an*13.+o.ph*2.+sin(an*5.)))*rim*rim*smoothstep(3.,2.,abs(an));
 e+=.05*(vnoise2(vec2(s,q.z)*2.2+o.ph)-.5)*2.;
 return vec3(s,h-e,q.z);}
float looseD(vec3 p,Loose o){float u,an,ta;vec3 q=flatten(p,o,u,an,ta);
 float ed=1.+.045*sin(an*5.+o.ph*2.)+.018*sin(an*12.+o.ph*3.)+.006*sin(an*29.+o.ph);float side=(u-ed)*o.W*.62,z=abs(q.z);
 float rib=.075*exp(-q.x*.75)*exp(-z*z/(.0045+.01*exp(-q.x)));float th=.013+(q.y<0.?rib:.0);float sl=abs(q.y)-th;
 return (length(max(vec2(side,sl),0.))+min(max(side,sl),0.))*.66;}
vec2 map(vec3 p){
 vec2 r=vec2(1e3,0.);float w,rim;vec2 at;
 vec3 q=p-cW;float b=length(q)-1.2;if(b>.25)r=vec2(b,0.);else{r=vec2(headD(q,0.,w,at,rim),0.);r.y=1.+w;}
 for(int i=O;i<NL;i++){Loose o=loose(i);vec3 mid=o.c+o.m*vec3(o.L*.5,o.L*o.L*.17*o.k,0.);b=length(p-mid)-o.L*.66;if(b>.3){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(looseD(p,o),10.+float(i)));}
 #ifdef HALF
 q=p-cH;b=length(q)-1.2;if(b>.25)r=U(r,vec2(b,0.));else{vec3 l=q*mH;float d=headD(l,4.,w,at,rim),c=l.z+.004*sin(l.x*9.);r=U(r,vec2(smax(d,c,.014),c>d?9.:8.));}
 #endif
 return r;}
// ---- the cut face; q.x across, q.y along the core (foot at -.88)
struct Cut{float core,gap,layer,rho,ang,th,green;};
Cut cutAt(vec2 q){Cut c;float l=length(q);c.ang=atan(q.x,q.y+.12);
 float wc=.085+.15*smoothstep(-.1,-.88,q.y)+.02*sin(q.y*14.);float top=-.14;c.core=smin(wc-abs(q.x+.03*sin(q.y*5.)),(top-q.y)*.8+.05*cos(q.x*20.),.12)-.02;
 float rho=length(q+vec2(0.,.10*(1.-l)));rho=mix(rho,(abs(q.x)*1.0-q.y*.95-.06)*.74,smoothstep(.08,-.30,q.y)*smoothstep(.97,.6,l));
 float cr=mix(.35,1.,smoothstep(-.5,.2,q.y))*smoothstep(.0,.2,rho);
 float w=rho*17.+cr*(2.2*(vnoise2(vec2(c.ang*3.2,rho*3.))-.5)+2.0*(vnoise2(vec2(c.ang*8.,rho*8.+3.))-.5)+.9*(vnoise2(vec2(c.ang*19.,rho*17.))-.5))*(1.-.75*smoothstep(.8,.97,rho))+.25*sin(c.ang)+.3*q.x;
 c.layer=floor(w);float fr=fract(w);c.rho=rho;c.th=fr;
 float open=.05+.36*smoothstep(.42,.85,vnoise2(vec2(c.ang*3.+c.layer*3.7,c.layer)));open*=smoothstep(.0,.10+.30*h11(c.layer*1.7+(q.x>0.?5.:0.)),-c.core)*mix(.75,1.,smoothstep(-.5,.1,q.y));
 c.gap=smoothstep(open+.10,open*.35,min(fr,1.-fr)*1.0+(fr<.5?0.:.12))*smoothstep(.0,.12+.25*h11(c.layer*1.7+(q.x>0.?5.:0.)),-c.core)*(.25+.75*smoothstep(.25,.7,vnoise2(vec2(c.ang*4.+c.layer*7.1,c.layer*2.+5.))));c.green=smoothstep(.80,.97,rho);return c;}
float bump(vec3 p,float id){float w,rim;vec2 at;
 if(id>8.5&&id<9.5){vec2 q=((p-cH)*mH).xy;Cut c=cutAt(q);return c.core>0.?.006*vnoise2(q*vec2(40.,14.)):-.034*c.gap+.008*vnoise2(q*30.)+.010*h11(c.layer);}
 if(id>9.5){Loose o=loose(int(id-9.5));float u,an,ta;vec3 q=flatten(p,o,u,an,ta);vec3 v=ribs(q.xz,o.ph);float sg=q.y<0.?1.:-.7;return sg*(.022*v.y+.002*v.z)+.018*vnoise(vec3(q.xz*6.,o.ph))+.006*vnoise(vec3(q.xz*19.,o.ph));}
 bool h=id>7.5;vec3 q=h?(p-cH)*mH:p-cW;headD(q,h?4.:0.,w,at,rim);vec3 v=ribs(at,w*2.3);
 return .030*v.x+.018*v.y+.0015*v.z+.022*vnoise(vec3(at*5.,w))+.007*vnoise(vec3(at*17.,w));}
void leafy(inout Surf u,vec2 q,float ph,float blue,float rimd,bool inner,vec3 ex,vec3 ez){
 vec3 v=ribs(q,ph);float n1=vnoise2(q*2.1+ph),n2=vnoise2(q*6.5+ph*2.),n3=vnoise2(q*23.+ph);
 u.deep=mix(rgb(0x2f5a2a),rgb(0x123c38),blue);u.dark=mix(rgb(0x669a45),rgb(0x2f6b58),blue);u.mid=mix(rgb(0xa3c968),rgb(0x5f9a78),blue);u.light=mix(rgb(0xd2e69c),rgb(0x9fcaa0),blue);u.hi=mix(rgb(0xfafde8),rgb(0xeef8f0),blue);u.refl=mix(rgb(0xb4cf72),rgb(0x7db08a),blue);
 u.mid=mix(u.mid,mix(rgb(0xbcd672),rgb(0x7fae72),blue),smoothstep(.4,.75,n1));u.dark=mix(u.dark,mix(rgb(0x5a9455),rgb(0x2c6466),blue),smoothstep(.45,.8,n2));u.light=mix(u.light,mix(rgb(0xe6eda6),rgb(0xb5d49a),blue),smoothstep(.45,.8,n2)*.7);
 u.gloss=.55;u.gpow=11.;u.contrast=1.1;u.detail=1.15;u.reflA=.5;u.lift=-.03+(n2-.5)*.2+(n3-.5)*.12;
 vec3 vc=mix(rgb(0xeef3c8),rgb(0xd9ead0),blue);float vk=max(v.x,max(v.y*.85,v.z*.22));u.mid=mix(u.mid,vc,vk*.9);u.dark=mix(u.dark,mix(vc,u.dark,.42),vk*.85);u.light=mix(u.light,rgb(0xfafbe8),vk*.8);u.deep=mix(u.deep,u.dark,vk*.5);u.lift+=.10*vk;
 if(inner){u.mid=mix(u.mid,rgb(0xb4d07c),.35);u.light=mix(u.light,rgb(0xdceaa8),.35);}
 float e=smoothstep(.06,.005,rimd);u.mid=mix(u.mid,rgb(0xd6e29a),e*.55);u.light=mix(u.light,rgb(0xf2f5cc),e*.6);u.lift+=.06*e;
 float sg=q.y>0.?1.:-1.;u.dir=normalize(ex*(.75+.5*(n1-.5))+ez*sg*.72);if(v.x>.4)u.dir=ex;u.len=.42;u.fine=.75;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){float w,rim;vec2 at;
 if(id>9.5){Loose o=loose(int(id-9.5));float r,an,ta;vec3 q=flatten(p,o,r,an,ta);bool inner=q.y>0.;
  leafy(u,q.xz,o.ph,inner?.72:.9-.35*smoothstep(1.2,.2,q.x),(1.-r)*o.W*.8,inner,o.m*vec3(cos(ta),sin(ta),0.),o.m[2]);
  float th=sat(-dot(n,uL));u.lift+=.12*th;u.mid=mix(u.mid,rgb(0x8fbd5e),th*.45);u.dark=mix(u.dark,rgb(0x4f8a4a),th*.45);return;}
 if(id>8.5){vec2 q=((p-cH)*mH).xy;Cut c=cutAt(q);vec3 ex=mH[0],ey=mH[1];float l=length(q);
  float y=smoothstep(.75,.15,c.rho);float h=h11(c.layer*3.3+7.),n2=vnoise2(vec2(c.ang*16.,c.rho*30.)),n3=vnoise2(q*3.4);
  u.deep=rgb(0x74862f);u.dark=mix(rgb(0xbccb78),rgb(0xd6c96a),y);u.mid=mix(rgb(0xe6edbc),rgb(0xf4e698),y);u.light=mix(rgb(0xf8f9e2),rgb(0xfcf5c4),y);u.hi=rgb(0xfffef6);u.refl=rgb(0xe9eebc);
  u.mid=mix(u.mid,rgb(0xd3e09a),smoothstep(.55,.8,n3)*.5);
  float g=c.green;u.dark=mix(u.dark,rgb(0x7fa54c),g);u.mid=mix(u.mid,rgb(0xb7cf7c),g);u.light=mix(u.light,rgb(0xdceaa8),g);u.deep=mix(u.deep,rgb(0x4c7434),g);
  u.contrast=.7;u.detail=1.1;u.gloss=.12;u.reflA=.1;u.lift=.05+(h-.5)*.20+(n2-.5)*.16+(n3-.5)*.2-.40*c.gap-.15*smoothstep(.45,.0,c.th)-.16*smoothstep(-.2,1.1,q.x*.6-q.y*.6);
  float yg=smoothstep(.3,.7,vnoise2(q*4.+9.));u.mid=mix(u.mid,mix(rgb(0xbccb6a),rgb(0xe0cf78),yg),c.gap*.7);u.dark=mix(u.dark,mix(rgb(0x9db04a),rgb(0xc9b252),yg),c.gap*.8);
  vec2 tg=normalize(vec2(q.y+.12,-q.x)+1e-4);if(q.y<-.05){vec2 dn=normalize(vec2(sign(q.x)*.7,.7));tg=normalize(mix(dn,tg,smoothstep(.5,.95,l)));}u.dir=ex*tg.x+ey*tg.y;u.len=.4;u.fine=1.;
  if(c.core>-.02){float k=smoothstep(-.02,.03,c.core),s=vnoise2(q*vec2(34.,7.));u.mid=mix(u.mid,rgb(0xf6f2d2),k);u.light=mix(u.light,rgb(0xfffbea),k);u.dark=mix(u.dark,rgb(0xd9cf96),k);u.lift=mix(u.lift,.10+(s-.5)*.26-.10*smoothstep(-.02,.14,q.x)-.25*smoothstep(-.72,-.9,q.y),k);u.dir=mix(u.dir,ey,k);u.len=.6;
   float br=smoothstep(-.78,-.92,q.y+.05*(vnoise2(q*20.)-.5));u.mid=mix(u.mid,rgb(0xcdb27a),br*k);u.light=mix(u.light,rgb(0xe6d3a2),br*k);u.dark=mix(u.dark,rgb(0x9a7a48),br*k);}
  float rimc=smoothstep(.93,.985,length(q*vec2(1.,1.09)));u.mid=mix(u.mid,rgb(0x8fb75c),rimc);u.light=mix(u.light,rgb(0xb8d47e),rimc);u.dark=mix(u.dark,rgb(0x5f8f40),rimc);return;}
 bool h=id>7.5;vec3 q=h?(p-cH)*mH:p-cW;headD(q,h?4.:0.,w,at,rim);vec3 ex,ez;
 if(w>.5){mat3 m;float r;wrapAt(int(w-.5),m,r);ex=m[0];ez=m[2];if(h){ex=mH*ex;ez=mH*ez;}}else{ex=vec3(1,0,0);ez=vec3(0,0,1);}
 leafy(u,at,w*2.3,clamp(.02+.075*w-.12*smoothstep(1.2,.3,at.x),0.,1.),rim,false,ex,ez);u.lift+=.045;}
`.replaceAll('#ifdef HALF', half ? '#if 1' : '#if 0') }
const pencils = ['#fffff4', '#f8f8dc', '#eef0c0', '#e2e79c', '#f2e59a', '#dccf6e', '#cbdc84', '#b2cd68', '#98bb54', '#7da648', '#628f40', '#4a7a3a', '#386238', '#265040', '#173f3a', '#102e2c', '#3f7a64', '#64987c', '#8fb998', '#bcd8ba', '#e0eedc', '#a8a24a', '#7c7a34', '#c4a86e']
const pale = { color: ['#4f7a3a', '#64903f', '#3d6834'], w: 1.7, search: 0.2, press: 0.65 }, blue = { color: ['#1f4f44', '#2f6450', '#173e3a'], w: 2, search: 0.4, press: 0.7 }
export default {
  aspect: 0.87, seed: 4,
  camera: { eye: [0, 7.4, 13.2], at: [-0.08, 0.69, -0.3], fov: 19.2 },
  light: [-0.46, 1, 0.46], shadowLight: [-0.26, 1, -0.1], step: 0.8,
  shapes: shapes({
    whole: [-0.55, 1.02, -1.15], half: [0.82, 0.84, 1.15], nH: norm([-0.2, 0.52, 0.83]), tilt: -0.22,
    wraps: [[-60, 50, 1.25], [190, 45, 1.2], [20, 40, 1.22], [125, 32, 1.25], [62, 22, 1.12]],
    leaves: [
      { az: 118, el: 4, k: 0.74, L: 1.85, W: 0.98, curl: 0.34, roll: 0.12 },
      { az: 180, el: 8, k: 0.66, L: 2.05, W: 1.0, curl: 0.3, roll: -0.1 },
      { az: 246, el: 18, k: 0.66, L: 2.35, W: 1.02, curl: 0.24, roll: 0.1 },
      { az: -36, el: 12, k: 0.66, L: 2.2, W: 1.0, curl: 0.3, roll: 0 },
      { az: 40, el: 2, k: 0.74, L: 2.0, W: 0.95, curl: 0.3, roll: 0.1 },
    ],
  }),
  pencils,
  edges: { 1: pale, 2: pale, 3: pale, 4: pale, 5: pale, 6: pale, 8: { with: [9], color: ['#4f7a3a', '#3d6834'], w: 2 }, 9: { color: ['#7f9a48', '#94ac58'], w: 1.4, search: 0, press: 0.45 }, 10: blue, 11: blue, 12: blue, 13: blue, 14: blue },
  ground: { cast: 0.24, tint: ['#7fa04c', '#5f8a4c', '#a8b86a'], tintShare: 0.22 },
}

const bold = { color: ['#3d6834', '#4f7a3a'], w: 2.6, search: 0.1, press: 0.75 }, boldBlue = { color: ['#1f4f44', '#2f6450'], w: 2.8, search: 0.1, press: 0.8 }
export const small = {
  aspect: 1, seed: 4,
  camera: { eye: [0, 6.6, 13.2], at: [0, 0.98, 0], fov: 14.8 },
  light: [-0.46, 1, 0.52], shadowLight: [-0.26, 1, -0.1], step: 0.8,
  shapes: shapes({
    whole: [0, 1.05, 0], tilt: 0, nH: [0, 0, 1],
    wraps: [[-60, 50, 1.25], [20, 40, 1.22], [125, 34, 1.28], [70, 24, 1.1]],
    leaves: [
      { az: 130, el: 0, k: 0.72, L: 1.6, W: 0.95, curl: 0.36, roll: 0.16 },
      { az: 194, el: 14, k: 0.66, L: 2.0, W: 1.0, curl: 0.3, roll: -0.1 },
      { az: 262, el: 20, k: 0.66, L: 2.25, W: 1.05, curl: 0.24, roll: 0.05 },
      { az: -14, el: 12, k: 0.68, L: 1.95, W: 1.0, curl: 0.3, roll: 0.1 },
      { az: 46, el: 0, k: 0.74, L: 1.62, W: 0.95, curl: 0.36, roll: -0.16 },
    ],
  }).replace(')*3.4+sd', ')*2.4+sd').replace('/3.4,w=.034*exp(-z*1.5)+.007', '/2.4,w=.055*exp(-z*1.2)+.016').replace('thr*.42),net', 'thr*0.),0.').replace('wm=.085*exp(-q.x*.95)+.012', 'wm=.12*exp(-q.x*.8)+.02').replace('u.contrast=1.1;', 'u.contrast=1.25;').replace('inner?.72:.9-', 'inner?.5:.66-').replace('float th=sat(-dot(n,uL));u.lift+=.12*th;', 'float th=sat(-dot(n,uL));u.lift+=.12*th+.06;'),
  pencils,
  edges: { 1: bold, 2: bold, 3: bold, 4: bold, 5: bold, 10: boldBlue, 11: boldBlue, 12: boldBlue, 13: boldBlue, 14: boldBlue },
  ground: { cast: 0.05, amount: 0.3, tint: ['#7fa04c'], tintShare: 0.3 },
}
