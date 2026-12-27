// FARMHOUSE: a small hill house, red-brown tin roof, white walls with a red-earth foot, on green terraces with rows of crops and one tree.
export default {
  aspect: 0.9, seed: 15,
  camera: { eye: [0, 7.0, 16], at: [0.03, 1.46, 0], fov: 19.8 },
  light: [-0.5, 1, 0.6], shadowLight: [-0.3, 1, -0.06],
  step: 0.72,
  shapes: /* glsl */ `
const float ROT=.30;
vec3 loc(vec3 p){return ry(p,ROT);}
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
const float H0=.27,H1=.58,H2=.92; // the three terraces
float z2(float x){return .34+.13*sin(x*1.15+.5);} float z1(float x){return 1.05+.15*sin(x*1.05+1.);}
float rim(vec2 q){float a=atan(q.y,q.x);vec2 r=vec2(2.27,1.92)*(1.+.035*sin(a*3.+1.)+.02*sin(a*7.));float k0=length(q/r),k1=length(q/(r*r));return k0*(k0-1.)/max(k1,.01);}
const vec3 HC=vec3(.45,1.02,-.66); // foot of the house
float doorW(vec3 h){return rect(h.xy-vec2(.36,.33),vec2(.165,.33),.015);} float winW(vec3 h){return rect(h.xy-vec2(-.40,.47),vec2(.20,.17),.015);}
vec2 roofQ(vec3 h){vec2 a=vec2(h.y-1.255,abs(h.z));return vec2(a.x*.85+a.y*.527,a.y*.85-a.x*.527);}
const vec3 TR=vec3(-1.42,H2,-.72);
vec2 map(vec3 p){
 vec3 l=loc(p); float far=sdBox(l-vec3(0.,1.7,0.),vec3(2.5,1.8,1.95),.1); if(far>.5)return vec2(far-.1,0.);
 float x=l.x,wob=.018*sin(x*5.+l.z*3.)+.012*sin(x*11.+l.y*9.); float bat=.16*l.y;
 // terraces
 float e=rim(l.xz-vec2(0.,.02))+wob; float s0=smax((e+.85*l.y+.03*sin(x*3.1+l.z*2.))*.76,l.y-H0-.02*sin(x*2.),.16),s1=smax(smax(e+.20+bat,l.z-z1(x)+wob+bat,.12),l.y-H1-.015*sin(x*3.),.05),s2=smax(smax(e+.32+bat,l.z-z2(x)+wob+bat,.12),l.y-H2-.012*sin(x*2.6+l.z*3.),.05);
 float g=min(s0,min(s1,s2)); float top=g==s0?H0:g==s1?H1:H2; vec2 r=vec2(smax(g,-l.y,.03)*.92,l.y>top-.055||g==s0?(g==s0?1.:g==s1?2.:3.):4.);
 // stone steps down from the yard
 vec3 st=l-vec3(.95,0.,0.); float a1=sdBox(st-vec3(0.,.67,z2(.95)+.07),vec3(.17,.10,.10),.025),a2=sdBox(st-vec3(.03,.36,z1(.95)+.07),vec3(.17,.08,.10),.025); a1=min(a1,sdBox(st-vec3(0.,.59,z2(.95)+.17),vec3(.18,.07,.10),.025)); a2=min(a2,sdBox(st-vec3(.03,.29,z1(.95)+.17),vec3(.18,.07,.10),.025)); r=U(r,vec2(min(a1,a2)+.008*sin(x*30.),19.));
 // house
 vec3 h=l-HC; float hb=sdBox(h-vec3(-.05,.5,0.),vec3(1.4,.85,.95),.1); if(hb<.3){
  r=U(r,vec2(sdBox(h-vec3(0.,-.06,.05),vec3(1.12,.10,.74),.03)+.006*sin(x*17.),12.));
  float zz=abs(h.z); float wl=max(max(abs(h.x)-1.0,zz-.55),(h.y-.86-(.55-zz)*.62)*.85)+.006*sin(h.y*7.+x*3.)-.008; float id=abs(h.x)-1.>zz-.55?6.:5.; if(h.z>.4){float dw=doorW(h),ww=winW(h); if(dw<0.)id=9.;if(ww<0.)id=11.; wl+=.045*smoothstep(.008,-.008,min(dw,ww));} r=U(r,vec2(wl,id));
  float fr=max(min(abs(doorW(h)-.02),abs(winW(h)-.02))-.026,abs(h.z-.555)-.03); fr=max(fr,-h.y); r=U(r,vec2(fr,10.));
  vec2 rq=roofQ(h); float ro=max(max(abs(rq.x-.011*sin(x*46.)-.012*sin(x*2.3+1.))-.014,rq.y-.93),abs(h.x)-1.21-.01*sin(rq.y*9.)); r=U(r,vec2(ro*.8,h.z>0.?7.:7.4)); r=U(r,vec2(max(length(vec2(h.y-1.255,h.z))-.045,abs(h.x)-1.22),8.));
  vec3 bm=vec3(h.x,h.y-.80,h.z-.82); r=U(r,vec2(sdBox(vec3(abs(h.x)-1.02,h.y-.38,h.z-.72),vec3(.028,.40,.028),.012),22.));
  // firewood stacked at the gable
  vec3 f=h-vec3(-1.27,-.09,.16); vec2 fg=vec2(f.x,f.y-.045)/vec2(.098,.086); fg.x+=.5*mod(floor(fg.y+.5),2.); vec2 fi=floor(fg+.5); vec2 fo=(fg-fi)*vec2(.098,.086); float lg=max(length(fo)-.034-.010*h21(fi),abs(f.z+.05*h21(fi+3.))-.19); lg=max(lg,max(abs(f.x)-.23,f.y-.40-.05*sin(f.x*9.))); r=U(r,vec2(lg*.8,23.));
  // marigolds in a pot by the door
  vec3 po=h-vec3(.70,.04,.66); if(length(po)<.4){r=U(r,vec2(max(length(po.xz)-.060-.22*po.y,abs(po.y-.06)-.07),20.)); float pc=sin(po.x*62.)*sin(po.y*58.+1.)*sin(po.z*62.); r=U(r,vec2((length(po-vec3(0.,.20,0.))-.105-.02*pc)*.7,pc>-.12?21.:21.4));}
 } else r=U(r,vec2(hb-.1,0.));
 // tree
 vec3 t=l-TR; float tb=length(t-vec3(0.,1.25,0.))-1.45; if(tb<.2){
  float tr=sdCone(t,vec3(.02,-.05,0.),vec3(-.06,.75,.02),.115,.07); tr=smin(tr,sdCone(t,vec3(-.06,.72,.02),vec3(-.34,1.25,.05),.06,.035),.05); tr=smin(tr,sdCone(t,vec3(-.06,.72,.02),vec3(.22,1.30,-.02),.055,.035),.05); tr=smin(tr,length((t-vec3(.02,-.02,0.))*vec3(1.,1.8,1.))-.17,.10); tr+=.008*sin(atan(t.z,t.x)*7.+t.y*6.); r=U(r,vec2(tr*.9,13.));
  float fo=length((t-vec3(-.42,1.28,.10))*vec3(1.,1.15,1.))-.44; fo=min(fo,length((t-vec3(.24,1.36,.02))*vec3(1.,1.1,1.))-.46); fo=min(fo,length(t-vec3(-.12,1.78,-.05))-.47); fo=min(fo,length((t-vec3(-.04,1.22,.34))*vec3(1.,1.25,1.))-.36); fo=min(fo,length(t-vec3(-.58,1.60,-.12))-.30); fo=min(fo,length(t-vec3(.36,1.74,-.10))-.29);
  if(fo<.25){vec3 c=cell3(t*4.3); fo+=.17*(c.x-.42)+.15*(vnoise(t*vec3(17.,13.,17.))-.5);} r=U(r,vec2(fo*.62,14.)); } else r=U(r,vec2(tb+.05,0.));
 // crops: small bushes and cabbages on the middle terrace, young maize on the lowest
 float zf=z2(x); vec3 q; float k;
 if(l.y<1.15&&l.z>0.){ k=clamp(floor(x/.29+.5),-5.,5.); if(abs(k-3.)>.6){float cx=k*.29+.04*(h11(k+20.)-.5); q=l-vec3(cx,H1+.05,z2(cx)+.50+.03*(h11(k*3.)-.5)); float rr=.115+.02*h11(k*7.); float a=atan(q.z,q.x); float cb=length(q*vec3(1.,1.12,1.))-rr-.012*sin(a*6.+k+q.y*24.); float lv=(length(vec2(length(q.xz)-.03,(q.y+.02-.55*length(q.xz)+.0)*1.6))-.12-.020*sin(a*5.+k)); lv=max(max(length(q.xz)-.175-.02*sin(a*5.+k*2.),abs(q.y+.035-.42*length(q.xz)-.015*sin(a*5.+k*2.))-.012),-.5); r=U(r,vec2(min(cb*.85,lv*.6),k<0.?15.+mod(k+8.,2.):15.+mod(k,2.)));}
  k=clamp(floor((x+.12)/.27+.5),-5.,6.); if(abs(k-4.)>.6){float cx=k*.27-.12; q=l-vec3(cx,H1+.13,z2(cx)+.20); float bd=length(q)-.16; if(bd<.1){bd=(length(q*vec3(1.,.8,1.))-.090-.016*sin(q.x*70.+k)*sin(q.y*64.)*sin(q.z*70.+k))*.7;} r=U(r,vec2(bd,18.));}
  k=clamp(floor(x/.27+.5),-5.,5.); if(abs(k-4.)>.6){float cx=k*.27+.03*(h11(k+3.)-.5); q=l-vec3(cx,H0-.01,z1(cx)+.30+.04*(h11(k*5.)-.5)); float hh=.44+.10*h11(k*9.+2.); float bd=sdCaps(q,vec3(0.),vec3(.0,hh,0.),.13); if(bd<.12){ float d=sdCaps(q,vec3(0.),vec3(.01,hh*.8,0.),.014);
    for(int w=O;w<3;w++){float fw=float(w),y0=.07+fw*hh*.24; float a=atan(q.z,q.x)+fw*1.1+k*2.; float n=1.5708; float ai=floor(a/n+.5)*n; float rr=length(q.xz); float tt=rr*sin(a-ai),ra=rr*cos(a-ai); float L=.20-.03*fw; float yy=q.y-y0-1.5*ra+4.6*ra*ra; float wd=.034*sqrt(max(0.,1.-pow(ra/L,2.)))*smoothstep(-.02,.05,ra); d=min(d,max(max(abs(yy+abs(tt)*-.35)*.55-.006,abs(tt)-wd),ra-L)*.8);} r=U(r,vec2(d,17.)); } else r=U(r,vec2(bd,0.));}
 }
 return r;}
float bump(vec3 p,float id){vec3 l=loc(p); if(id<3.5)return .012*vnoise(l*26.)+.006*vnoise(l*60.); if(id<4.5){if(l.y<H0-.02)return .016*vnoise(l*vec3(40.,9.,40.))+.02*vnoise(l*9.); vec3 c=cell3(l*vec3(8.,11.,8.));return -.035*smoothstep(.12,.0,c.y-c.x)+.012*vnoise(l*20.);} if(id<6.5)return .008*fbm(l*8.); if(id>13.5&&id<14.5){return .034*vnoise(l*vec3(40.,24.,40.))+.014*vnoise(l*70.);} if(id>12.5&&id<13.5)return .010*vnoise(l*vec3(26.,7.,26.)); return .003*vnoise(l*30.);}
void set(inout Surf u,int a,int b,int c,int d,int e,int f){u.deep=rgb(a);u.dark=rgb(b);u.mid=rgb(c);u.light=rgb(d);u.hi=rgb(e);u.refl=rgb(f);}
void grass(inout Surf u,vec3 l,float t,float t2){set(u,0x24420f,0x4c7a24,0x80ae40,0xb6d468,0xf2f6cc,0xa0b850);u.mid=mix(u.mid,rgb(0x9cba4c),t);u.light=mix(u.light,rgb(0xd2dc80),t);u.mid=mix(u.mid,rgb(0x5e9634),smoothstep(.5,.8,t2)*.7);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 l=loc(p),ln=ry(n,ROT),h=l-HC; vec3 X=ry(vec3(1,0,0),-ROT),Y=vec3(0,1,0),Z=ry(vec3(0,0,1),-ROT); float t=vnoise(l*1.9+3.),t2=vnoise(l*7.),t3=vnoise(l*21.); u.gloss=.05;u.len=.4;u.fine=.6;
 vec3 cc=cell3(l*(id<4.5?vec3(8.,11.,8.):id<20.&&(id<13.||id>18.6)?vec3(6.,12.,6.):vec3(21.,15.,21.)));
 if(id<3.5){ grass(u,l,t,t2); u.lift=-.05+(vnoise(l*vec3(34.,10.,16.))-.5)*.38+(t-.5)*.12;u.contrast=1.1;u.dir=Y+X*(t2-.5)*1.3+Z*.3;u.len=.18;u.fine=.8;
  // bare trodden earth: yard and path, and tilled soil under the rows
  float path=0.; if(id>2.5)path=smoothstep(.30,.12,abs(l.x-.93+.10*sin(l.z*6.))+.12*t2)*step(-.1,l.z)+smoothstep(.95,.70,length((l.xz-vec2(.85,.10))*vec2(.85,2.4)))*.9; else if(id>1.5)path=max(smoothstep(.16,.08,abs(l.z-z2(l.x)-.36)-.16+.10*t2)*smoothstep(1.95,1.75,abs(l.x+.05)),smoothstep(.24,.12,abs(l.x-.93)+.1*t2)); else path=smoothstep(.12,.05,abs(l.z-z1(l.x)-.30)-.06+.10*t2)*smoothstep(1.7,1.45,abs(l.x+.1));
  path=sat(path); u.deep=mix(u.deep,rgb(0x46280f),path);u.dark=mix(u.dark,rgb(0x85562c),path);u.mid=mix(u.mid,rgb(0xb98a54),path);u.light=mix(u.light,rgb(0xe2bf8a),path);u.hi=mix(u.hi,rgb(0xfbecd0),path); if(path>.5)u.dir=X+Z*.2;
  vec4 f2=cell2(l.xz*7.); float fl=smoothstep(.12,.06,f2.x)*step(.72,f2.z)*(1.-path); u.light=mix(u.light,rgb(0xfdf0c0),fl);u.mid=mix(u.mid,rgb(0xf6d860),fl); return;}
 if(id<4.5){ // the terrace walls: earth and set stones, grass hanging over
  vec3 c=cc; set(u,0x3c2412,0x7a5230,0xae8252,0xd8b482,0xf8e6c6,0xa88a50); u.mid=mix(u.mid,mix(rgb(0x9a8a76),rgb(0xb0744a),step(.5,c.z)),.75);u.light=mix(u.light,rgb(0xd6c8b0),.4); u.lift=.03+(c.z-.5)*.24-.34*smoothstep(.10,.0,c.y-c.x)+(t3-.5)*.15;u.contrast=1.15;u.dir=X+Y*(t2-.5);u.len=.25;
  float top=l.y>H1+.02?H2:l.y>H0+.02?H1:H0; float gr=smoothstep(.13,.02,top-l.y-.16*vnoise(vec3(l.x*12.,l.z*12.,2.))+.02); if(top<H0+.01)gr=max(gr,smoothstep(.16,.24,t2)); Surf w=u; grass(w,l,t,t2); u.deep=mix(u.deep,w.deep,gr);u.dark=mix(u.dark,w.dark,gr);u.mid=mix(u.mid,w.mid,gr);u.light=mix(u.light,w.light,gr); if(gr>.5){u.dir=Y+X*(t2-.5)*.7;u.lift=-.05+(vnoise(l*vec3(30.,6.,30.))-.5)*.4;} return;}
 if(id<6.5){ // lime wash over mud plaster
  set(u,0x8e7c60,0xccbc9c,0xf0e8d4,0xfcf8ec,0xfffefa,0xe8d4a8); float al=id>5.5?h.z:h.x; u.contrast=1.1;u.lift=(id<5.5?.17:.06)+(t-.5)*.12+(t3-.5)*.08-.16*smoothstep(.55,.8,vnoise(vec3(al*11.,h.y*1.4,6.)))*smoothstep(.3,.9,h.y);u.dir=(id>5.5?Z:X)*(.3+t2)+Y*(1.1-t);u.len=.35;u.reflA=.4;
  float band=smoothstep(.225,.205,h.y+.015*sin(al*7.)+.012*t3); u.deep=mix(u.deep,rgb(0x431a0e),band);u.dark=mix(u.dark,rgb(0x8a4024),band);u.mid=mix(u.mid,rgb(0xbd6a42),band);u.light=mix(u.light,rgb(0xe09c70),band);u.hi=mix(u.hi,rgb(0xf8d8b8),band);
  float pe=smoothstep(.63,.67,vnoise(l*2.6+8.)*.75+.25*vnoise(l*11.))*(1.-band); u.dark=mix(u.dark,rgb(0x946c40),pe);u.mid=mix(u.mid,rgb(0xc89e68),pe);u.light=mix(u.light,rgb(0xe6c898),pe); return;}
 if(id<8.5){ // tin roof, red oxide paint going to rust
  vec2 rq=roofQ(h); set(u,0x3e120a,0x7c2a18,0xb04a2c,0xda8058,0xfdeadc,0xb8683c); float ru=smoothstep(.45,.75,vnoise(vec3(l.x*3.2,rq.y*2.,2.))*.7+.3*t3); u.mid=mix(u.mid,rgb(0xc4743c),ru*.8);u.light=mix(u.light,rgb(0xe8ac74),ru*.8);u.dark=mix(u.dark,rgb(0x84401c),ru*.7); float pale=smoothstep(.60,.85,vnoise(vec3(l.x*5.,rq.y*3.,8.))); u.light=mix(u.light,rgb(0xe6b8a0),pale*.6);
  u.lift=-.05+.15*sin(l.x*46.)+(t2-.5)*.16-.40*smoothstep(.022,.008,abs(rq.y-.46-.006*sin(l.x*9.)))-.25*smoothstep(.016,.006,abs(fract(l.x*1.55+.2)-.5)/1.55);u.gloss=.3;u.contrast=1.2;u.dir=normalize(ry(vec3(0.,-.527,h.z>0.?.85:-.85),-ROT));u.len=.6; if(id>7.7){u.dir=X;u.lift=.08+(t3-.5)*.2;} return;}
 if(id<9.5||(id>9.7&&id<10.5)||(id>21.8&&id<22.5)){float g=vnoise(vec3(l.x*40.,l.y*4.,l.z*40.)); set(u,0x34180a,0x6e3c1a,0xa4662f,0xd09a58,0xfbe6c0,0xb87a40);u.lift=(g-.5)*.45;u.dir=Y;u.len=.45;u.contrast=1.15; if(id<9.5){float pl=abs(fract((h.x-.36)/.11)-.5);u.lift-=.45*smoothstep(.43,.49,pl);float br=min(abs(h.y-.14),abs(h.y-.50));u.lift+=.18*smoothstep(.035,.025,br)-.3*smoothstep(.010,.002,abs(br-.034));u.lift-=.5*smoothstep(.020,.012,length(h.xy-vec2(.475,.33)));u.lift+=.10;} else if(id<10.6){set(u,0x0e2c22,0x215a48,0x3f8a70,0x84bca0,0xecf6e4,0x90a878);u.lift=(g-.5)*.3;} return;}
 if(id<11.5){ vec2 w=h.xy-vec2(-.40,.47); set(u,0x1c2c30,0x3e5c62,0x7ea4a6,0xc4dcd4,0xfcfef6,0x9ab8a8); float bar=min(abs(w.x),min(abs(abs(w.x)-.10),abs(w.y))); float b=smoothstep(.020,.012,bar); u.lift=.12+.22*smoothstep(.3,.7,vnoise2(vec2((w.x+w.y)*9.,1.)));u.deep=mix(u.deep,rgb(0x0e2c22),b);u.dark=mix(u.dark,rgb(0x2a6450),b);u.dark=mix(u.dark,rgb(0x173f32),b);u.mid=mix(u.mid,rgb(0x2a6a54),b);u.light=mix(u.light,rgb(0x4c9478),b);u.dir=Y;u.len=.25;u.gloss=.4;return;}
 if(id<12.5||(id>18.6&&id<19.5)){vec3 c=cc; set(u,0x4a3c2c,0x86745c,0xb8a68a,0xe0d2b8,0xfdf6e6,0xc0a070);u.lift=.02+(c.z-.5)*.22-.26*smoothstep(.09,.0,c.y-c.x)+(t3-.5)*.2;u.dir=X;u.len=.3;return;}
 if(id<13.5){set(u,0x2c1c10,0x5c4228,0x927048,0xc4a274,0xf4e2c2,0x8a9048);u.lift=(vnoise(l*vec3(34.,6.,34.))-.5)*.5;u.dir=Y;u.len=.45;return;}
 if(id<14.5){vec3 c=cc,cl=cell3((l-TR)*4.3); set(u,0x14300c,0x32621c,0x649a34,0xaed060,0xf4f8c8,0x90a844);u.mid=mix(u.mid,rgb(0x88a83c),c.z);u.light=mix(u.light,rgb(0xd4dc74),fract(c.z*7.));float fh=dot(l-TR-vec3(-.1,1.5,0.),normalize(vec3(-.5,.8,.35)));u.lift=.02+(c.z-.5)*.34-.40*smoothstep(.50,.78,cl.x)+.20*clamp(fh,-1.,.6);u.contrast=1.3;u.detail=.62;u.gloss=0.;u.dir=normalize(cross(n,vec3(sin(c.z*40.),cos(c.z*31.),sin(c.z*23.+1.))));u.len=.14;u.fine=.9;return;}
 if(id<16.5){set(u,0x1e4426,0x4a8048,0x88b878,0xc6e0a8,0xf8fce8,0xa4bc6c);u.lift=-.02+(vnoise(l*vec3(30.,14.,30.))-.5)*.4;u.contrast=1.25;u.gloss=.2;u.dir=cross(n,cross(Y,n)+X*.3);u.len=.16;u.fine=.9;return;}
 if(id<17.5){set(u,0x1c4410,0x3e7c1e,0x70ac34,0xb4d862,0xf4fad0,0x9cb848);u.lift=.03+(t3-.5)*.25;u.contrast=1.2;u.gloss=.2;u.dir=Y+X*(t2-.5);u.len=.22;u.fine=.9;return;}
 if(id<18.5){vec3 c=cc;set(u,0x16380f,0x346a20,0x5e9a34,0x9cca58,0xf2f8cc,0x8cac40);float re=step(.86,c.z); if(re>.5)set(u,0x6a100a,0xb0281a,0xe04a2c,0xf68a60,0xfff0e0,0xd07040); u.lift=(c.z-.5)*.3;u.len=.12;u.dir=Y+X*(c.z-.5)*2.;u.fine=.9;return;}
 if(id<20.5){set(u,0x5a2410,0x964a28,0xc87848,0xeaac78,0xfdeed8,0xc88850);u.dir=X;u.len=.2;return;}
 if(id<21.8){ if(id>21.2)set(u,0x1c4410,0x3e7c1e,0x70ac34,0xb4d862,0xf4fad0,0x9cb848); else set(u,0x8a3406,0xd06a0c,0xf6a01c,0xfecb48,0xfff6d4,0xf0b050);u.len=.10;u.fine=1.;return;}
 set(u,0x3a2010,0x744a28,0xb4804c,0xe4ba84,0xfdf0d6,0xb88a50); if(ln.z<.6){u.mid=rgb(0x7c5836);u.light=rgb(0xa88458);u.dark=rgb(0x4a3018);} u.lift=.20+(t3-.5)*.35;u.dir=ln.z>.6?Y+X*.5:Z;u.len=.15;
}`,
  pencils: ['#fffcf4', '#f4ecd8', '#e0d2b4', '#c4ae86', '#a08860', '#7a6040', '#54402a', '#34220f', '#f6fad4', '#d8e48c', '#b2d060', '#86b244', '#5e9432', '#427222', '#2c5418', '#1a380f', '#f0c49c', '#dc9468', '#c4683e', '#a4462a', '#7c2c1a', '#50180c', '#fcc440', '#ee9420', '#d8462a', '#c89050', '#96602e', '#6a3c1a', '#a8c8c4', '#5c8a86', '#2a5650', '#13302a', '#8a9448'],
  edges: { 1: { with: [2, 3, 4], color: ['#3e5a1e', '#5a4a26', '#4a6a24'], w: 1.8, search: 0.3 }, 4: { color: ['#5a4424', '#46601e'], w: 1.4, search: 0, press: 0.55 }, 5: { with: [9, 10, 11], color: ['#7a6448', '#8e7858'], w: 1.7, search: 0.2 }, 6: { color: ['#7a6448', '#8e7858'], w: 1.7, search: 0.2 }, 7: { color: ['#5a1c0e', '#74301a'], w: 1.9, search: 0.3 }, 8: { color: ['#5a1c0e'], w: 1.5, search: 0 }, 9: { color: ['#3a1c0c'], w: 1.4, search: 0 }, 10: { color: ['#12382c'], w: 1.4, search: 0 }, 13: { color: ['#3e2814', '#5a4024'], w: 1.6, search: 0.1 }, 14: { color: ['#264a14', '#3a6420'], w: 1.6, search: 0.2 }, 15: { color: ['#2c5a30'], w: 1.4, search: 0 }, 16: { color: ['#2c5a30'], w: 1.4, search: 0 }, 17: { color: ['#2c5e16'], w: 1.3, search: 0, press: 0.6 }, 18: { color: ['#264e18'], w: 1.4, search: 0 }, 19: { color: ['#5a4a38'], w: 1.5, search: 0 }, 20: { color: ['#6a2e14'], w: 1.4, search: 0 }, 22: { color: ['#3a1c0c'], w: 1.3, search: 0 }, 23: { color: ['#4a2a14'], w: 1.4, search: 0 } },
  ground: { cast: 0.24, reach: 0.42, tint: ["#7a9a4a", '#a88a4a', '#8aa85a'], tintShare: 0.24 },
}
