// TELEPHONE: an old red desk telephone, round dial, curved handset lying in its cradle.
export default {
  aspect: 0.84, seed: 5,
  camera: { eye: [0, 7.0, 13], at: [-0.1, 0.72, 0], fov: 16.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.28, 1, -0.08],
  step: 0.8,
  shapes: /* glsl */ `
const float ROT=.36;
const vec2 SN=vec2(.614,.789),ST=vec2(-.789,.614),SC0=vec2(.47,.79); // the sloping front (z,y): its normal, its way up, middle of the dial
vec3 loc(vec3 p){return ry(p,ROT);}
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
vec3 onDial(vec3 l){vec2 a=l.zy-SC0;return vec3(l.x,dot(a,ST),dot(a,SN));}
float body(vec3 l){float y=l.y; float hw=1.24-.17*smoothstep(.1,1.25,y)-.05*y; float s=dot(l.zy-vec2(1.05,.35),SN)+.035*(1.-smoothstep(0.,.8,abs(dot(l.zy-SC0,ST))));
 float d=smax(s,l.z-1.06-.05*(1.-y),.16); d=smax(d,y-1.23+.03*l.x*l.x,.14); d=smax(d,-l.z-1.0-.06*(1.-y),.18); d=smax(d,abs(l.x)-hw,.24); d=smax(d,.07-y,.05); return d+.012*smoothstep(.016,.004,abs(y-.215));}
const float A0=.96,DA=.50614; // first finger hole and the step between holes (radians)
vec2 hole(vec2 q){float a=atan(q.y,q.x)-A0;a=mod(a+.25,2.*PI)-.25;float k=clamp(floor(a/DA+.5),0.,9.);float c=A0+k*DA;return q-.39*vec2(cos(c),sin(c));}
vec3 inHand(vec3 l){vec3 h=l-vec3(.0,1.55,-.52);h.xz=rot(-.035)*h.xz;return h;}
vec2 map(vec3 p){
 vec3 l=loc(p); float far=sdBox(l-vec3(0.,.95,0.),vec3(1.75,1.05,1.15),.1); if(far>.4)return vec2(far-.1,0.);
 vec2 r=vec2(body(l)*.92,1.); vec3 m=vec3(abs(l.x),l.yz);
 vec3 f=m;f.z=abs(f.z)-.78;f.x-=.92; r=U(r,vec2(sdCyl(f-vec3(0.,.05,0.),.13,.05,.02),9.));
 // dial
 vec3 q=onDial(l); float rr=length(q.xy);
 if(rr<.9&&abs(q.z)<.4){ float w=q.z-.0; float bez=max(abs(rr-.625)-.035,abs(w-.0)-.055)-.012; r=U(r,vec2(bez,2.)); r=U(r,vec2(max(rr-.62,abs(w)-.030),3.));
  vec2 ho=hole(q.xy); float hr=length(ho); float wh=smax(max(rr-.535,abs(w-.075-.02*smoothstep(.55,.2,rr))-.014),-(hr-.084),.014); r=U(r,vec2(wh,4.));
  float cap=max(rr-.215,abs(w-.10)-.022)-.008; r=U(r,vec2(cap,5.)); float cr=length(vec2(rr-.225,w-.115))-.020; r=U(r,vec2(cr,6.));
  vec2 sd=vec2(cos(-.33),sin(-.33)); float st=sdCaps(q,vec3(sd*.69,.04),vec3(sd*.60,.155),.030); st=min(st,sdCaps(q,vec3(sd*.60,.155),vec3(sd*.40+vec2(.0,-.02),.145),.027)); r=U(r,vec2(st,6.));}
 // cradle
 vec3 c=vec3(m.x-.60,l.y-1.30,l.z+.52); float po=sdBox(vec3(c.x,c.y,abs(c.z)-.215),vec3(.085,.215,.045),.04); po=min(po,sdBox(c-vec3(0.,-.10,0.),vec3(.085,.10,.24),.04)); r=U(r,vec2(po,7.));
 // handset: an arched bar and two cups
 vec3 h=inHand(l); float yc=.19*(1.-h.x*h.x/1.1)-.02; float ba=rect(vec2(h.y-yc,h.z),vec2(.105+.035*h.x*h.x,.155+.03*h.x*h.x),.10); ba=smax(ba*.92,abs(h.x)-1.12,.08);
 vec3 e=vec3(abs(h.x)-1.13,h.y+.13,h.z); e.xy=rot(.20)*e.xy; float er=length(e.xz); float cup=smax(er-.335+.05*smoothstep(-.05,.2,e.y),abs(e.y)-.17,.09); cup=min(cup,smax(er-.355,abs(e.y+.115)-.055,.03)+.012*smoothstep(.014,.004,abs(e.y+.055))); float hs=smin(ba,cup,.16); r=U(r,vec2(hs*.9,8.));
 // springy cord from the ear cup to the side of the body
 vec3 k=l-vec3(-1.13,.74,-.56); if(length(k)<1.&&k.x<.15){float th=atan(k.y*.92,-k.x),R=length(vec2(k.x*.86,k.y*.92))-.50; float a=atan(k.z,R); float ph=th*26.-a; float dx=(mod(ph+PI,2.*PI)-PI)/26.*.5; float co=length(vec2(length(vec2(R,k.z))-.066,dx))-.024; co=max(co,k.x-.12); r=U(r,vec2(co*.75,10.));}
 return r;}
float bump(vec3 p,float id){return id<2.5||(id>6.5&&id<8.5)?.0025*vnoise(p*11.)+.0012*vnoise(p*34.):.001*vnoise(p*30.);}
void red(inout Surf u,vec3 l,vec3 p){float t=vnoise(p*2.7),t2=vnoise(p*8.);
 u.deep=rgb(0x4c0709);u.dark=rgb(0x8d1012);u.mid=rgb(0xc5221c);u.light=rgb(0xe75238);u.hi=rgb(0xfff1e6);u.refl=rgb(0xc8503a);u.gloss=1.5;u.gpow=34.;u.contrast=1.45;u.top=.80;u.reflA=.75;u.lift=-.03+(t-.5)*.16+(t2-.5)*.07;u.len=.6;u.fine=.6;u.mid=mix(u.mid,rgb(0xb51a1e),t);u.light=mix(u.light,rgb(0xf0684a),t*.5);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 l=loc(p),ln=ry(n,ROT); vec3 X=ry(vec3(1,0,0),-ROT),Y=vec3(0,1,0),Z=ry(vec3(0,0,1),-ROT); float t2=vnoise(p*9.);
 if(id<2.5||(id>6.5&&id<8.5)){ red(u,l,p); vec3 q=onDial(l);
  if(id<1.5){ if(abs(ln.x)>.65)u.dir=Y*.8+Z*.5; else if(ln.y>.93)u.dir=X; else u.dir=normalize(cross(n,X)+X*.35*(vnoise(p*3.)-.3)); u.lift-=.40*smoothstep(.016,.005,abs(l.y-.215)); float du=smoothstep(.35,.08,l.y); u.lift-=du*.10; u.lift-=.20*exp(-max(length(q.xy)-.66,0.)*14.)*step(abs(q.z),.12);
   // a tall window mirrored in the shoulder of the shell
   if(abs(ln.x)<.6&&ln.z>.3){vec2 w=vec2(l.x+.97+.12*q.y,q.y-.10); float g=rect(w,vec2(.065,.40),.05); u.lift+=.34*smoothstep(.05,-.03,g);} float wear=smoothstep(.74,.84,vnoise(p*17.)); u.lift-=wear*.14;}
  else if(id<2.5){u.lift-=.14;u.dir=normalize(cross(n,ry(vec3(0.,SN.y,SN.x),-ROT)));u.len=.35;}
  else if(id>7.5){vec3 h=inHand(l); u.dir=abs(h.x)<.85?normalize(X+n*0.):cross(n,Y); if(abs(h.x)<.8){}if(abs(h.x)<1.0){float hl=smoothstep(.055,.012,abs(h.z-.055-.02*sin(h.x*3.)-.03*h.x*h.x))*step(.2,ln.y)*smoothstep(1.,.72,abs(h.x+.05))*(.55+.45*smoothstep(.25,.6,vnoise(vec3(h.x*3.,1.,2.)))); u.lift+=hl*.62;} vec3 e=vec3(abs(h.x)-1.13,h.y+.13,h.z); e.xy=rot(.20)*e.xy; if(abs(h.x)>.75)u.lift-=.32*smoothstep(.018,.006,abs(e.y+.055));}
  else {u.dir=Y;u.len=.3;u.lift-=.05;} return;}
 if(id<3.5){vec3 q=onDial(l); u.deep=rgb(0x7a6a50);u.dark=rgb(0xb8a684);u.mid=rgb(0xe4d8b8);u.light=rgb(0xfaf2dc);u.hi=rgb(0xfffef8);u.refl=rgb(0xe0b898);u.gloss=.3;u.contrast=1.;u.lift=.06+(t2-.5)*.12;u.dir=X;u.len=.25;u.fine=.9; vec2 ho=hole(q.xy); float dot1=smoothstep(.028,.018,length(ho)); u.mid=mix(u.mid,rgb(0x9a2a20),dot1);u.light=mix(u.light,rgb(0xb03a2c),dot1);u.dark=mix(u.dark,rgb(0x6a1a14),dot1);u.hi=mix(u.hi,rgb(0xc05040),dot1); return;}
 if(id<4.5){vec3 q=onDial(l);float r=length(q.xy); u.deep=rgb(0x0c0b0d);u.dark=rgb(0x221f22);u.mid=rgb(0x403b3e);u.light=rgb(0x7a7274);u.hi=rgb(0xf4ece6);u.refl=rgb(0x7a3a34);u.gloss=.8;u.gpow=18.;u.contrast=1.1;u.lift=-.10+(t2-.5)*.16+.20*pow(.5+.5*cos((atan(q.y,q.x)-2.2)*2.),6.);u.dir=normalize(X*(-q.y)+ry(vec3(0.,ST.y,ST.x),-ROT)*q.x);u.len=.35;return;}
 if(id<5.5){vec3 q=onDial(l);u.deep=rgb(0x8a785a);u.dark=rgb(0xc6b48e);u.mid=rgb(0xeee2c2);u.light=rgb(0xfcf6e4);u.hi=rgb(0xfffefa);u.refl=rgb(0xe8c0a0);u.gloss=.25;u.lift=.05+(t2-.5)*.14;u.dir=X+Y*.4;u.len=.35;return;}
 if(id<6.5){u.deep=rgb(0x2c3036);u.dark=rgb(0x68727a);u.mid=rgb(0xa8b0b2);u.light=rgb(0xe0e4e0);u.hi=rgb(0xffffff);u.refl=rgb(0xc07a64);u.gloss=1.6;u.gpow=22.;u.contrast=1.5;u.len=.2;return;}
 if(id<9.5){u.deep=rgb(0x100e0e);u.dark=rgb(0x2a2624);u.mid=rgb(0x46403c);u.light=rgb(0x7a726a);u.hi=rgb(0xc8bcae);u.gloss=.2;u.len=.2;return;}
 red(u,l,p);u.deep=rgb(0x3a0507);u.dark=rgb(0x720d10);u.mid=rgb(0xa81a1a);u.light=rgb(0xd84634);u.gloss=1.1;u.len=.14;u.fine=1.;u.dir=cross(n,cross(X,n))+Z*.6;
}`,
  pencils: ['#fff6ee', '#fbdccb', '#f6b49c', '#f08468', '#e6583e', '#d8362a', '#c4221e', '#a81618', '#8a1014', '#6a0b10', '#4a070b', '#2c0508', '#fdf6e2', '#eadfc0', '#cdbd96', '#9c8a66', '#6a5c44', '#e6eae8', '#b0b8ba', '#74808a', '#3e444c', '#5a5052', '#3a3436', '#1e1b1d', '#0e0c0e', '#c8745c'],
  edges: { 1: { color: ['#5e0a0e', '#7a1012', '#4a070b'], w: 2.1, search: 0.4 }, 2: { color: ['#5e0a0e', '#7a1012'], w: 1.6, search: 0 }, 3: { color: ['#6a5a40'], w: 1.4, search: 0, press: 0.6 }, 4: { color: ['#141214', '#2a2426'], w: 1.6, search: 0 }, 5: { color: ['#6a5a44'], w: 1.4, search: 0, press: 0.6 }, 6: { color: ['#3a4048', '#50565c'], w: 1.4, search: 0 }, 7: { color: ['#5e0a0e', '#7a1012'], w: 1.6, search: 0 }, 8: { color: ['#5e0a0e', '#7a1012', '#4a070b'], w: 2.1, search: 0.4 }, 9: { color: ['#1a1614'], w: 1.5, search: 0 }, 10: { color: ['#4a070b', '#5e0a0e'], w: 1.4, search: 0, press: 0.6 } },
  ground: { cast: 0.28, reach: 0.5, tint: ['#c84a3a', '#b03a30', '#d87a5a'], tintShare: 0.22 },
}
