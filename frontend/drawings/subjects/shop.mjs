// SHOP: a one-room village grocery: striped awning, open counter with baskets, sacks in front, warm light inside.
export default {
  aspect: 1.0, seed: 7,
  camera: { eye: [0, 5.0, 17], at: [0.06, 1.5, 0], fov: 17.2 },
  light: [-0.5, 1, 0.62], shadowLight: [-0.3, 1, -0.06],
  step: 0.78,
  shapes: /* glsl */ `
const float ROT=.36;
vec3 loc(vec3 p){p-=vec3(.06,0.,-.05);p.y/=1.05;return ry(p,ROT);}
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
const float SW=.2433; // one stripe
vec2 roofQ(vec3 l){vec2 a=vec2(l.y-2.90,l.z);return vec2(dot(a,vec2(.9806,.1961)),dot(a,vec2(-.1961,.9806)));}
vec2 awnQ(vec3 l){vec2 a=vec2(l.y-2.50,l.z);return vec2(dot(a,vec2(.903,.43)),dot(a,vec2(-.43,.903)));}
vec3 leafQ(vec3 l){vec3 q=vec3(abs(l.x)-1.32,l.y-1.52,l.z-.07);q.xz=rot(-.62-.12*sign(l.x))*q.xz;return q-vec3(.27,0.,0.);}
vec3 potat(vec3 q,float s){vec3 c=cell3(q*s);return c;}
vec2 map(vec3 p){
 vec3 l=loc(p); float far=sdBox(l-vec3(0.,1.65,-.35),vec3(1.98,1.75,1.9),.1); if(far>.5)return vec2(far-.1,0.);
 float wob=.008*sin(l.y*3.+l.x*2.)+.006*sin(l.x*5.+l.z*4.);
 // walls with the open front
 vec3 b=l-vec3(0.,1.66,-1.); float bx=sdBox(b,vec3(1.62,1.66,1.),.04)+wob; bx=smax(bx,dot(vec2(l.y-2.84,l.z),vec2(.9806,.1961)),.02); float op=sdBox(l-vec3(0.,1.54,-.21),vec3(1.22,.68,.50),.02); vec2 r=vec2(smax(bx,-op,.012),-op>bx-.004?3.:abs(b.x)-1.62>b.z-1.?2.:1.);
 r=U(r,vec2(max(abs(rect(l.xy-vec2(0.,1.54),vec2(1.265,.725),.02))-.045,abs(l.z-.01)-.05),23.));
 r=U(r,vec2(sdBox(l-vec3(0.,.045,-.72),vec3(1.74,.055,1.30),.03)+wob,27.));
 // tin roof
 vec2 rq=roofQ(l); float ro=max(abs(rq.x-.016*sin(l.x*34.)-.02*sin(l.x*2.+rq.y))-.016,rect(vec2(l.x,rq.y+.88),vec2(1.86,1.22),.02)+.01*sin(l.x*17.)); r=U(r,vec2(ro*.75,4.));
 // awning, scalloped edge, poles
 vec2 aq=awnQ(l); float sag=.035*sin(PI*sat(aq.y/.95))+.012*cos(l.x*2.*PI/.73); float aw=max(abs(aq.x+sag)-.012,rect(vec2(l.x,aq.y-.475),vec2(1.46,.475),.01)); r=U(r,vec2(aw*.9,6.));
 float yb=1.955-.055*abs(sin(PI*(l.x+1.46)/SW)); float va=max(max(abs(l.z-.855-.018*sin(l.x*9.+l.y*5.))-.011,abs(l.x)-1.46),max(l.y-2.115,yb-l.y)); r=U(r,vec2(va*.85,7.));
 vec3 m=vec3(abs(l.x),l.yz); r=U(r,vec2(sdCaps(m,vec3(1.42,.0,.80),vec3(1.42,2.08,.82),.030+.004*sin(l.y*14.)),28.));
 // counter
 r=U(r,vec2(sdBox(l-vec3(0.,.45,.24),vec3(1.32,.40,.25),.02)+.010*smoothstep(.44,.5,abs(fract(l.x*4.4)-.5)),9.)); r=U(r,vec2(sdBox(l-vec3(0.,.875,.27),vec3(1.40,.036,.33),.02),8.));
 // shutters
 vec3 q=leafQ(l); float lf=sdBox(q,vec3(.27,.68,.022),.01)+.008*smoothstep(.43,.5,abs(fract(q.x*7.4)-.5)); float bt=sdBox(vec3(q.x,abs(q.y)-.46,q.z-.028),vec3(.25,.045,.018),.008); r=U(r,vec2(min(lf,bt),10.));
 // inside: shelves with tins and packets, bulb, hanging strips
 if(l.z<.15&&l.y>.8&&l.y<2.3&&abs(l.x)<1.3){float ky=clamp(floor((l.y-.96)/.33),0.,3.),yy=l.y-.96-ky*.33; r=U(r,vec2(sdBox(vec3(l.x,min(yy,.33-yy)+.0,l.z+.60),vec3(1.22,.016,.12),.006),11.));
  float cx=floor(l.x/.175),h0=h11(cx*3.7+ky*11.),h1=h11(cx*7.1+ky*5.+2.); vec3 t=vec3(l.x-(cx+.5)*.175,yy-.016-(.07+.055*h0),l.z+.58); float it=h1<.55?sdCyl(t,.062,.07+.055*h0,.012):sdBox(t,vec3(.066,.07+.055*h0,.05),.01); if(h1>.93)it=.05; r=U(r,vec2(min(it,.0875-abs(t.x)+.03),it<.0875-abs(t.x)+.03?12.+mod(cx+ky,2.):0.));
  r=U(r,vec2(min(length(l-vec3(.12,1.60,-.12))-.066,sdCaps(l,vec3(.12,1.65,-.12),vec3(.12,2.3,-.12),.010)),26.)); }
 vec3 sv=l-vec3(.98,1.80,.10); sv.x-=.115*clamp(floor(sv.x/.115+.5),-1.,1.); float sc=max(abs(sv.y)-.33,abs(rect(vec2(sv.x,sv.z),vec2(.045,.008),.005))-.0); r=U(r,vec2(max(sc,abs(sv.y)-.33),25.));
 // a hand of bananas on a string
 vec3 bn=l-vec3(-.93,1.78,.14); if(length(bn+vec3(0.,.02,0.))<.4){float a=atan(bn.z,bn.x),k=floor(a/1.05+.5)*1.05; bn.xz=rot(-k)*bn.xz; vec2 g=vec2(bn.x+.055,bn.y+.02); float R=length(g)-.17; float bd=length(vec2(R,bn.z))-.036*smoothstep(.20,.06,abs(bn.y+.02)); r=U(r,vec2(max(bd,-bn.x-.0)*.8,24.));}
 // baskets on the counter
 float k=clamp(floor(l.x/.86+.5),-1.,1.); vec3 c=l-vec3(k*.86,.91,.27+.02*k); float cr=length(c.xz); if(cr<.55&&c.y<.6){float a=atan(c.z,c.x); float wi=.235+.28*c.y; float bk=max(abs(cr-wi)-.018-.008*sin(a*22.+floor(c.y*42.)*PI),abs(c.y-.09)-.09); bk=min(bk,length(vec2(cr-.292,c.y-.182))-.024-.005*sin(a*30.+c.y*60.)); r=U(r,vec2(bk*.75,14.));
  float n=k==0.?5.:11.; for(int i=O;i<11;i++){float f=float(i); if(f>=n)break; vec3 v; float rd; if(k==0.){float t=f*1.5708+.5;v=f<4.?vec3(cos(t)*.155,.20+.02*sin(f*3.),sin(t)*.155):vec3(.01,.315,.0);rd=.125;} else {float t=f<7.?f*.8976+k:(f-7.)*1.5708+.3; float rr=f<7.?.20:.095; v=vec3(cos(t)*rr,f<7.?.20:.285,sin(t)*rr)+.02*(h33(vec3(f,k,2.))-.5); rd=.080+.012*h11(f*3.+k);} r=U(r,vec2(length((c-v)*vec3(1.,1.08,1.))-rd,k>.5?(mod(f,2.)<.5?5.:31.):15.+mod(f,3.)+(k+1.)*3.));}}
 // sacks and a basket on the ground
 for(int i=O;i<3;i++){vec3 g=l-(i==0?vec3(-1.02,.10,.86):i==1?vec3(-.42,.10,.92):vec3(.86,.10,.88)); float e=length(g-vec3(0.,.3,0.))-.52; if(e>.15){r=U(r,vec2(e,0.));continue;} float h=i==1?.40:.52,rr=i==1?.24:.25; if(i==2){h=.34;rr=.27;} float a=atan(g.z,g.x),cr2=length(g.xz); float bul=rr*(1.+.16*sin(PI*sat(g.y/h)))+.012*sin(a*5.+float(i)*2.+g.y*6.)+.010*sin(a*3.+g.y*11.); float sk=smax(cr2-bul,abs(g.y-h*.5)-h*.5,.07); sk=smax(sk,-max(cr2-bul+.035,h-.09-g.y),.02); sk=min(sk,length(vec2(cr2-rr*1.02,g.y-h+.01))-.036-.006*sin(a*7.)); r=U(r,vec2(sk*.85,i==2?29.:21.));
  float dm=length(vec3(g.x,(g.y-h+.08)*1.25,g.z))-rr*.96; vec3 ce=cell3(g*(i==1?22.:8.5)+float(i)*3.); dm+=i==1?-.012*(1.-ce.x):-.05*sqrt(max(0.,1.-ce.x*ce.x*1.6))+.02; r=U(r,vec2(dm*.7,i==0?22.:i==1?22.5:30.));}
 return r;}
float grain(vec3 l){return vnoise(vec3(l.x*30.,l.y*2.2,l.z*30.))*.6+.4*vnoise(vec3(l.x*70.,l.y*5.,l.z*70.));}
float bump(vec3 p,float id){vec3 l=loc(p); if(id<2.5||(id>26.5&&id<27.5))return .012*fbm(l*5.)+.006*vnoise(l*30.); if(id>7.5&&id<10.5)return .006*grain(id<8.5?l.yxz:l); if(id>20.5&&id<21.5)return .016*vnoise(l*7.)+.010*vnoise(vec3(l.x*16.,l.y*4.,l.z*16.))+.003*sin(l.y*150.)*sin(l.x*150.); return .002*vnoise(l*30.);}
void set(inout Surf u,int a,int b,int c,int d,int e,int f){u.deep=rgb(a);u.dark=rgb(b);u.mid=rgb(c);u.light=rgb(d);u.hi=rgb(e);u.refl=rgb(f);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 l=loc(p),ln=ry(n,ROT); vec3 X=ry(vec3(1,0,0),-ROT),Y=vec3(0,1,0),Z=ry(vec3(0,0,1),-ROT); float t=vnoise(l*2.1+3.),t2=vnoise(l*8.),t3=vnoise(l*19.); u.gloss=.06;u.len=.5;u.fine=.6; bool side=abs(ln.x)>.7;
 float glow=exp(-length(l-vec3(.12,1.55,-.2))*1.25);
 if(id<2.5||(id>26.5&&id<27.5)){ // limewashed plaster, a red-earth band at the foot, rain streaks, bare brick where it fell off
  set(u,0x6e4f2c,0xb69058,0xe6cb92,0xf8e9c2,0xfffcf0,0xd9b67a); u.mid=mix(u.mid,rgb(0xd9b878),t);u.light=mix(u.light,rgb(0xf2dca8),t2*.7); u.contrast=1.2;u.lift=.0+(t-.5)*.16+(t3-.5)*.10;u.dir=(side?Z:X)*(.4+t2)+Y*(1.2-t);u.reflA=.4;u.len=.36;if(!side&&id<1.5){u.lift+=.13;u.dir=X*(1.2-t2)+Y*(t-.5);}
  float al=side?l.z:l.x; float st=smoothstep(.52,.8,vnoise(vec3(al*9.,l.y*.8,4.)))*smoothstep(1.2,2.8,l.y); u.lift-=st*.20;u.mid=mix(u.mid,rgb(0xb49a72),st*.6);
  float band=smoothstep(.62,.59,l.y+.03*sin(al*4.)+.02*t3); if(id>2.6)band=1.; u.deep=mix(u.deep,rgb(0x3e160c),band);u.dark=mix(u.dark,rgb(0x7e3820),band);u.mid=mix(u.mid,rgb(0xb0603c),band);u.light=mix(u.light,rgb(0xd49068),band); if(id>2.6){u.dark=rgb(0x6e5a44);u.mid=rgb(0xa8917a);u.light=rgb(0xd6c4a8);u.dir=X;}
  float pe=smoothstep(.61,.645,vnoise(l*1.9+8.)*.75+.25*vnoise(l*9.)); if(id<2.6&&pe>0.&&l.y<2.5){vec2 bq=vec2(al/.21+.5*mod(floor(l.y/.085),2.),l.y/.085); vec2 bf=abs(fract(bq)-.5); float mo=max(smoothstep(.42,.47,bf.x),smoothstep(.36,.44,bf.y)); float hb=h21(floor(bq)); vec3 br=mix(rgb(0xa4543a),rgb(0xc07a58),hb); br=mix(br,rgb(0xd8c09a),mo*.8); u.dark=mix(u.dark,br*.6,pe);u.mid=mix(u.mid,br,pe);u.light=mix(u.light,min(br*1.2,1.),pe); u.lift-=.22*smoothstep(.0,.5,pe)*smoothstep(1.,.5,pe);}
  if(id>1.5&&id<2.5&&l.x>0.){ // shuttered window in the side wall
   vec2 w=vec2(l.z+1.02,l.y-1.62); float fr=rect(w,vec2(.36,.44),.02),pa=rect(w,vec2(.29,.37),.01); if(fr<0.){set(u,0x0c2a1a,0x1f5236,0x3a7c52,0x74aa7c,0xe4f0d8,0x7a9a60); float pl=abs(fract(w.x*8.)-.5); u.lift=(vnoise(vec3(l.z*30.,l.y*3.,1.))-.5)*.35-.35*smoothstep(.44,.5,pl)*step(pa,0.)-.4*smoothstep(.02,.006,abs(pa))-.3*smoothstep(.012,.004,abs(w.x));u.dir=Y;} else u.lift-=.3*smoothstep(.03,.0,fr);}
  return;}
 if(id<3.5){set(u,0x6a2c08,0xb86414,0xf0a436,0xfdd674,0xfffbe0,0xf6bc5c);u.lift=-.10+glow*1.25+(t2-.5)*.12;u.contrast=.7;u.dir=X*.6+Y;return;}
 if((id>4.5&&id<5.5)||id>30.5){set(u,0x8a2c06,0xcc560c,0xf28a18,0xfdb43c,0xfff4dc,0xf09a48);u.gloss=.8;u.gpow=18.;u.top=.84;u.contrast=1.2;u.lift=(t3-.5)*.16;u.len=.16;return;}
 if(id<4.5){vec2 rq=roofQ(l); set(u,0x39404a,0x6e7a86,0xa9b2b6,0xdadfdc,0xffffff,0xb09a86); float ru=smoothstep(.45,.72,vnoise(vec3(l.x*3.,rq.y*1.4,2.))*.7+.3*t3); u.dark=mix(u.dark,rgb(0x74381e),ru*.85);u.mid=mix(u.mid,rgb(0xb46a3c),ru*.85);u.light=mix(u.light,rgb(0xdca070),ru*.75); u.lift=-.05+.16*sin(l.x*34.)+(t2-.5)*.16-.35*smoothstep(.03,.0,abs(fract(l.x*.8+.3)-.5)*1.2);u.gloss=.3;u.contrast=1.1;u.dir=normalize(ry(vec3(0.,-.196,.98),-ROT));u.len=.7; if(rq.y>.335)u.lift-=.12; return;}
 if(id<7.5){float s=mod(floor((l.x+1.46)/SW),2.); float fd=abs(fract((l.x+1.46)/SW)-.5); set(u,0x0b3018,0x17552e,0x2b8248,0x62b06e,0xe6f4d8,0x8abf70); if(s<.5)set(u,0x8a7c62,0xc4b698,0xece2ca,0xfbf6e6,0xfffef8,0xe2cfa0); float hem=id>6.5?smoothstep(.02,.008,abs(l.y-2.07)):0.; u.contrast=1.2;u.lift=(id<6.5?.03:-.02)+(t2-.5)*.18+(vnoise(vec3(l.x*26.,l.y*3.,l.z*3.))-.5)*.16-.22*smoothstep(.44,.5,fd)-hem*.3; u.lift-=smoothstep(.55,.8,vnoise(l*4.+9.))*.10; vec3 dn=normalize(ry(vec3(0.,-.43,.903),-ROT)); u.dir=id<6.5?dn:Y+X*.2;u.len=.6;return;}
 if(id<10.5){ float g=grain(id<8.5?l.yxz:l); if(id<9.5){float pk=floor(l.x*4.4),h=h11(pk*3.); set(u,0x3c1d0c,0x7c4420,0xb87840,0xe0ac6c,0xfdebc8,0xc88c50); u.mid=mix(u.mid,rgb(0xa4642e),h);u.lift=.02+(g-.5)*.5+(h-.5)*.12;u.dir=id<8.5?X:Y;u.len=.7;if(id<8.5)u.lift+=.12; if(id>8.5)u.lift-=.45*smoothstep(.455,.49,abs(fract(l.x*4.4)-.5));}
  else {vec3 q=leafQ(l);float h=h11(floor(q.x*7.4)*2.+3.); set(u,0x0c2a1c,0x1e553c,0x3b8460,0x7cb692,0xe8f4e0,0x90a868); float wr=smoothstep(.60,.74,vnoise(l*vec3(16.,5.,16.))); u.mid=mix(u.mid,rgb(0xa87444),wr);u.light=mix(u.light,rgb(0xd4a878),wr);u.dark=mix(u.dark,rgb(0x5c3a1e),wr); u.lift=.03+(g-.5)*.4+(h-.5)*.14-.45*smoothstep(.45,.49,abs(fract(q.x*7.4)-.5))*step(.05,abs(abs(q.y)-.46));u.dir=abs(abs(q.y)-.46)<.046?normalize(X+Z*.3):Y;u.len=.6;} return;}
 if(id<11.5){set(u,0x4a200a,0x8a4a1a,0xc4802e,0xeab860,0xfff0c0,0xe09a40);u.lift=-.1+glow*.7+(t3-.5)*.2;u.dir=X;return;}
 if(id<13.5){float ky=clamp(floor((l.y-.96)/.33),0.,3.),cx=floor(l.x/.175),h=h11(cx*5.3+ky*3.1+1.); if(h<.2)set(u,0x5a0f0a,0xa02a18,0xd8502c,0xf69058,0xfff0d0,0xf0a050); else if(h<.4)set(u,0x20401a,0x4a7a2e,0x86b048,0xc8dc80,0xfffbd8,0xf0c060); else if(h<.6)set(u,0x6a3a08,0xb87814,0xf0b42c,0xfde07a,0xfffbe0,0xf8c860); else if(h<.8)set(u,0x1c3a4a,0x3c6c80,0x78a8b0,0xc4dcc8,0xfffbe6,0xe8b870); else set(u,0x7a5a34,0xb89460,0xe8d0a0,0xfcf0cc,0xfffdf0,0xf4c880); float yy=l.y-.96-ky*.33; u.lift=-.10+glow*.75+(t3-.5)*.15-.18*smoothstep(.012,.004,abs(yy-.09))+.12*smoothstep(.03,.02,abs(yy-.05));u.gloss=.5;u.contrast=.9;u.dir=Y;u.len=.2;return;}
 if(id<14.5||(id>28.6&&id<29.5)){vec3 q=l;float a=atan(l.z,l.x); set(u,0x4a280e,0x8e5a28,0xc89450,0xeecb88,0xfff2d2,0xd89a50); float wv=sin(l.x*70.+floor(l.y*42.)*PI)*.5+.5; u.lift=.03+(wv-.5)*.40-.25*smoothstep(.36,.5,abs(fract(l.y*42.)-.5));u.dir=cross(n,Y);u.len=.2;u.fine=.9;return;}
 if(id<23.5&&id>22.7){float g=grain(l);set(u,0x34180a,0x6c3a1a,0xa0622e,0xcf9858,0xfbe6c0,0xb87a40);u.lift=(g-.5)*.4;u.dir=abs(l.x)>1.2?Y:X;u.len=.6;return;}
 if(id<17.5){set(u,0x5a0c0a,0xa81f14,0xde3e24,0xf67248,0xfff2e2,0xe87a40);u.gloss=1.1;u.gpow=22.;u.top=.82;u.contrast=1.2;u.lift=(t2-.5)*.12;u.len=.16;return;}
 if(id<20.5){set(u,0x27461a,0x54842f,0x94bf56,0xcfe496,0xfbfde4,0xb4c868);float ve=vnoise(l*vec3(26.,9.,26.));u.gloss=.25;u.lift=(ve-.5)*.42;u.contrast=1.15;u.dir=cross(n,cross(Y,n)+X*.2);u.len=.2;u.fine=.9;return;}
 if(id>20.6&&id<21.6){float w=sin(l.x*150.)*sin(l.y*150.)*.5+.5; set(u,0x55371c,0x9a6e3e,0xd2a668,0xf0d29c,0xfff3d6,0xd89c58);u.lift=.05+(w-.5)*.14+(t2-.5)*.24-.12*smoothstep(.35,.75,vnoise(vec3(l.x*14.,l.y*2.5,l.z*14.)));u.contrast=1.3;u.dir=mod(floor(l.x*17.+t2)+floor(l.y*9.+t2),2.)<1.?Y:Y*.9+cross(n,Y)*.7;u.len=.24;u.fine=.8;return;}
 if(id<22.3&&id>21.6){vec3 g=l-vec3(-1.02,.10,.86);vec3 c=cell3(g*8.5);set(u,0x4c2e12,0x8e6230,0xc89a58,0xeccb8c,0xfff2d4,0xc08a4a);u.mid=mix(u.mid,rgb(0xb8844a),c.z);u.lift=-.45*smoothstep(.10,.0,c.y-c.x)+(c.z-.5)*.2+(t3-.5)*.2;u.len=.15;return;}
 if(id<22.7&&id>22.2){set(u,0x8a7448,0xc4ac74,0xeadcb0,0xfcf6de,0xfffef4,0xe6c890);u.lift=(h31(floor(l*46.))-.5)*.35;u.len=.10;u.fine=1.;return;}
 if(id<24.5){set(u,0x6a4206,0xb07c10,0xecbc26,0xfde068,0xfffbdc,0xc8b040);u.gloss=.4;u.lift=-.02+(t3-.5)*.25-.3*smoothstep(1.66,1.60,l.y);u.dir=Y;u.len=.25;return;}
 if(id<25.5){float ky=floor((l.y-1.47)/.082),h=h11(ky*.0+floor((l.x-.92)/.115)*4.+2.); if(h<.35)set(u,0x5a1010,0xa82a20,0xe05a38,0xfa9a70,0xfff4e6,0xe89060); else if(h<.7)set(u,0x0f3a4a,0x2a7484,0x5cb0b4,0xaadcd2,0xf8fff6,0x90c0a0); else set(u,0x6a4a0c,0xb8861c,0xf2c43c,0xfde890,0xfffce8,0xe8c070); float f=abs(fract((l.y-1.47)/.082)-.5); u.lift=.04-.5*smoothstep(.42,.49,f)+.14*smoothstep(.2,.1,f);u.gloss=.7;u.dir=X;u.len=.15;u.fine=1.;return;}
 if(id<26.5){set(u,0xf0a83a,0xf8c454,0xfde08a,0xfff4c4,0xffffff,0xffe8a0);u.lift=.45;if(l.y>1.665){set(u,0x2a1c10,0x4a3018,0x6a4824,0x8a6a3c,0xc8a868,0x9a6a30);u.lift=0.;}u.len=.12;return;}
 if(id<28.5){set(u,0x4a3414,0x8a6a30,0xc4a458,0xecd694,0xfff6d8,0xb89a50);u.lift=(t3-.5)*.3-.3*smoothstep(.04,.01,abs(fract(l.y*2.6+l.x)-.5));u.dir=Y;u.len=.5;return;}
 vec3 g=l-vec3(.86,.10,.88);vec3 c=cell3(g*8.5+6.); set(u,0x48141e,0x8a3040,0xb85a60,0xe09a90,0xfff0ea,0xd08868); if(c.z>.7){u.mid=rgb(0xc87858);u.light=rgb(0xecb48c);} u.lift=-.45*smoothstep(.10,.0,c.y-c.x)+(c.z-.5)*.2;u.gloss=.6;u.len=.15;
}`,
  pencils: ['#fffaf0', '#fbeecb', '#f0d59c', '#dcb470', '#c08c4a', '#9a6632', '#74441e', '#4c2a12', '#2c180c', '#fde070', '#f8bc3c', '#e8902a', '#c0641c', '#e6f2d4', '#a4d090', '#64ac6c', '#38824a', '#1f5c34', '#103c20', '#0a2414', '#dce0de', '#a8b2b8', '#74808c', '#454c56', '#f4744a', '#dc4228', '#a82016', '#661010', '#a4d0cc', '#54929a', '#26505c', '#c06a94', '#7a2c54', '#b4d06c'],
  edges: { 1: { color: ['#7a5a34', '#94703f'], w: 1.7, search: 0.3 }, 2: { color: ['#7a5a34', '#5e4224'], w: 1.7, search: 0.3 }, 3: { color: ['#5a2a0c'], w: 1.5, search: 0 }, 4: { color: ['#3e4650', '#5a4a3e'], w: 1.8, search: 0.3 }, 6: { color: ['#12401f', '#5e5a40'], w: 1.6, search: 0.1 }, 7: { color: ['#12401f', '#5e5a40'], w: 1.6, search: 0 }, 8: { color: ['#4a2610', '#6a3a1a'], w: 1.7, search: 0 }, 9: { color: ['#4a2610', '#6a3a1a'], w: 1.6, search: 0 }, 10: { color: ['#0e3020', '#1e4a30'], w: 1.7, search: 0.1 }, 12: { color: ['#5a2a0c'], w: 1.3, search: 0, press: 0.5 }, 13: { color: ['#5a2a0c'], w: 1.3, search: 0, press: 0.5 }, 14: { color: ['#5a3414'], w: 1.5, search: 0 }, 15: { with: [16, 17], color: ['#7a1410'], w: 1.4, search: 0 }, 16: { color: ['#7a1410'], w: 1.3, search: 0 }, 5: { with: [31], color: ['#9a3c0c'], w: 1.4, search: 0 }, 31: { color: ['#9a3c0c'], w: 1.3, search: 0 }, 22: { with: [30], color: ['#5e3418'], w: 1.3, search: 0, press: 0.5 }, 18: { color: ['#34561e'], w: 1.4, search: 0 }, 19: { color: ['#34561e'], w: 1.4, search: 0 }, 21: { color: ['#5a3a1c', '#74502a'], w: 1.6, search: 0.2 }, 23: { color: ['#4a2610'], w: 1.4, search: 0 }, 24: { color: ['#8a5a10'], w: 1.4, search: 0 }, 27: { color: ['#6a4a34'], w: 1.6, search: 0.2 }, 28: { color: ['#5e4218'], w: 1.4, search: 0 }, 29: { color: ['#5a3414'], w: 1.5, search: 0.1 } },
  ground: { cast: 0.22, reach: 0.42, tint: ['#b88a4a', '#7a9a5a', '#c07a3c'], tintShare: 0.18 },
}
