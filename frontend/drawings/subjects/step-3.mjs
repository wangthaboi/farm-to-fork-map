// STEP 3, RECEIVE: a small goods truck from the front quarter, deep green cab, wooden bed with jute sacks and a crate of vegetables.
export default {
  aspect: 0.573, trim: false, seed: 12,
  camera: { eye: [0, 8.6, 13.8], at: [0, 0.72, 0], fov: 21 },
  light: [-0.46, 1, 0.56], shadowLight: [-0.3, 1, -0.05],
  step: 0.8,
  shapes: /* glsl */ `
// the truck's own space: front at -x, near side at +z
const float SC=1.02,ROT=.54;
vec3 loc(vec3 p){return ry(p-vec3(.0,0.,-.05),ROT)/SC;}
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
const vec2 WN=vec2(-.94,.341),WT=vec2(.341,.94),W0=vec2(-1.86,1.06); // wind screen: its normal, its way up, its foot
float screenW(vec3 l){return rect(vec2(l.z,dot(l.xy-W0,WT)-.375),vec2(.60-.03*l.y,.245),.09);}
float sideW(vec3 l){float a=rect(l.xy-vec2(-1.12,1.41),vec2(.40,.205),.07);return smax(a,dot(l.xy-W0,WN)+.15,.05);}
float cab(vec3 l,out float id){
 vec3 q=l-vec3(-1.24,1.07,0.); q.z*=1.+.10*max(q.y,0.)+.02*sin(q.y*3.); float d=sdBox(q,vec3(.63,.73-.03*q.z*q.z,.74),.13);
 float wp=dot(l.xy-W0,WN); d=smax(d,wp,.09); float nose=sdBox(l-vec3(-1.84,.80,0.),vec3(.17,.26,.69),.11); d=smin(d,nose,.10);
 id=1.; if(wp>-.12&&l.y>1.05){float w=screenW(l); d+=.022*smoothstep(.01,-.012,w); if(w<0.)id=2.;} else if(abs(l.z)>.5){float w=sideW(l); d+=.022*smoothstep(.01,-.012,w); if(w<0.)id=2.;}
 if(l.x<-1.9){float g=rect(vec2(l.z,l.y-.79),vec2(.33,.115),.04); d+=.03*smoothstep(.008,-.012,g); if(g<0.)id=4.;}
 float arch=max(length(l.xy-vec2(-1.22,.37))-.455,.38-abs(l.z)); if(-arch>d-.004)id=9.; d=smax(d,-arch,.025); return d;}
// a jute sack standing on the bed, tied at the neck
const vec4 SK[5]=vec4[5](vec4(-.16,1.13,.33,.05),vec4(-.12,1.17,-.36,-.10),vec4(.58,1.15,.30,-.09),vec4(.60,1.16,-.37,.12),vec4(1.33,1.12,-.36,.07));
vec3 inSack(vec3 l,int i){vec3 q=l-SK[i].xyz;q=ry(q,float(i)*1.7);return rz(rx(q,SK[i].w*1.4),SK[i].w);}
float sack(vec3 q,float k){float a=atan(q.z,q.x),r=length(q.xz); float neck=smoothstep(.16,.44,q.y); float fold=(.014*sin(a*9.+k)+.012*sin(a*5.+k*2.))*neck;
 float b=sdBox(q-vec3(0.,-.03,0.),vec3(.35,.42,.32),.235)-.012*sin(q.y*9.+a*2.+k); float d=smin(b,sdCone(q,vec3(0.,.33,0.),vec3(.01,.47,0.),.17,.062),.10)+fold; float tuft=sdCone(q,vec3(.01,.47,0.),vec3(.03,.60,.01),.05,.105)+.022*sin(a*7.+k)*smoothstep(.47,.6,q.y); tuft=max(tuft,q.y-.60-.02*sin(a*4.+k)); return min(d,tuft)*.85;}
const vec3 CR=vec3(1.30,1.19,.30);
vec2 map(vec3 p){
 vec3 l=loc(p); vec2 r=vec2(9.,0.); float far=sdBox(l-vec3(0.,.95,0.),vec3(2.15,1.0,.95),.1); if(far>.45)return vec2(far*SC-.1,0.);
 float id,d=cab(l,id); r=vec2(d,id); vec3 m=vec3(l.xy,abs(l.z));
 // lamps, bumper, mirrors
 vec3 h=m-vec3(-2.01,.79,.50); float lr=length(h.yz); float ring=max(abs(lr-.128)-.018,abs(h.x)-.045)-.008,glass=max(lr-.118,-h.x-.035-.05*(1.-lr*lr*60.)); glass=max(glass,h.x-.04); r=U(r,vec2(ring,3.)); r=U(r,vec2(glass*.9,5.));
 r=U(r,vec2(sdBox(m-vec3(-1.99,.99,.55),vec3(.035,.035,.075),.03),6.));
 vec3 bq=l-vec3(-2.03+.10*l.z*l.z,.475,0.); r=U(r,vec2(sdBox(bq,vec3(.055,.085,.80),.045)*.9,3.));
 float arm=sdCaps(m,vec3(-1.74,1.22,.70),vec3(-1.86,1.27,.93),.014); arm=min(arm,sdCaps(m,vec3(-1.62,1.55,.68),vec3(-1.86,1.50,.93),.012)); float mir=sdBox(ry(m-vec3(-1.87,1.385,.95),.25),vec3(.026,.155,.085),.025); r=U(r,vec2(min(arm,mir),7.));
 // frame and wheels
 r=U(r,vec2(sdBox(l-vec3(0.05,.52,0.),vec3(1.75,.10,.42),.02),9.)); r=U(r,vec2(sdBox(m-vec3(-.02,.47,.55),vec3(.30,.13,.14),.05),9.4));
 vec3 w=m; w.x=l.x<-.1?l.x+1.22:l.x-1.12; w.y-=.37; w.z-=.60; float wr=length(w.xy); float ty=length(max(vec2(wr-.29,abs(w.z)-.075),0.))-.078; ty=max(ty,-max(wr-.235,.035-w.z)); r=U(r,vec2(ty,10.));
 float hb=max(wr-.232,w.z-.075+.10*smoothstep(.10,.20,wr)*smoothstep(.235,.20,wr)); hb=min(hb,max(wr-.075,w.z-.115)-.008); r=U(r,vec2(hb*.8,11.));
 r=U(r,vec2(sdBox(l-vec3(1.12,.755,.0),vec3(.42,.02,.75),.01),9.2));
 // bed: floor, boards, posts
 vec3 b=l-vec3(.66,.98,0.); float ring2=abs(rect(b.xz,vec2(1.26,.765),.05))-.026; float pl=(b.y+.27)/.18; float gap=abs(fract(pl)-.5); float bo=max(ring2+.012*smoothstep(.43,.5,gap),abs(b.y)-.268); float fl=sdBox(b-vec3(0.,-.25,0.),vec3(1.26,.05,.77),.02);
 bool out1=abs(b.z)-.765>abs(b.x)-1.26; r=U(r,vec2(min(bo,fl)*.9,out1?(b.z>.7650?12.:13.):(b.x>1.26||b.x<-1.26?14.:13.)));
 r=U(r,vec2(max(sdBox(l-vec3(-.57,1.12,0.),vec3(.025,.42,.75),.02),-9.),14.4));
 vec3 s=b; s.z=abs(s.z)-.805; s.x=s.x-.62*clamp(floor(s.x/.62+.5),-2.,2.); r=U(r,vec2(sdBox(s,vec3(.036,.31,.026),.012),15.)); s=b; s.x=abs(s.x)-1.30; s.z=abs(s.z)-.42; r=U(r,vec2(sdBox(s,vec3(.026,.31,.036),.012),15.));
 // load
 float lb=sdBox(l-vec3(.62,1.35,0.),vec3(1.2,.5,.75),.1); if(lb>.25)return vec2(min(r.x,lb+.05)*SC,r.y);
 for(int i=O;i<5;i++){vec3 q=inSack(l,i); float e=length(q)-.72; if(e>.12){r=U(r,vec2(e,0.));continue;} r=U(r,vec2(sack(q,float(i)*2.3),16.+float(i)));}
 vec3 c=ry(l-CR,.12); float cw=abs(rect(c.xz,vec2(.37,.30),.02))-.018; float slat=abs(fract((c.y+.21)/.142)-.5); cw=max(cw+.03*smoothstep(.40,.44,slat),abs(c.y)-.21); vec3 cp=abs(c)-vec3(.345,0.,.275); cw=min(cw,sdBox(cp,vec3(.03,.215,.03),.006)); cw=min(cw,sdBox(c-vec3(0.,.02,0.),vec3(.35,.10,.28),.01)); r=U(r,vec2(cw*.9,21.));
 if(length(c-vec3(0.,.25,0.))<.62){for(int i=O;i<12;i++){float f=float(i); vec2 g=vec2(mod(f,4.)-1.5,floor(f/4.)-1.); vec3 v=c-vec3(g.x*.172+.03*(h11(f*3.)-.5),.215+.05*h11(f*5.+1.)+.05*(1.-abs(g.x)*.5),g.y*.185+.03*(h11(f*7.)-.5));
   if(i==5){v-=vec3(.02,.06,.02);r=U(r,vec2(length(v*vec3(1.,1.08,1.))-.185-.006*sin(atan(v.z,v.x)*5.+v.y*20.),22.));} else {float a=atan(v.z,v.x),q=length(v.xz); r=U(r,vec2(length(v*vec3(1.,1.15,1.))-.098-.004*cos(a*5.)+.02*exp(-q*q*900.)*step(0.,v.y),f<4.?23.:f<8.?24.:25.));}}}
 r.x*=SC; return r;}
float jute(vec3 q){float a=atan(q.z,q.x);vec2 g=vec2(a*26.,q.y*74.);return sin(g.x*2.)*sin(g.y)*.5+.5;}
float bump(vec3 p,float id){vec3 l=loc(p);
 if(id>15.5&&id<20.5){vec3 q=inSack(l,int(id-15.5));return .006*jute(q)+.018*vnoise(q*7.)+.012*vnoise(vec3(atan(q.z,q.x)*5.,q.y*3.,1.));}
 if((id>11.5&&id<14.8)||(id>20.5&&id<21.5))return .008*vnoise(vec3(l.x*3.+l.z*3.,l.y*42.,l.z*3.))+.004*vnoise(l*40.);
 if(id>9.5&&id<10.5){vec3 w=l;w.x=l.x<-.1?l.x+1.22:l.x-1.12;w.y-=.37;float a=atan(w.y,w.x),r=length(w.xy);return .012*step(.30,r)*smoothstep(.2,.5,abs(fract(a*7.+abs(l.z)*3.)-.5)) ;}
 return id<1.5?.004*vnoise(l*vec3(7.)):.001*vnoise(l*30.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 l=loc(p),ln=ry(n,ROT); vec3 X=ry(vec3(1,0,0),-ROT),Z=ry(vec3(0,0,1),-ROT),Y=vec3(0,1,0); float t1=vnoise(l*2.6+3.),t2=vnoise(l*9.); float low=smoothstep(.75,.35,l.y+.12*t2);
 bool side=abs(ln.z)>.6,front=ln.x<-.6; vec3 flat1=side?X:front?Z:X*.8+Z*.6;
 if(id<1.5){ // green paint, dusty below, worn at the edges
  u.deep=rgb(0x071c10);u.dark=rgb(0x0e3a22);u.mid=rgb(0x1a6239);u.light=rgb(0x33804a);u.hi=rgb(0xeef6dc);u.refl=rgb(0x3f7a48);u.gloss=1.1;u.gpow=30.;u.contrast=1.4;u.top=.81;u.lift=.0+(t1-.5)*.20+(t2-.5)*.10;u.dir=flat1+Y*(t1-.5)*.8;u.len=.6;u.fine=.6;u.reflA=.7;
  u.mid=mix(u.mid,rgb(0x2a7440),t1);u.light=mix(u.light,rgb(0x4c9654),t1*.6);
  vec3 du=rgb(0xa88a58); u.dark=mix(u.dark,du*.55,low*.6);u.mid=mix(u.mid,du*.85,low*.55);u.light=mix(u.light,du*1.1,low*.5);
  // cream belt, door seams, handle, wipers, worn spots
  float line=1.; if(side){float belt=smoothstep(.030,.020,abs(l.y-1.115)); vec3 cr=rgb(0xf0dca4); u.dark=mix(u.dark,cr*.62,belt);u.mid=mix(u.mid,cr*.9,belt);u.light=mix(u.light,cr,belt);
    float dr=abs(rect(l.xy-vec2(-1.115,1.18),vec2(.47,.50),.10)); dr=l.y<.83?min(dr,9.):dr; float s=smoothstep(.013,.005,dr); u.lift-=s*.45; float hd=rect(l.xy-vec2(-.77,1.02),vec2(.07,.018),.015); u.mid=mix(u.mid,rgb(0xc8ccc4),smoothstep(.006,-.004,hd));u.light=mix(u.light,rgb(0xf4f4ec),smoothstep(.006,-.004,hd)); u.lift-=.4*smoothstep(.014,.004,abs(hd-.008));
    u.lift-=.45*smoothstep(.020,.006,abs(sideW(l)-.012));}
  else if(l.x<-1.5&&l.y>1.0)u.lift-=.45*smoothstep(.020,.006,abs(screenW(l)-.012));
  if(front&&l.y<1.12){float band=smoothstep(.022,.012,abs(l.y-1.045)); vec3 cr=rgb(0xf0dca4);u.mid=mix(u.mid,cr*.92,band*.9);u.light=mix(u.light,cr,band*.9);u.dark=mix(u.dark,cr*.62,band*.9);}
  float ru=smoothstep(.70,.80,vnoise(l*13.)*.7+.3*vnoise(l*31.))*(.35+low); u.mid=mix(u.mid,rgb(0x9a5a2c),ru);u.light=mix(u.light,rgb(0xc08048),ru);u.dark=mix(u.dark,rgb(0x5a2e18),ru); return;}
 if(id<2.5){ // glass: sky above, dark cab inside, slanting reflections
  float s=side?l.x*1.0+l.y*.9:l.z*.9+l.y*1.3; float st=smoothstep(.35,.65,vnoise2(vec2(s*5.2+1.,1.5)));
  u.deep=rgb(0x14232a);u.dark=rgb(0x35525c);u.mid=rgb(0x6e98a2);u.light=rgb(0xb8d8da);u.hi=rgb(0xfafdf8);u.refl=rgb(0x7fa6a0);u.gloss=.7;u.gpow=30.;u.contrast=.9;u.lift=-.20+.30*st+.32*smoothstep(1.2,1.7,l.y);u.dir=normalize(flat1*.7+Y);u.len=.55;
  if(!side){vec2 sw=vec2(l.z-.30,l.y-1.16);float wh=abs(length(sw*vec2(1.,1.2))-.16);u.lift-=.28*smoothstep(.022,.010,wh)*step(1.12,l.y); float seat=rect(vec2(abs(l.z)-.30,l.y-1.22),vec2(.18,.16),.06);u.lift-=.16*smoothstep(.02,-.02,seat);
   vec2 a=vec2(l.z,dot(l.xy-W0,WT)); float wi=min(abs(a.y-.14-(a.x+.42)*.30)+step(.24,abs(a.x+.20)),abs(a.y-.14-(a.x-.12)*.30)+step(.24,abs(a.x-.34))); float k=smoothstep(.014,.006,wi); u.mid=mix(u.mid,rgb(0x1c2224),k);u.light=mix(u.light,rgb(0x2a3032),k);u.hi=mix(u.hi,rgb(0x3a4042),k);}
  return;}
 if(id<3.5||(id>6.5&&id<7.5)){ // bumper, rings, mirrors
  u.deep=rgb(0x33363a);u.dark=rgb(0x70767a);u.mid=rgb(0xb0b2ac);u.light=rgb(0xe2e0d4);u.hi=rgb(0xffffff);u.refl=rgb(0xb49a72);u.gloss=1.1;u.gpow=22.;u.contrast=1.3;u.lift=(t2-.5)*.25;u.dir=Z;u.len=.5; float ru=smoothstep(.62,.76,vnoise(l*11.));u.mid=mix(u.mid,rgb(0xa8703e),ru*.7);u.dark=mix(u.dark,rgb(0x6a3e22),ru*.7);
  if(id>6.5){u.dark=rgb(0x2a3230);u.mid=rgb(0x4e5a56);u.light=rgb(0x8c9892);u.gloss=.6;u.dir=Y;} return;}
 if(id<4.5){float b=smoothstep(.2,.5,abs(fract(l.y*21.)-.5)); u.deep=rgb(0x0e1412);u.dark=rgb(0x26302c);u.mid=rgb(0x5a645c);u.light=rgb(0xb4b8a8);u.hi=rgb(0xf4f2e4);u.lift=-.35+.55*b;u.dir=Z;u.len=.4;u.fine=1.;return;}
 if(id<5.5){vec3 h=l;h.z=abs(h.z)-.50;h.y-=.79;float q=length(h.yz);u.deep=rgb(0x6a6c62);u.dark=rgb(0xa8a894);u.mid=rgb(0xdcd8bc);u.light=rgb(0xfaf4d8);u.hi=rgb(0xffffff);u.refl=rgb(0xe8c888);u.gloss=1.6;u.gpow=30.;u.contrast=1.2;u.lift=.02-.22*smoothstep(.05,.11,q)*step(h.y,.02)+.10*sin(h.z*90.)*.5;u.dir=Y;u.len=.2;return;}
 if(id<6.5){u.deep=rgb(0x7a2c08);u.dark=rgb(0xc05a10);u.mid=rgb(0xec8c1e);u.light=rgb(0xfcbc50);u.hi=rgb(0xfff4d8);u.gloss=1.2;u.len=.15;return;}
 if(id<9.5){u.deep=rgb(0x14120f);u.dark=rgb(0x2c2822);u.mid=rgb(0x4c463a);u.light=rgb(0x7c7260);u.hi=rgb(0xc8bca0);u.refl=rgb(0x8a7450);u.gloss=.2;u.lift=-.08+(t2-.5)*.25;u.dir=flat1;u.len=.4;return;}
 if(id<10.5){vec3 w=l;w.x=l.x<-.1?l.x+1.22:l.x-1.12;w.y-=.37;float r=length(w.xy); u.deep=rgb(0x141414);u.dark=rgb(0x2b2a2a);u.mid=rgb(0x4a4846);u.light=rgb(0x7e7a74);u.hi=rgb(0xd8d2c6);u.refl=rgb(0x8c7a60);u.gloss=.25;u.gpow=10.;u.contrast=1.1;u.dir=cross(n,Z);if(abs(ln.z)>.7)u.dir=normalize(ry(vec3(-w.y,w.x,0.)/max(r,.01),-ROT));u.len=.35; float du=smoothstep(.4,.7,vnoise(l*8.))*.6; u.mid=mix(u.mid,rgb(0x8c7654),du);u.light=mix(u.light,rgb(0xb8a07a),du); u.lift=.04-.22*smoothstep(.012,.004,abs(r-.275)); return;}
 if(id<11.5){vec3 w=l;w.x=l.x<-.1?l.x+1.22:l.x-1.12;w.y-=.37;float r=length(w.xy),a=atan(w.y,w.x); u.deep=rgb(0x4a4238);u.dark=rgb(0x93866c);u.mid=rgb(0xcfc29c);u.light=rgb(0xf0e6c4);u.hi=rgb(0xfffdf0);u.refl=rgb(0xc09a64);u.gloss=.5;u.contrast=1.2;u.dir=normalize(ry(vec3(-w.y,w.x,0.)/max(r,.01),-ROT));u.len=.25; vec2 bo=vec2(abs(fract(a/(2.*PI)*6.)-.5)*2.*PI/6.*r,r-.135);u.contrast=.9;u.lift=.24+(t2-.5)*.2-.62*smoothstep(.026,.014,length(bo))-.42*smoothstep(.014,.004,abs(r-.19))-.35*smoothstep(.012,.003,abs(r-.082)); return;}
 if(id<14.8){ // boards
  float pk=floor((l.y-.71)/.18); vec3 ld=side||abs(ln.y)>.6?X:Z; float al=side||abs(ln.y)>.6?l.x:l.z; float g=vnoise(vec3(al*2.6+pk*7.,l.y*46.,pk)),b=h11(pk*3.1+1.+floor(al*.8+pk*.37));
  u.deep=rgb(0x40200e);u.dark=rgb(0x84481e);u.mid=rgb(0xbd7a3a);u.light=rgb(0xe2ac66);u.hi=rgb(0xfdeac6);u.refl=rgb(0xb88848);u.mid=mix(u.mid,rgb(0xa86630),b);u.light=mix(u.light,rgb(0xcf9250),b);u.gloss=.1;u.contrast=1.25;u.lift=.05+(g-.5)*.55+(b-.5)*.12;u.dir=ld;u.len=.8;u.fine=.7;u.detail=1.2;
  if(id<12.5){ // painted border on the top plank: little diamonds, no writing
   float y=l.y-1.16; if(abs(y)<.075){vec2 q=vec2(abs(fract(l.x*5.2)-.5)/5.2,y); float dm=q.x+abs(q.y)*.95-.058,in2=q.x+abs(q.y)*.95-.026; float wn=.45+.55*smoothstep(.25,.5,vnoise(l*19.)); vec3 c0=rgb(0xc23a24),c1=rgb(0xf4c04a),c2=rgb(0x2c7a5a); vec3 c=mix(c0,c1,smoothstep(.006,-.004,dm)); c=mix(c,c2,smoothstep(.005,-.004,in2)); c=mix(c,rgb(0xf6e8c4),smoothstep(.012,.005,abs(abs(y)-.064))); u.deep=mix(u.deep,c*.3,wn);u.dark=mix(u.dark,c*.62,wn);u.mid=mix(u.mid,c*.95,wn);u.light=mix(u.light,min(c*1.15+.05,1.),wn);u.lift*=.6;}}
  return;}
 if(id<15.5){u.deep=rgb(0x071c10);u.dark=rgb(0x10402a);u.mid=rgb(0x226a40);u.light=rgb(0x55a068);u.hi=rgb(0xeaf4dc);u.gloss=.5;u.dir=Y;u.len=.35;u.lift=(t2-.5)*.25;return;}
 if(id<20.8){vec3 q=inSack(l,int(id-15.5)); float k=h11(id*2.7),a=atan(q.z,q.x),w=jute(q); float t=vnoise(q*4.+id);
  u.deep=rgb(0x53351a);u.dark=rgb(0x95683a);u.mid=mix(rgb(0xd6aa6c),rgb(0xc69454),k);u.light=mix(rgb(0xf2d6a2),rgb(0xe6c288),k);u.hi=rgb(0xfdf0d0);u.refl=rgb(0xcf9654);u.gloss=.05;u.contrast=1.35;u.lift=.09+(w-.5)*.16+(t-.5)*.22-.10*smoothstep(.2,.5,q.y)*(.5+.5*sin(a*9.+(id-16.)*2.3));u.detail=1.1;u.dir=mod(floor(a*7.)+floor(q.y*11.),2.)<1.?Y+X*.15:cross(n,Y);u.len=.26;u.fine=.8;
  float tie=smoothstep(.030,.018,abs(q.y-.47)); u.mid=mix(u.mid,rgb(0x7a3a1c),tie);u.light=mix(u.light,rgb(0xa85c30),tie);u.dark=mix(u.dark,rgb(0x4a2010),tie); return;}
 if(id<21.5){float g=vnoise(vec3((l.x+l.z)*4.,l.y*50.,2.)); u.deep=rgb(0x5a3818);u.dark=rgb(0xa8763c);u.mid=rgb(0xdcae6c);u.light=rgb(0xf4d6a0);u.hi=rgb(0xfff4dc);u.refl=rgb(0xe0a868);u.contrast=1.2;u.lift=(g-.5)*.4;u.dir=flat1;u.len=.5;u.gloss=.05;return;}
 vec3 c=ry(l-CR,.12);
 if(id<22.5){vec3 v=c-vec3(-.066,.33,.02);float a=atan(v.z,v.x);float ve=abs(sin(a*4.+2.*vnoise(v*9.)));u.deep=rgb(0x2a4a18);u.dark=rgb(0x5a8a34);u.mid=rgb(0x9cc460);u.light=rgb(0xd4e8a0);u.hi=rgb(0xfafce4);u.refl=rgb(0xb8c870);u.gloss=.2;u.lift=.22*smoothstep(.25,.05,ve)+(vnoise(v*14.)-.5)*.3-.05;u.dir=cross(n,cross(Y,n));u.len=.25;u.fine=.9;return;}
 u.deep=rgb(0x5a0c0c);u.dark=rgb(0xa81e14);u.mid=rgb(0xdc3a22);u.light=rgb(0xf46a42);u.hi=rgb(0xfff0e0);u.refl=rgb(0xe07038);u.gloss=1.2;u.gpow=26.;u.contrast=1.25;u.top=.8;u.len=.18;u.mid=mix(u.mid,rgb(0xe8622a),vnoise(c*5.)*.7);
}`,
  pencils: ['#fffaf0', '#f4e8cc', '#e6cd9c', '#d2ab6c', '#b98a4a', '#98683a', '#734622', '#4c2a14', '#2c1a10', '#eaf2d8', '#a8d0a0', '#66b07a', '#38885a', '#22683e', '#144a2a', '#0a2a16', '#c2dcdc', '#82aab0', '#4a6c76', '#22363e', '#e4e2d8', '#aeaea6', '#74746e', '#46443f', '#262524', '#161514', '#f8c44c', '#ec8c24', '#f4704a', '#d83a24', '#a01c14', '#640e0e', '#b4d478', '#6c9c3c'],
  edges: { 1: { color: ['#0c2a18', '#184a2c', '#123620'], w: 1.9, search: 0.35 }, 2: { color: ['#14241e', '#22382e'], w: 1.6, search: 0 }, 3: { color: ['#4a4a46', '#5e5a50'], w: 1.7, search: 0.2 }, 4: { color: ['#1a221e'], w: 1.4, search: 0 }, 5: { color: ['#4e4a3c'], w: 1.4, search: 0 }, 7: { color: ['#1e2624'], w: 1.5, search: 0.1 }, 10: { color: ['#1c1a18', '#2c2824'], w: 1.8, search: 0.2 }, 11: { color: ['#3a3228'], w: 1.4, search: 0 },
    12: { with: [13, 14], color: ['#4a2610', '#6a3a1a'], w: 1.8, search: 0.2 }, 15: { color: ['#0e2e1a'], w: 1.4, search: 0 }, 16: { color: ['#5a3a1c', '#74502a'], w: 1.7, search: 0.1 }, 17: { color: ['#5a3a1c', '#74502a'], w: 1.7, search: 0.1 }, 18: { color: ['#5a3a1c', '#74502a'], w: 1.7, search: 0.1 }, 19: { color: ['#5a3a1c', '#74502a'], w: 1.7, search: 0.1 }, 20: { color: ['#5a3a1c', '#74502a'], w: 1.7, search: 0.1 }, 21: { color: ['#6a4420', '#8a5c2c'], w: 1.5, search: 0.1 }, 22: { color: ['#34561e'], w: 1.4, search: 0 }, 23: { with: [24, 25], color: ['#7a1410'], w: 1.4, search: 0 } },
  ground: { cast: 0.36, reach: 0.38, tint: ['#7a9a5a', '#b88a4a', '#c07a3c'], tintShare: 0.18 },
}
