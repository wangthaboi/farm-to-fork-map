// JUTE SACK: open, full of golden grain, slumped, with a rolled rim; a little has spilled at its foot.
const shapes = (o) => /* glsl */ `
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 n=dot(i,vec3(1.,57.,113.))+vec4(0.,57.,113.,170.)+uSeed,m=mix(fract(sin(n)*43758.5453),fract(sin(n+1.)*43758.5453),f.x);m.xy=mix(m.xz,m.yw,f.y);return mix(m.x,m.y,f.z);}
#define vnoise(x) nz(x)
const float CS=${o.cell.toFixed(4)},GS=${o.grain.toFixed(4)},TH=${o.thread.toFixed(4)};
// around the sack: a = angle (front = PI/2), r = distance from its leaning middle
vec3 polar(vec3 p){vec2 q=vec2(p.x+.05-.05*sin(p.y*1.7+.4),p.z*1.10-.02*p.y);return vec3(atan(q.y,q.x),length(q),p.y);}
float rimY(float a){return 1.90-.13*sin(a)+.055*sin(a*2.+.8)+.035*sin(a*3.+2.)+.015*sin(a*7.);}
float girth(float a,float y){float y1=clamp(y/rimY(a),0.,1.15); float R=.90+.27*sin(min(y1*2.5+.32,3.1))-.10*smoothstep(.62,1.,y1)-.15*exp(-y*8.);
 float up=smoothstep(.28,.98,y1); R+=.026*sin(a*9.+2.*sin(a*2.)+y*1.3)*up+.045*sin(a*3.+y*2.+1.)-.150*pow(.5+.5*sin(a*5.+y*1.9+1.4*sin(a*3.+.6)),7.)*up;
 R+=.028*sin(y*9.+2.2*sin(a*2.+1.)+a*1.3)*smoothstep(.75,.15,y1)+.13*exp(-22.*pow(abs(sin((a-.15)*.5)),2.)-y*5.)+.12*exp(-22.*pow(abs(sin((a-2.95)*.5)),2.)-y*5.); return R;}
// the rolled mouth: v = angle around the roll
float roll(vec3 c,out float v){float a=c.x; vec2 q=vec2(c.y-.90-.035*sin(a*3.+1.)-.02*sin(a*5.),c.z-rimY(a)-.01); float w=.135+.026*sin(a*3.+.5)+.018*sin(a*7.+1.); v=atan(q.y,q.x);
 float l=length(q*vec2(1.,.84));  float t=v-.55-.55*sin(a*2.+1.)-.25*sin(a*5.); return l-w+.040*exp(-60.*pow(sin(t*.5),2.))+.012*sin(a*21.+3.*sin(a*4.)+v*1.5);}
float heap(vec2 c){float r=length(c*vec2(1.,1.10));return 1.94+.25*(1.-r*r/.74)-.10*c.y+.03*sin(c.x*5.+c.y*3.);}
const vec2 PC=vec2(${o.spill.join(',')});
float pile(vec2 c,out float e){vec2 d=(c-PC)*mat2(.88,-.47,.47,.88)/vec2(.60,.36);e=length(d);return .15*max(1.-e*e,0.);}
// grains lie in two loose layers of cells; l = place inside the grain, h = its own number
float grains(vec3 p,out vec3 l,out float h){float d=9.;l=vec3(0);h=0.; bool top=p.y>1.1; float e=0.,y0=top?heap(p.xz):pile(p.xz,e); if(!top){if(e>2.3)return (e-2.3)*.34+(p.y<.001?.45:.13);d=p.y<.001?.45:.15;} if(p.y-y0>.22)return p.y-y0-(top?.12:.09); // d: nothing is known beyond the cells looked at, so never step further
 vec2 g=p.xz/CS,b=floor(g); for(int i=O;i<34;i++){if(top&&i>17)break; bool wide=!top&&i<25; int k=top?i%9:wide?i:i-25; float ly=(top?i<9:wide)?0.:1.; vec2 id=floor(g+ly*.5)+(wide?vec2(k%5-2,k/5-2):vec2(k%3-1,k/3-1)); vec3 s=h33(vec3(id,ly*7.+(top?0.:31.))); vec2 c=(id+.5-ly*.5+(s.xy-.5)*(top?.7:.95))*CS; float yy;
  if(top){if(length(c*vec2(1.,1.10))>.86)continue; yy=heap(c)+(s.z-.5)*.030-ly*.022;}
  else {float den; yy=pile(c,den); if(den>.74+.42*s.y&&(den>2.05||c.x+c.y*.3>1.95||mod(id.x,2.)>.5||mod(id.y,2.)>.5||fract(s.z*7.3)>${o.stray.toFixed(2)}*smoothstep(2.4,1.,den)))continue; if(ly>.5&&den>.95)continue; yy+=GS*.60+(s.z-.5)*.02*step(den,.9)-ly*.02*step(den,.8);}
  vec3 q=p-vec3(c.x,yy,c.y); q.xz=rot(s.z*40.)*q.xz; q.xy=rot((s.x-.5)*(top||yy>.08?1.1:.25))*q.xy; float z=.86+.28*s.y; float x=q.x/(GS*z);
  float f=sdEll(q,vec3(1.,.44+.08*s.x,.47)*GS*z*vec3(1.,1.-.14*x-.10*x*x,1.-.14*x-.10*x*x)); if(f<d){d=f;l=q/(GS*z);h=fract(s.x*3.+s.y*5.+s.z*2.);}}
 return d*.85;}
vec2 map(vec3 p){vec3 c=polar(p); vec2 r=vec2(9.,0.); float v,bd=c.y-1.45; if(bd<.2&&p.y<2.7){float R=girth(c.x,p.y); float d=max(max(c.y-R,p.y-rimY(c.x)+.05),-p.y)*.72; r=U(r,vec2(d,1.)); r=U(r,vec2(roll(c,v)*.72,2.));
   for(int i=O;i<${o.threads};i++){float f=float(i),h=h11(f+2.),a=f*.71+h*.5-.55; vec3 o=vec3(cos(a),0.,sin(a)),t=vec3(-o.z,0.,o.x)*(h-.5),s=vec3(o.x*1.01-.03,rimY(a)-.02,o.z*.93); vec3 q=p-s; float k=clamp(-q.y/(.20+.26*h),-.12,1.); vec3 e=q-vec3(0,-k*(.20+.26*h),0)-o*(.11*sin(k*2.9)+.02)-t*(.45*k*k+.12*sin(k*9.+f)); r=U(r,vec2((length(e)-.0095*(1.1-.5*k))*.6,4.));}
   r=U(r,vec2(max(max(p.y-heap(p.xz)+.035,c.y-.84)*.8,1.5-p.y),3.));} else r=U(r,vec2(max(bd,p.y-2.5),0.));
 float e,y0=pile(p.xz,e); if(e<1.3)r=U(r,vec2(max(max(p.y-y0+.045,(e-.74)*.3)*.7,-p.y),3.)); vec3 l;float h; float g=grains(p,l,h); r=U(r,vec2(g,10.+floor(h*8.)));
 return r;}
// plain weave: x = height of the threads, y = which one lies on top (1 = the upright one), z = its number
vec3 weave(vec2 q){q+=.35*vec2(nz(vec3(q*.33,1.)),nz(vec3(q*.31,5.)))+.10*vec2(nz(vec3(q.y*1.1,q.x*.2,2.)),nz(vec3(q.x*1.1,q.y*.2,3.))); vec2 i=floor(q),f=2.*fract(q)-1.; vec2 w=vec2(.78+.22*h11(i.x+3.),.78+.22*h11(i.y+47.)); f/=w;
 vec2 a=max(1.-f*f,0.)*(.60+.40*vec2(sin(PI*(q.y+i.x)),sin(PI*(q.x+i.y+1.)))); return a.x>a.y?vec3(a.x,1.,i.x):vec3(a.y,0.,i.y+99.);}
vec2 cloth(vec3 p,float id,out vec3 c){c=polar(p); float v; if(id<1.5)return vec2(c.x*1.08,p.y+.02*c.x)/TH; roll(c,v); return vec2(c.x*1.02,v*.155+.3)/TH;}
float bump(vec3 p,float id){vec3 c; if(id<2.5)return .32*TH*weave(cloth(p,id,c)).x+.010*nz(p*7.); if(id<9.)return .02*nz(p*30.); return .003*nz(p*40.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<2.5){vec3 c; vec2 q=cloth(p,id,c); vec3 w=weave(q); vec3 round1=normalize(vec3(-sin(c.x),0.,cos(c.x))),up=normalize(cross(round1,n)); float th=h11(w.z*1.7+5.),fib=nz(vec3(w.y>.5?vec2(q.x*7.,q.y*.9):vec2(q.x*.9,q.y*7.),2.)),blot=nz(p*2.3+4.);
  u.deep=rgb(0x432811);u.dark=rgb(0x80552a);u.mid=rgb(0xc2935a);u.light=rgb(0xe8c68e);u.hi=rgb(0xfdf0d4);u.refl=rgb(0xcb9450);
  u.mid=mix(u.mid,rgb(0xa67a42),blot);u.light=mix(u.light,rgb(0xd3a868),smoothstep(.3,.8,blot)); u.mid=mix(u.mid,rgb(0xc99a62),th*.6);
  float gap=smoothstep(.42,.10,w.x); u.lift=.12-.36*gap+(th-.5)*.20+(fib-.5)*.26-.05*smoothstep(.35,.0,p.y); u.gloss=.08;u.contrast=1.22;u.detail=1.0;u.reflA=.55;u.len=.13;u.fine=.85;u.top=.93;u.dir=w.y>.5?up:round1;return;}
 if(id>3.5&&id<4.5){u.deep=rgb(0x6a4420);u.dark=rgb(0x9a7038);u.mid=rgb(0xcda668);u.light=rgb(0xeed09a);u.hi=rgb(0xfdf0d4);u.lift=.08;u.dir=vec3(.1,1.,0.);u.len=.3;u.fine=1.;return;}
 if(id<9.){u.deep=rgb(0x4a2a0c);u.dark=rgb(0x6e4212);u.mid=rgb(0x9a641e);u.light=rgb(0xc08a34);u.hi=rgb(0xe0b060);u.refl=rgb(0xa06a24);u.lift=-.25;u.len=.12;return;}
 vec3 l;float h; grains(p,l,h); float k=floor(h*8.),s=fract(h*8.);
 u.deep=rgb(0x8a4e12);u.dark=rgb(0xc58428);u.mid=rgb(0xebb348);u.light=rgb(0xfad67e);u.hi=rgb(0xfffaea);u.refl=rgb(0xe8a94a);
 if(k<2.){u.dark=rgb(0xcb9a40);u.mid=rgb(0xf4cc6e);u.light=rgb(0xfde8ae);} else if(k<4.){u.dark=rgb(0xa35c18);u.mid=rgb(0xd48a2c);u.light=rgb(0xf0b558);} else if(k>6.5){u.deep=rgb(0x6c380e);u.dark=rgb(0xa8601c);u.mid=rgb(0xd08838);u.light=rgb(0xecb468);}
 float cr=smoothstep(.13,.02,abs(l.z+.05*sin(l.x*4.)))*smoothstep(1.,.6,abs(l.x))*step(0.,l.y),tip=smoothstep(.70,.98,abs(l.x)); u.lift=.06+(s-.5)*.16-.26*cr-.14*tip; u.gloss=.75;u.gpow=26.;u.contrast=1.12;u.detail=1.;u.reflA=.5;u.len=.12;u.fine=1.;}
`
const pencils = ['#fffaea', '#fdeecb', '#f9dc9c', '#f4c868', '#ecb048', '#dc962e', '#c47c22', '#a8621a', '#874a14', '#66360f', '#452409', '#f3dcb4', '#e2bf8a', '#cda267', '#b6874c', '#9a6d38', '#7c5429', '#5e3c1c', '#432811', '#2c1a0c', '#c0977a', '#8d7355']
const jute = { color: ['#6b4520', '#8a5e30', '#553416'], w: 1.9, search: 1.3, press: 0.65 }, seed = { color: ['#8a4e14', '#6e3a0e', '#a8661e'], w: 1.4, search: 0, press: 0.55 }
const edges = { 4: { color: ['#7c5429'], w: 1.2, search: 0, press: 0.4 }, 1: jute, 2: { ...jute, search: 1.5 } }; for (let i = 10; i < 18; i++) edges[i] = seed
export default {
  aspect: 0.98, seed: 6,
  camera: { eye: [0, 8.8, 12.8], at: [0.2, 0.92, 0.12], fov: 17.4 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.1], step: 0.8,
  shapes: shapes({ cell: 0.1, grain: 0.073, thread: 0.047, spill: [1.08, 0.98], stray: 0.95, threads: 6 }),
  pencils, edges, voice: { amount: 0.7, hide: 0.45 },
  ground: { cast: 0.24, reach: 0.4, amount: 0.92, tint: ['#c08a48', '#a87434', '#d8a860'], tintShare: 0.26 },
}
// for buttons: the sack alone, with coarser cloth and bigger grain so both still show
export const small = {
  aspect: 1, seed: 6,
  camera: { eye: [0, 9.4, 12.4], at: [-0.03, 1.12, 0.0], fov: 11.3 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.1], step: 0.75,
  shapes: shapes({ cell: 0.155, grain: 0.112, thread: 0.06, spill: [40, 40], stray: 0, threads: 0 }).replace('u.contrast=1.22', 'u.contrast=1.34').replace('u.lift=.12-.36*gap', 'u.lift=.15-.34*gap').replace('-.150*pow(', '-.230*pow(').replace('-.10*smoothstep(.62,1.,y1)', '-.20*smoothstep(.58,.9,y1)'),
  pencils, edges: { ...edges, 1: { ...jute, search: 0.5 }, 2: { ...jute, search: 0.5 } }, voice: { amount: 0.5, hide: 0.4 }, ground: { cast: 0.05, amount: 0.3, reach: 0.5, tint: ['#c08a48'] },
}
