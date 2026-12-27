// FRENCH BEANS: a loose handful, one pod opened to show its row of seeds, one snapped in two.
import { f, v3 } from '../engine/light.mjs'
// at = middle (x, height, z), yaw = turn on the ground (+ = tail away from us), tip = tilt, L = half length, R = half thickness,
// K = bend, sag = ends hanging down, roll = where the seam is, kind 0 whole, 1 opened, 2 snapped at the tail end
export const beanList = (all) => `const int NB=${all.length}; struct Bn{vec3 c;vec4 a;vec4 b;}; const Bn BN[NB]=Bn[NB](${all.map((b, i) => `Bn(${v3(b.at)},vec4(${[b.yaw, b.tip ?? 0, b.L, b.R].map(f).join(',')}),vec4(${[b.K, b.sag ?? 0, b.roll ?? 1, (b.kind ?? 0) * 10 + i * 1.37].map(f).join(',')}))`).join(',')});\n`
export const beanShape = /* glsl */ `
mat3 lay(float yaw,float tip){float a=cos(yaw),b=sin(yaw),c=cos(tip),d=sin(tip);vec3 x=vec3(a*c,d,-b*c),z=normalize(cross(x,vec3(0,1,0)));return mat3(x,cross(z,x),z);}
float kOf(Bn b){return mod(b.b.w,10.);}
// straighten a bean: x = along it (stalk at -L, tail at +L), y = up, z = sideways; T = its direction in the world
vec3 un(vec3 p,Bn b,out vec3 T){mat3 m=lay(b.a.x,b.a.y);vec3 q=(p-b.c)*m;float g=sign(b.b.x),R=1./abs(b.b.x);q.z*=g;float w=atan(q.x,R-q.z),k=kOf(b);
 T=m*vec3(cos(w),0.,sin(w)*g); float s=R*w; return vec3(s,q.y+b.b.y*s*s,(R-length(vec2(q.x,R-q.z))-.05*sin(s*1.8+k*3.)-.13*pow(max(s/b.a.z-.72,0.)*3.5,2.))*g);}
float swell(float s,float k){return .5+.5*cos(s*18.5+k*2.+.9*sin(s*2.3+k));} // where a seed lies under the skin
float thick(float s,Bn b){float u=(s/b.a.z)*.5+.5,k=kOf(b);
 float body=(.42+.58*smoothstep(-.01,.10,u))*(1.-.60*smoothstep(.80,.945,u)-.34*smoothstep(.90,1.01,u)); float in1=smoothstep(.08,.2,u)*smoothstep(.93,.8,u);
 return b.a.w*body*(1.+(.085*swell(s,k)-.05+.05*sin(s*2.1+k*4.))*in1);}
float pod(vec3 q,Bn b){float s=clamp(q.x,-b.a.z,b.a.z); float r=thick(s,b),a=b.b.z; vec2 yz=rot(a)*q.yz; // a little flattened, seam at one side
 float d=length(vec3(q.x-s,yz.x*1.10,yz.y*.95))-r; return d-.05*r*exp(-pow(yz.x/(r*.16),2.))*step(0.,yz.y);}
float stalk(vec3 q,Bn b){vec3 e=vec3(q.x+b.a.z,q.yz)/b.a.w; float k=kOf(b); vec3 k1=vec3(-.95,.18*sin(k*2.),.25*cos(k*3.)),k2=vec3(-1.75,.35+.2*sin(k*3.),.5*cos(k*5.));
 float a=atan(e.z,e.y); float cap=length(vec3((e.x+.05+.12*sin(a*3.+k))*.8,e.yz))-.50; cap=max(cap,e.x-.12-.14*sin(a*2.+k*2.));
 float d=smin(sdCone(e,vec3(0),k1,.27,.21),sdCone(e,k1,k2,.21,.27),.15); d=max(d,dot(e-k2,normalize(k2-k1))); return smin(cap,d,.22)*b.a.w*.85;}
`
const scene = /* glsl */ `
// the opened pod: a boat with thin walls, wider than a closed one
float boat(vec3 q,Bn b,out float inr,out float open){float s=clamp(q.x,-b.a.z,b.a.z),r=thick(s,b),u=abs(s)/b.a.z; float w=1.-smoothstep(.45,.95,u); float wide=mix(1.,1.45,w);
 vec2 yz=q.yz; yz.y/=wide; float d=length(vec3(q.x-s,yz))-r; inr=length(vec3(q.x-s,yz))-r+.036; open=q.y-(r*cos(1.32*sat((.90-u)*2.1))+(.014*sin(q.x*5.)+.010*sin(q.x*13.))*sat((.88-u)*6.)+step(.90,u)); 
 return smax(smax(d,open,.02),-inr,.02)*.8;}
const float SP=.335;
float seeds(vec3 q,Bn b,out float n){float g=q.x/SP,i0=floor(g+.5),d=9.;n=0.; for(int j=O;j<2;j++){float i=i0+(j==0?0.:sign(g-i0)); if(abs(i)>3.5)continue; float h=h11(i+21.),h2=h11(i+33.);
  vec3 e=q-vec3((i+(h-.5)*.22)*SP,-.0+.02*h2,.03*(h-.5)); e=rx(rz(ry(e,(h-.5)*.7),(h2-.5)*.3),.2); float z=1.05-.14*max(abs(i)-1.5,0.)-.12*h2; e/=z;
  float s=sdEll(e,vec3(.158,.092,.100)); s=smax(s,-(length(e-vec3(0.,.03,.135))-.05),.03); s*=z; if(s<d){d=s;n=i+4.5;}} return d;}
vec2 map(vec3 p){vec2 r=vec2(9.,0.); if(p.y>1.2)return vec2(p.y-.9,0.);
 for(int i=O;i<NB;i++){Bn b=BN[i]; vec3 w=p-b.c; float bd=length(w)-b.a.z-.35; if(bd>.3){r=U(r,vec2(bd,0.));continue;} vec3 T,q=un(p,b,T); float fi=float(i);
  if(length(q.yz)>.7){r=U(r,vec2(length(q.yz)-.45,0.));continue;}
  float kd=floor(b.b.w*.1); if(kd<.5)r=U(r,vec2(pod(q,b)*.85,1.+fi)); else if(kd<1.5){float in0,op,n,d=boat(q,b,in0,op); r=U(r,vec2(d,max(-in0,op)>-.006&&q.x*q.x<b.a.z*b.a.z*.8?18.:1.+fi)); r=U(r,vec2(seeds(q,b,n)*.8,19.+n));}
  else {float d=pod(q,b)*.85,c=q.x-b.a.z*.40-.02*sin(q.y*31.)-.015*sin(q.z*47.+1.)+.62*q.y; r=U(r,vec2(smax(d,c*.85,.012),c>d-.006?17.:1.+fi));}
  r=U(r,vec2(stalk(q,b),9.+fi));}
 return r;}
int which(float id){return id>18.5||id==18.?OPENED:id>16.5?SNAPPED:id>8.5?int(id-8.5):int(id-.5);}
float bump(vec3 p,float id){Bn b=BN[which(id)];vec3 T,q=un(p,b,T); float a=atan(q.z,q.y);
 if(id>18.5)return .004*vnoise(q*22.); if(id>17.5)return .008*vnoise(vec3(q.x*14.,q.yz*40.))+.012*swell(q.x,1.); if(id>16.5)return .02*vnoise(q*32.)-.03*smoothstep(.026,.008,abs(length(q.yz*vec2(1.3,.8))-.068));
 if(id>8.5)return .006*vnoise(vec3(q.x*12.,q.yz*60.));
 return .006*vnoise(q*vec3(5.,9.,9.))+.0035*vnoise(vec3(q.x*6.,cos(a)*9.,sin(a)*9.))+.0012*vnoise(q*60.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){Bn b=BN[which(id)];vec3 T,q=un(p,b,T); float a=atan(q.z,q.y),k=kOf(b),t=q.x/b.a.z,hue=fract(k*.618+.3);
 u.dir=T;u.len=.55;u.fine=.5;
 if(id>18.5){u.deep=rgb(0x4e6a22);u.dark=rgb(0x8aa646);u.mid=rgb(0xc0d478);u.light=rgb(0xe4eeb0);u.hi=rgb(0xfdfdea);u.refl=rgb(0xb8cc78);u.gloss=.95;u.gpow=34.;u.contrast=1.05;u.lift=.02;u.len=.16;u.fine=.9;u.dir=normalize(T+cross(n,T)*(.5+vnoise(q*9.)));return;}
 if(id>16.5){float in0=length(q.yz*vec2(1.3,.8)); bool face=id<17.5; float s=vnoise(vec3(q.x*(face?2.:9.),q.yz*(face?46.:30.)));
  u.deep=rgb(0x4a6420);u.dark=rgb(0x7f9c40);u.mid=rgb(0xb2c870);u.light=rgb(0xdce8b0);u.hi=rgb(0xfcfde8);u.refl=rgb(0xb4c878);u.gloss=.5;u.gpow=20.;u.lift=.06+(s-.5)*.35;u.contrast=.9;u.len=.3;
  if(!face){float in1,op;boat(q,b,in1,op);float lip=smoothstep(-.012,.0,in1);u.lift+=mix(-.20,.10,lip);u.dark=mix(rgb(0x5f7f30),u.dark,lip);u.mid=mix(rgb(0x93b050),u.mid,lip);}
  if(face){float ring=smoothstep(.02,.0,abs(length(q.yz)-b.a.w*.92)); u.dark=mix(u.dark,rgb(0x3f6a20),ring);u.mid=mix(u.mid,rgb(0x5f9234),ring);u.light=mix(u.light,rgb(0x93bd58),ring);u.dir=normalize(vec3(.2,1.,.1));u.len=.15;u.lift+=.12-.42*smoothstep(.026,.008,abs(in0-.068))-.10*smoothstep(.06,.03,in0);} return;}
 u.deep=rgb(0x12300f);u.dark=rgb(0x2a5c1c);u.mid=rgb(0x4c8c2c);u.light=rgb(0x82ba46);u.hi=rgb(0xf0f7d2);u.refl=rgb(0x93a850);
 u.mid=mix(u.mid,hue>.5?rgb(0x66982c):rgb(0x3f8436),.75*abs(hue-.5)*2.);u.light=mix(u.light,hue>.5?rgb(0xa2c44a):rgb(0x74b250),abs(hue-.5)*2.);
 u.gloss=.62;u.gpow=15.;u.contrast=1.2;u.detail=1.1;u.reflA=.6;u.top=.84;
 if(id>8.5){u.dark=rgb(0x44682a);u.mid=rgb(0x79a040);u.light=rgb(0xb0cc6a);u.gloss=.25;u.len=.2;u.fine=.9; if(q.x<-b.a.z-1.68*b.a.w){u.dark=rgb(0x86804a);u.mid=rgb(0xb8b076);u.light=rgb(0xdcd6a4);}return;}
 float sw=swell(q.x,k),mid1=smoothstep(.95,.7,abs(t)); float fib=vnoise(vec3(q.x*3.5,cos(a)*13.,sin(a)*13.)),blot=vnoise(q*vec3(3.,6.,6.)+k*5.);
 u.lift=-.03+(fib-.5)*.24+(sw-.5)*.13*mid1+(blot-.5)*.14; u.light=mix(u.light,rgb(0xbcd468),smoothstep(.45,.85,blot)*.7);
 vec2 yz=rot(b.b.z)*q.yz; float seam=smoothstep(.022,.006,abs(yz.x))*step(0.,yz.y); u.lift+=.10*seam-.12*smoothstep(.045,.02,abs(yz.x))*step(0.,yz.y)*(1.-seam);
 float ends=smoothstep(.72,1.,abs(t)); u.mid=mix(u.mid,rgb(0x7ea63c),ends*.8);u.light=mix(u.light,rgb(0xbdd36c),ends*.8); float tip=smoothstep(.95,1.,t); u.mid=mix(u.mid,rgb(0x9a8a44),tip);u.light=mix(u.light,rgb(0xccba78),tip);
 u.dir=normalize(T+cross(n,T)*(vnoise(q*5.+k)-.5)*.7);}
`
export const pencils = ['#fffdf0', '#f2f6d4', '#dfeab0', '#c6da80', '#abca5e', '#8fba48', '#74a83a', '#5c9630', '#478328', '#366e22', '#28591b', '#1c4415', '#12300f', '#b8b06a', '#8c8444', '#5a5a2a', '#d8cf98', '#7fae62', '#4f8a4a', '#2f6638']
const pod = { color: ['#1f4a16', '#2c5a1c', '#173a10'], w: 1.8 }, bit = { color: ['#2c5a1c', '#3f6a24'], w: 1.4, search: 0, press: 0.6 }
const edges = { 17: { ...bit, press: 0.4 }, 18: { ...bit, press: 0.5 } }; for (let i = 0; i < 8; i++) { edges[1 + i] = { ...pod, with: [9 + i, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27] }; edges[9 + i] = bit; edges[20 + i] = { ...bit, color: ['#6e8a34', '#567226'] } }
const all = [
  { at: [-0.05, 0.15, -1.30], yaw: 0.26, L: 1.74, R: 0.148, K: 0.24, roll: 0.9 },
  { at: [0.12, 0.15, -0.68], yaw: 0.10, L: 1.72, R: 0.150, K: 0.16, roll: 2.3 },
  { at: [-0.30, 0.15, 0.10], yaw: 0.40, L: 1.68, R: 0.152, K: -0.2, roll: 0.5 },
  { at: [-0.62, 0.45, -0.42], yaw: -0.62, L: 1.74, R: 0.144, K: -0.22, sag: 0.03, roll: 1.4 },
  { at: [0.62, 0.45, -0.38], yaw: -0.92, L: 1.72, R: 0.152, K: 0.20, sag: 0.035, roll: 0.6 },
  { at: [-0.36, 0.17, 1.10], yaw: 0.10, L: 1.66, R: 0.172, K: 0.2, kind: 1 },
  { at: [0.94, 0.16, 1.84], yaw: -2.56, L: 1.08, R: 0.162, K: 0.22, roll: 1.2, kind: 2 },
]
export default {
  aspect: 0.86, seed: 7,
  camera: { eye: [0, 11.2, 9.8], at: [-0.04, 0.1, 0.14], fov: 19.7 },
  light: [-0.45, 1, 0.3], shadowLight: [-0.3, 1, -0.12], step: 0.75,
  shapes: '#define OPENED 5\n#define SNAPPED 6\n' + beanList(all) + beanShape + scene,
  pencils, edges, voice: { amount: 0.8 },
  ground: { cast: 0.2, reach: 0.45, tint: ['#8a9a4a', '#6f8a3c', '#a8a860'], tintShare: 0.24 },
}
// for buttons: three thick beans crossing
const few = [
  { at: [-0.26, 0.2, -0.40], yaw: 0.74, L: 1.52, R: 0.2, K: 0.26, roll: 0.9 },
  { at: [0.20, 0.2, 0.44], yaw: 0.46, L: 1.5, R: 0.2, K: 0.22, roll: 0.4 },
  { at: [0.0, 0.585, -0.05], yaw: -0.88, L: 1.56, R: 0.205, K: -0.24, sag: 0.04, roll: 1.2 },
]
export const small = {
  aspect: 1, seed: 7,
  camera: { eye: [0, 12, 8.6], at: [0.06, 0.2, 0.0], fov: 12.8 },
  light: [-0.45, 1, 0.3], shadowLight: [-0.3, 1, -0.12], step: 0.75,
  shapes: '#define OPENED 9\n#define SNAPPED 9\n' + beanList(few) + beanShape.replace('s*18.5', 's*14.5') + scene,
  pencils, edges, voice: { amount: 0.6 }, ground: { cast: 0.05, amount: 0.3, reach: 0.45, tint: ['#8a9a4a'] },
}
