// GHEE: a squat glass jar, open and full of grainy golden ghee; a steel spoon with a scoop of it lies in front.
const shapes = (o) => /* glsl */ `
const float GS=${o.grain.toFixed(3)},YF=1.66; // size of the grains; height of the ghee in the jar
const vec3 SP=vec3(${o.spoon.at.map((x) => x.toFixed(3)).join(',')}); const float SA=${o.spoon.turn.toFixed(3)},SS=${o.spoon.size.toFixed(3)}; // the spoon: middle of its bowl, way it points, size
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
// the jar cut through its middle, q = (distance from the middle, height): body with a round shoulder, short neck, thick rolled lip
float outer(vec2 q){float d=rect(q-vec2(0.,.78),vec2(1.22,.78),.30); d=smin(d,rect(q-vec2(0.,1.5),vec2(.98,.24),.04),.10); d=smin(d,length((q-vec2(.97,1.60))*vec2(1.,1.15))-.045,.05); return min(d,length((q-vec2(.955,1.79))*vec2(.85,1.))-.085);}
float inner(vec2 q){float d=rect(q-vec2(0.,.84),vec2(1.13,.70),.26); return smin(d,rect(q-vec2(0.,1.55),vec2(.885,.45),.02),.10);} // where the ghee can be
float top(vec2 c){vec2 d=c-vec2(.20,.22); return YF+.075*(vnoise2(c*2.3+4.)-.5)+.035*(vnoise2(c*6.)-.5)+.03*smoothstep(.55,.9,length(c))-.16*exp(-dot(d*vec2(1.,1.5),d)*7.)+.05*exp(-pow((length(d*vec2(1.,1.25))-.52)/.11,2.));} // uneven, with the hollow the spoon left
vec3 inSpoon(vec3 p){vec3 q=p-SP; q.xz=rot(SA)*q.xz; return q/SS;} // x runs from the bowl along the handle
float bowlW(float x){return .36*sqrt(max(1.-pow(abs(x+.02)/.50,2.2),0.));}
vec2 map(vec3 p){
 vec2 r=vec2(9.,0.); vec2 q=vec2(length(p.xz),p.y); float a=outer(q);
 if(a>.35)r=vec2(a-.1,0.); else {float g=max(a,-max(inner(q),1.2-q.y)); r=vec2(g*.95,1.); float t=top(p.xz); if(q.x<1.)r=U(r,vec2(max(max(q.y-t,q.x-.90)*.75,1.15-q.y),3.));}
 vec3 s=inSpoon(p); float far=sdBox(s-vec3(.62,.25,0.),vec3(1.2,.45,.45),.1)*SS; if(far>.3)return U(r,vec2(far-.1,0.));
 // bowl: an egg-shaped shell; neck and handle rise a little and widen at the end
 vec3 e=s-vec3(0.,.235,0.); float sh=sdEll(e,vec3(.50,.235,.345+.03*e.x)); float bo=max(abs(sh+.012)-.014,e.y+.02*e.x);
 float hx=s.x-.44,hy=.235+.13*smoothstep(-.05,.45,hx)-.31*smoothstep(.20,1.40,hx); float hw=.050+.075*smoothstep(.4,1.3,hx); float ha=rect(vec2(s.y-hy+.25*s.z*s.z,s.z),vec2(.026,hw),.022); ha=smax(ha*.9,abs(hx-.62)-.70,.06); bo=smin(bo,ha,.05);
 r=U(r,vec2(bo*.8*SS,5.));
 // the scoop: a rounded heap standing above the rim
 vec3 h=s-vec3(-.01,.225,0.); float n=vnoise(s*4.+2.)-.5,hp=sdEll(h-vec3(.03,0.,0.)*h.y,vec3(.44,.25+.07*sin(s.x*5.+2.2)-.04*s.z,.29))-.10*n-.03*(vnoise(s*9.)-.5); r=U(r,vec2(max(hp,-h.y-.10)*.75*SS,4.));
 return r;}
float grains(vec3 p){vec3 c=cell3(p/GS),d=cell3(p/GS*.52+7.); return .6*smoothstep(.75,.1,c.x)*step(.25,c.z)+.5*smoothstep(.7,.1,d.x);}
float bump(vec3 p,float id){if(id<1.5)return .0015*vnoise(p*6.); if(id<4.5)return .030*${o.rough.toFixed(2)}*grains(p)+.012*vnoise(p*7.); return .002*vnoise(p*16.);}
void gold(inout Surf u,vec3 p){ // soft butter-yellow grains in clear yellow fat
 float g=grains(p),t=vnoise(p*2.7),t3=vnoise(p*13.);
 u.deep=rgb(0xa2660e);u.dark=rgb(0xd69a26);u.mid=rgb(0xf3c64c);u.light=rgb(0xfce48c);u.hi=rgb(0xfffdee);u.refl=rgb(0xf6cf6c);
 u.mid=mix(u.mid,rgb(0xf9da78),g);u.light=mix(u.light,rgb(0xfff3c2),g*.9);u.dark=mix(u.dark,rgb(0xe2b046),g*.6);
 u.lift=.01+(g-.45)*.30+(t-.5)*.14+(t3-.5)*.10;u.gloss=.55;u.gpow=22.;u.contrast=1.1;u.detail=1.1;u.len=.16;u.fine=.85;u.top=.92;u.reflA=.5;}
// what glass and steel mirror: a = way around (0 = toward the viewer, minus = left)
float room(vec3 r){float a=atan(r.x,r.z); float e=.50+.46*exp(-pow((a+.98)/.34,2.))-.34*exp(-pow((a+1.86)/.36,2.))+.30*exp(-pow((a+2.72)/.30,2.))-.44*exp(-pow((a-1.52)/.50,2.))+.32*exp(-pow((a-2.58)/.34,2.)); return mix(e,.85-.2*smoothstep(-.2,1.2,a),.75*smoothstep(-.25,.55,r.y));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 v=normalize(p-uEye),Y=vec3(0,1,0); vec3 round1=normalize(vec3(-p.z,0.,p.x)+1e-4),up=cross(round1,n);
 if(id>4.5){ // steel
  vec3 s=inSpoon(p); vec3 r=reflect(v,nb); float e=room(r),t3=vnoise(p*17.); u.deep=rgb(0x2a3036);u.dark=rgb(0x68727a);u.mid=rgb(0xadb4b6);u.light=rgb(0xe6e8e4);u.hi=rgb(0xffffff);u.refl=rgb(0xe0bc70);
  u.contrast=.7;u.lift=(e-.55)*.9+(t3-.5)*.10;u.gloss=1.2;u.gpow=30.;u.detail=.8;u.reflA=.4;u.len=.35;u.fine=.6; vec3 ax=vec3(cos(SA),0.,sin(SA)); u.dir=s.x>.45?ax:cross(n,ax); if(s.x>.5)u.lift+=.30*smoothstep(.035,.008,abs(s.z+.03))-.16*smoothstep(.02,.07,s.z); return;}
 if(id>2.5){gold(u,p); if(id<3.5){u.lift+=.05;u.dir=cross(n,vec3(vnoise(p*3.)-.5,.2,vnoise(p*3.+9.)-.5));} return;}
 // the glass: look through it. The ray bends a little, then meets the ghee (x), the thick foot or the empty neck
 float q=length(p.xz),y=p.y; vec3 r=reflect(v,n); float e=room(r),ndv=sat(-dot(n,v)),rim=1.-ndv,t3=vnoise(vec3(atan(p.x,p.z)*20.,p.y*1.5,2.)); bool lip=y>1.70,inside=dot(n,vec3(p.x,0.,p.z))<-.05;
 if(lip||inside||y>1.52){ // lip: clear glass, pale green-grey with dark and light rings, gold shining through its lower edge
  float a=atan(p.x,p.z); u.deep=rgb(0x4c5448);u.dark=rgb(0x8f9a86);u.mid=rgb(0xcfd4c0);u.light=rgb(0xf3f4e6);u.hi=rgb(0xffffff);u.refl=rgb(0xf0d890);
  float gl=inside?.20+.7*smoothstep(1.80,1.66,y):y>1.70?.15+.75*smoothstep(1.80,1.70,y)+.35*smoothstep(.5,.9,sin(a*2.+1.2)):.85; gl=sat(gl); u.deep=mix(u.deep,rgb(0x8a5c14),gl);u.dark=mix(u.dark,rgb(0xc08e30),gl);u.mid=mix(u.mid,rgb(0xecc764),gl);u.light=mix(u.light,rgb(0xfdeaa8),gl);
  float w=vnoise(vec3(a*5.,y*3.,4.)),ring=vnoise(vec3(a*1.7,y*42.,8.)); // thin rings of dark and light, as thick glass shows them
  u.contrast=.35;u.gloss=2.2;u.gpow=60.;u.lift=(e-.5)*.34+.12+(ring-.5)*.62+(w-.5)*.20-.34*smoothstep(.030,.0,abs(y-1.705))-.22*smoothstep(.03,.0,abs(y-1.53));u.dir=round1;u.len=.35;u.reflA=.2;u.detail=.4;return;}
 vec3 rr=refract(v,n,.72),o=p; float d=0.,t=0.; for(int i=O;i<10;i++){d=inner(vec2(length(o.xz),o.y)); if(d<.004)break; o+=rr*max(d,.01); t+=max(d,.01); if(t>.9)break;}
 if(d<.01){gold(u,o); u.lift+=-.02-.16*smoothstep(.55,.95,rim)-.14*smoothstep(.5,.1,y);u.detail=.25;u.contrast=.85;u.gloss=0.;u.dir=up+round1*(vnoise(o*3.)-.5);}
 else {u.deep=rgb(0x5a5a3c);u.dark=rgb(0x9c9468);u.mid=rgb(0xd0c898);u.light=rgb(0xf0eccc);u.hi=rgb(0xffffff);u.refl=rgb(0xf0d898);u.lift=(e-.5)*.5+.10*sin(t*26.);u.contrast=.5;u.gloss=.5;u.dir=y<.3?round1:up;u.len=.3;}
 // shine lying on the glass: a tall window on the left, a thin line on the right
 float az=atan(p.x,p.z); float wn=smoothstep(.05,.0,abs(az+.62+.05*sin(y*3.))-.10)*smoothstep(.20,.34,y)*smoothstep(1.34,1.18,y); wn*=1.-.75*smoothstep(.012,.004,abs(y-.80)); float ln=smoothstep(.030,.008,abs(az-1.02))*smoothstep(.25,.5,y)*smoothstep(1.25,1.05,y);
 float ar=smoothstep(.03,.0,abs(y-1.33))*smoothstep(1.1,.2,abs(az+.3)); float sh=max(max(wn*.95,ln*.6),ar*.55); u.mid=mix(u.mid,rgb(0xfffdf0),sh);u.light=mix(u.light,rgb(0xffffff),sh);u.dark=mix(u.dark,rgb(0xf8efd0),sh);u.lift+=sh*.35;
}`
const pencils = ['#ffffff', '#fffbe6', '#fef0b8', '#fce286', '#f8cf58', '#f2ba34', '#e8a41e', '#d48c14', '#b87210', '#96590c', '#73420a', '#4e2c08', '#2e1c0a', '#f1f4ec', '#dbe3da', '#bccac2', '#98aaa2', '#74877f', '#4f625c', '#33423e', '#1e2428', '#aeb6ba', '#7c868c', '#c8a04a', '#8c6a2c']
const glass = { color: ['#5a6a5c', '#7a6a34', '#46564e'], w: 1.8, search: 0.45, press: 0.65 }, steel = { color: ['#3a434a', '#525c62', '#2c3238'], w: 1.7, search: 0.2, press: 0.7 }, fat = { color: ['#b07416', '#c98c20', '#8f5a0e'], w: 1.5, search: 0, press: 0.5 }
const edges = { 1: glass, 3: fat, 4: fat, 5: steel }
export default {
  aspect: 0.9, seed: 3,
  camera: { eye: [0, 8.2, 12.6], at: [0.1, 0.66, 0.36], fov: 17.2 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ grain: 0.052, rough: 0.8, spoon: { at: [-0.2, 0, 1.8], turn: -0.3, size: 1.06 } }),
  pencils, edges,
  ground: { cast: 0.26, reach: 0.5, tint: ['#d8a030', '#c08a30', '#e8b848'], tintShare: 0.3 },
}
export const small = {
  aspect: 1, seed: 3,
  camera: { eye: [0, 8.2, 12.6], at: [0.06, 0.62, 0.4], fov: 15.4 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ grain: 0.12, rough: 1.3, spoon: { at: [-0.45, 0, 1.8], turn: -0.4, size: 1.14 } }),
  pencils, edges, voice: { amount: 0.5, hide: 0.4 }, ground: { cast: 0, amount: 0.3, reach: 0.5, tint: ['#d8a030', '#c08a30'] },
}
