// MILK: an aluminium milk can with wide shoulders, flat lid and two side handles; a steel tumbler full of milk in front.
const shapes = (o) => /* glsl */ `
const float TURN=${o.turn.toFixed(3)},TH=${o.cup.h.toFixed(3)},RT=${o.cup.top.toFixed(3)},RB=${o.cup.foot.toFixed(3)}; // the can is turned a little; the tumbler: height, radius at the top and at the foot
const vec3 TC=vec3(${o.cup.at.map((x) => x.toFixed(3)).join(',')});
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
// q = (distance from the middle, height). One smooth shell: body, sloping shoulder, short neck that opens a little
float can(vec2 q){float d=rect(q-vec2(0.,1.24),vec2(1.,1.20),.06); d=smax(d,dot(q-vec2(1.,1.80),vec2(.735,.678)),.34);
 float nk=rect(q-vec2(0.,2.45),vec2(.575+.05*smoothstep(2.42,2.72,q.y),.30),.03); d=smin(d,nk,.16);
 d=min(d,rect(q-vec2(0.,.12),vec2(1.035,.105),.03)); // foot band
 vec2 b=vec2(q.x-1.,abs(q.y-.93)-.34); d=smin(d,length(b*vec2(1.,.85))-.038,.04); return d;} // two rolled ribs
float lid(vec2 q){float d=rect(q-vec2(0.,2.79),vec2(.76,.075),.045); d=smax(d,-rect(q-vec2(0.,2.90),vec2(.60,.065),.02),.03); return min(d,rect(q-vec2(0.,2.68),vec2(.70,.05),.02));}
float wall(float y){float t=clamp(y/TH,0.,1.);return mix(RB,RT,t*(.72+.28*t));}
vec2 map(vec3 p){
 vec2 r=vec2(9.,0.); vec3 l=ry(p,TURN); vec2 q=vec2(length(l.xz),l.y);
 float far=rect(q-vec2(0.,1.5),vec2(1.35,1.55),.1); if(far>.3)r=vec2(far-.1,0.); else {
  r=vec2(can(q),1.); r=U(r,vec2(lid(q),2.));
  // a low strap on the lid, and the two bent side handles
  float s=max(abs(rect(l.xy-vec2(0.,2.86),vec2(.25,.15),.09))-.020,abs(l.z)-.06)-.012; r=U(r,vec2(s*.9,3.));
  vec3 m=vec3(abs(l.x),l.yz); float h=length(vec2(rect(m.xy-vec2(.86,2.36),vec2(.27,.25),.13),m.z))-${o.bar.toFixed(3)}; r=U(r,vec2(h,4.));}
 vec3 t=p-TC; float tr=length(t.xz),w=wall(t.y); if(tr>RT+.3||t.y>TH+.3)return U(r,vec2(max(tr-RT,t.y-TH)-.1,0.));
 float cup=max((tr-w)*.97,abs(t.y-TH*.5)-TH*.5); cup=max(cup,-max(tr-w+.030,TH-.13-t.y)); cup=min(cup,length(vec2(tr-RT,t.y-TH))-.032); r=U(r,vec2(cup,tr<w-.012&&t.y>TH-.14?6.:5.));
 float mk=max(max(tr-w+.026,t.y-TH+.055-.020*smoothstep(.10,.02,w-.03-tr)),TH-.3-t.y); r=U(r,vec2(mk,7.));
 return r;}
float bump(vec3 p,float id){if(id>6.5)return 0.; if(id>4.5)return .0012*vnoise(p*13.); return .020*vnoise(p*2.1)+.006*vnoise(p*5.)+.0015*vnoise(vec3(p.x*9.,p.y*60.,p.z*9.));}
// what bright metal mirrors: a = way around (0 = toward the viewer, minus = left), y = up or down
float room(vec3 r){float a=atan(r.x,r.z); float e=.50+.46*exp(-pow((a+.98)/.34,2.))-.36*exp(-pow((a+1.86)/.36,2.))+.30*exp(-pow((a+2.72)/.30,2.))-.07*exp(-pow((a-.10)/.34,2.))+.10*exp(-pow((a-.62)/.16,2.))-.46*exp(-pow((a-1.52)/.50,2.))+.32*exp(-pow((a-2.58)/.34,2.));
 return mix(e,.80-.25*smoothstep(-.2,1.2,a),.75*smoothstep(-.25,.55,r.y));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 v=normalize(p-uEye),Y=vec3(0,1,0); vec3 c=id>4.5?p-TC:p; vec3 round1=normalize(vec3(-c.z,0.,c.x)+1e-4),up=cross(round1,n); float t2=vnoise(p*6.),t3=vnoise(p*17.);
 if(id>6.5){ // milk: white, a little cream and blue in its shade, thicker at the wall
  u.deep=rgb(0xa3a5a4);u.dark=rgb(0xcfd0cb);u.mid=rgb(0xeeede6);u.light=rgb(0xfdfcf8);u.hi=rgb(0xffffff);u.refl=rgb(0xf8f5ec);u.gloss=.1;u.contrast=.75;u.lift=.18;u.detail=.6;u.reflA=.1;u.dir=vec3(1.,0.,.25);u.len=.4;
  float e=wall(c.y)-.03-length(c.xz),m=length(c.xz-vec2(.06,.05)); u.lift-=.20*smoothstep(.05,.0,e)+.13*smoothstep(.22,.5,m)*smoothstep(.25,-.35,c.x+c.z*.3); return;}
 vec3 r=reflect(v,normalize(mix(n,nb,.75))); float e=room(r);
 u.deep=rgb(0x2a2f36);u.dark=rgb(0x66707a);u.mid=rgb(0xa9b1b5);u.light=rgb(0xe0e4e2);u.hi=rgb(0xffffff);u.refl=rgb(0xcdbfa8);
 u.contrast=.42;u.detail=.7;u.gloss=.5;u.gpow=24.;u.reflA=.35;u.len=.55;u.fine=.5;
 if(id<4.5){ // dull beaten aluminium: streaks run down the sides and around the lid
  float st=vnoise(vec3(atan(p.x,p.z)*26.,p.y*1.3,2.)),sp=vnoise(vec3(p.y*46.,atan(p.x,p.z)*2.,5.)); u.lift=(e-.5)*.92+(st-.5)*.16+(sp-.5)*.10+(t2-.5)*.08; u.dir=up;
  u.mid=mix(u.mid,rgb(0xb8ad9c),.55*smoothstep(1.1,.0,p.y));u.dark=mix(u.dark,rgb(0x74695e),.5*smoothstep(1.1,.0,p.y));
  float q=length(p.xz); if(id<1.5){float g=min(abs(p.y-.235),min(abs(abs(p.y-.93)-.395),abs(abs(p.y-.93)-.285))); u.lift-=.22*smoothstep(.028,.006,g); u.lift-=.14*smoothstep(.22,.02,p.y); u.lift-=.22*smoothstep(.14,.0,2.63-p.y)*step(2.3,p.y); if(n.y>.45)u.dir=mix(up,round1,.0);}
  else if(id<2.5){if(n.y>.8){float a=atan(p.x,p.z); u.lift=.16+.22*cos(2.*(a+.75))+.08*cos(4.*(a-.4))+(vnoise(vec3(q*60.,a*1.5,1.))-.5)*.20;u.dir=round1;u.contrast=.5;} else {u.dir=round1;u.len=.3;}}
  else {u.len=.25;u.dir=cross(n,vec3(0.,0.,1.))+.01;u.lift=(e-.5)*.7+.05;u.contrast=.9;u.gloss=.9;}
  return;}
 // polished steel: harder bands
 u.deep=rgb(0x1e242c);u.mid=rgb(0xa2adb4);u.contrast=.40; u.lift=(e-.5)*1.25+(t3-.5)*.06; u.dir=up;u.len=.4;u.gloss=.8;u.gpow=40.;
 if(id>5.5){u.lift=-.12+.25*smoothstep(.0,.5,c.x);u.dir=round1;u.len=.2;} else {float y=c.y; if(y>TH-.05){u.dir=round1;u.len=.2;u.lift=.14+.25*cos(atan(c.x,c.z)+.8);u.contrast=.9;} else {u.lift-=.25*smoothstep(.03,.008,abs(y-TH+.05)); u.lift-=.16*smoothstep(.20,.0,y); u.lift-=.20*smoothstep(.014,.004,abs(abs(y-TH*.80)-.030));}}
}`
const pencils = ['#ffffff', '#f7f6f1', '#e9eae6', '#d6dad9', '#bfc6c8', '#a5aeb3', '#89939a', '#6d7881', '#525c66', '#3a434c', '#262c34', '#161a20', '#fbf6e8', '#efe8d6', '#dccfb8', '#bda98c', '#94826a', '#6a5c4c', '#9fb2c0', '#6f8698', '#4a6074']
const metal = { color: ['#3a434c', '#525c66', '#2a3038'], w: 1.9, search: 0.5, press: 0.7 }, soft = { ...metal, w: 1.5, search: 0, press: 0.55 }
const edges = { 1: metal, 2: { ...metal, search: 0.3 }, 3: soft, 4: { ...metal, w: 1.7, search: 0.2 }, 5: { with: [6], ...metal, search: 0.3 }, 7: { color: ['#6a6f74', '#8a8a86'], w: 1.4, search: 0, press: 0.5 } }
export default {
  aspect: 1.12, seed: 8,
  camera: { eye: [0, 7.6, 13], at: [0.24, 1.26, 0.1], fov: 16.7 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.9,
  shapes: shapes({ turn: 0.42, bar: 0.05, cup: { at: [1.28, 0, 1.22], h: 1.06, top: 0.5, foot: 0.36 } }),
  pencils, edges,
  ground: { cast: 0.26, reach: 0.44, tint: ['#8aa0b0', '#b0a088', '#9aa8b0'], tintShare: 0.24 },
}
export const small = {
  aspect: 1.16, seed: 8,
  camera: { eye: [0, 7.6, 13], at: [0.26, 1.1, 0.1], fov: 15.4 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.9,
  shapes: shapes({ turn: 0.42, bar: 0.075, cup: { at: [1.1, 0, 1.35], h: 1.3, top: 0.66, foot: 0.46 } }),
  pencils, edges, voice: { amount: 0.5, hide: 0.4 }, ground: { cast: 0, amount: 0.3, reach: 0.5, tint: ['#8aa0b0', '#b0a088'] },
}
