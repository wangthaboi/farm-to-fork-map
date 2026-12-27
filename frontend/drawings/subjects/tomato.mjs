// TOMATO: two whole ones with their green stars, and a half cut across the middle.
import { v3 } from '../engine/light.mjs'
// c = middle, ax = where the stalk points (for the half: where the cut face looks), R = size, k = its own character
export const tomatoList = (all) => `const int NT=${all.length}; struct Tm{vec3 c,ax;float R,k;}; const Tm TM[NT]=Tm[NT](${all.map((t) => `Tm(${v3(t.c)},${v3(t.ax.map((x) => x / Math.hypot(...t.ax)))},${t.R.toFixed(3)},${t.k.toFixed(2)})`).join(',')});\n`
export const tomatoShape = /* glsl */ `
mat3 frame(vec3 a){vec3 x=normalize(cross(abs(a.y)<.97?vec3(0,1,0):vec3(0,0,1),a));return mat3(x,cross(a,x),a);}
// how deep in a groove between two lobes (uneven, no two alike)
float groove(float a,float k){float w=a+.17*sin(a*2.+k)+.11*sin(a*3.+k*2.3);float g=.5+.5*cos(w*5.+k*2.);return g*g*g*(.6+.4*sin(a+k*1.7));}
// the fruit in its own frame: stalk along z, widest radius 1
float tom(vec3 q,float k){float rr=length(q.xy),a=atan(q.y,q.x);
 float l=pow(pow(rr*(1.+.025*sin(a*2.+k)),2.35)+pow(abs(q.z)*1.19,2.35),1./2.35)-1.;
 if(q.z>-.5){float up=smoothstep(-.5,.8,q.z); l+=.20*exp(-rr*rr*12.)*step(0.,q.z)+.06*groove(a,k)*up*smoothstep(.02,.3,rr);}
 return l*.84;}
// one of the five sepals: u = along it (0 to 1), lat = across, wd = half width
void sepal(vec3 q,float k,out float u,out float lat,out float wd,out float lift){
 float rr=length(q.xy),a=atan(q.y,q.x)+k,w=2.*PI/5.,i=floor(a/w+.5); float m=mod(i+5.,5.)+k*3.1; float da=a-i*w-(h11(m)-.5)*.42;
 float L=.60+.24*h11(m+7.); u=rr*cos(da)/L; lat=rr*sin(da)-(h11(m+3.)-.5)*.5*u*u*L; wd=.084*pow(max(1.-u,0.),.85)*(1.+1.1*u)+.006*sin(u*17.+m*5.)*(1.-u);
 lift=.022+.02*u+.11*exp(-rr*rr*16.)+(.05+.50*h11(m+5.))*u*u*u+(.55-.5*u)*abs(lat)-.018*sin(u*11.+m*3.)+(h11(m+2.)-.5)*lat*2.6*u;}
float green(vec3 q,float k,float sk){float u,lat,wd,lf; sepal(q,k,u,lat,wd,lf);
 float d=max(max(abs(sk-lf)-.013,abs(lat)-wd),u-1.)*.6;
 vec3 e1=vec3(.03*sin(k),.05,.93),e2=e1+vec3(.12*sin(k*2.+1.),.19,.23);
 float s=smin(sdCone(q,vec3(0,0,.66),e1,.062,.045),sdCone(q,e1,e2,.058,.043),.02); s=max(s,dot(q-e2,normalize(e2-e1+vec3(.05,0,0))));
 return smin(d,s,.05);}
`
export const tomatoSkin = /* glsl */ `
// a window reflected in the shiny skin
float window(vec3 n,vec3 p,vec3 L,vec2 s){vec3 r=reflect(normalize(p-uEye),n),X=normalize(cross(vec3(0,1,0),L)),Y=cross(L,X);float z=dot(r,L);if(z<.1)return 0.;
 vec2 w=abs(vec2(dot(r,X),dot(r,Y))/z)-s; float d=length(max(w,0.))+min(max(w.x,w.y),0.); return smoothstep(.17,-.13,d)*(.86+.14*smoothstep(-.4,.4,dot(r,Y)/z));}
float tomBump(vec3 q,float k){return .010*vnoise(q*3.+k)+.0014*vnoise(q*26.+k)+.0007*vnoise(q*60.);}
void tomSkin(inout Surf u,vec3 q,vec3 p,vec3 n,vec3 nb,mat3 m,float k,bool half0){
 float rr=length(q.xy),a=atan(q.y,q.x); vec3 ax=m[2]; vec3 d0=normalize(cross(n,ax)+.001),d1=cross(n,d0);
 float tw=(vnoise(q*2.+k)-.5)*1.1+(vnoise(q*9.+k)-.5)*.6; tw+=.75*smoothstep(-.1,.7,q.z)*(half0?0.:1.); u.dir=d0*cos(tw)+d1*sin(tw);
 u.deep=rgb(0x5a070c);u.dark=rgb(0x9c100f);u.mid=rgb(0xd02413);u.light=rgb(0xf0521f);u.hi=rgb(0xfff3e6);u.refl=rgb(0xee6a3c);
 float v=vnoise(q*1.7+k*2.),v2=vnoise(q*3.7+k); u.light=mix(u.light,rgb(0xf5712a),smoothstep(.35,.8,v)); u.mid=mix(u.mid,rgb(0xdf3a12),smoothstep(.4,.8,v2)); u.dark=mix(u.dark,rgb(0x8c0c18),v2);
 float sp=smoothstep(.17,.05,cell3(q*21.+k).x); u.light=mix(u.light,rgb(0xf98a3c),sp*.8); u.mid=mix(u.mid,rgb(0xe8552a),sp*.7);
 u.lift=.0+.05*(vnoise(q*13.+k)-.5); u.contrast=1.25;u.detail=1.1;u.reflA=.75;u.top=.80;u.len=.55;u.fine=.45;
 if(!half0){float g=groove(a,k)*smoothstep(0.,.5,q.z); u.lift-=.12*g; float sh=smoothstep(.62,.2,rr)*step(0.,q.z); // paler, golden shoulders with rays around the stalk
  float ray=vnoise(vec3(a*7.,rr*3.,k)); u.light=mix(u.light,rgb(0xf7a23c),sh*ray); u.mid=mix(u.mid,rgb(0xe05a1a),sh*ray*.9); u.dir=normalize(mix(u.dir,m*vec3(q.xy/max(rr,.01),0.),sh));}
 float w=window(normalize(mix(n,nb,.3)),p,normalize(vec3(-.62,.95,.52)),vec2(.34,.42)); float soft=pow(sat(dot(nb,normalize(uL-normalize(p-uEye)))),9.);
 u.gpow=.02; u.gloss=.95*w+.36*soft*smoothstep(-.3,.5,vnoise(q*6.+k)-.1);}
void greenSkin(inout Surf u,vec3 q,vec3 n,mat3 m,float k){float t,lat,wd,lf; sepal(q,k,t,lat,wd,lf); float rr=length(q.xy);
 u.deep=rgb(0x18300f);u.dark=rgb(0x2f571b);u.mid=rgb(0x56892b);u.light=rgb(0x93bd4e);u.hi=rgb(0xf0f6cc);u.refl=rgb(0x9a7a34);
 float rib=smoothstep(.022,.0,abs(lat)); u.lift=.05+.16*rib+.25*(vnoise(vec3(lat*60.,t*6.,k))-.5); u.mid=mix(u.mid,rgb(0x7a9a34),smoothstep(.6,1.,t)); u.light=mix(u.light,rgb(0xbcc862),smoothstep(.5,1.,t));
 u.gloss=.35;u.gpow=12.;u.contrast=1.1;u.len=.25;u.fine=.9;u.reflA=.3;u.dir=m*vec3(q.xy/max(rr,.01),.2);
 if(rr<.34&&q.y>-.05&&q.z>.86&&length(q.xy-vec2(.09*sin(k*2.+1.),.14))<.16){u.dir=m[2];u.mid=rgb(0x6f9438);u.light=rgb(0xa9c463);} if(dot(q-vec3(.03*sin(k)+.12*sin(k*2.+1.),.24,1.16),vec3(0,.55,.8))>-.035&&rr<.4&&t<.9){u.dark=rgb(0x8a8a4c);u.mid=rgb(0xb8b878);u.light=rgb(0xdadca4);}}
`
// the cut face on a disc of radius 1: wall, chambers with gel, seeds, pale core
export const tomatoFace = /* glsl */ `
const float NL=5.;
float cutA(float i,float k){i=mod(i,NL);return (h11(i*2.71+k)-.5)*.42;}
struct Cut{float sd,r,gel,sx,sy,sr,has;vec2 pc;};
Cut cutAt(vec2 q,float k){Cut f; float w=2.*PI/NL,r=length(q),a=atan(q.y,q.x)/w,i=floor(a);
 if(a<i+cutA(i,k))i-=1.;else if(a>i+1.+cutA(i+1.,k))i+=1.;
 float a0=(i+cutA(i,k))*w,a1=(i+1.+cutA(i+1.,k))*w,m=mod(i,NL),am=(a0+a1)*.5; float wob=.05*(vnoise2(q*4.+k)-.5)+.02*(vnoise2(q*11.+k)-.5);
 float th=.036+.03*h11(m+k); float d1=dot(q,vec2(-sin(a0),cos(a0)))-th+wob,d2=-dot(q,vec2(-sin(a1),cos(a1)))-th-wob;
 float d3=.80+.035*(h11(m*1.9+k)-.5)+wob-r,d4=r-.23-.06*h11(m*5.3+k)+wob; f.sd=smin(smin(d1,d2,.16),smin(d3,d4,.05),.16)-.012; f.r=r;
 // the fleshy cushion that carries the seeds grows from the core into the chamber
 float half1=(a1-a0)*.5; vec2 u0=vec2(cos(am),sin(am)); f.pc=u0*.30; vec2 v=q-f.pc; float al=dot(v,u0),ac=dot(v,vec2(-u0.y,u0.x));
 float cu=length(vec2(al,ac*(.62/half1)))-.155-.03*sin(atan(ac,al)*4.+m*2.)-wob*.6; f.gel=min(f.sd,cu);
 // seeds: long drops around the cushion, points toward it
 float an=atan(ac,al),di=length(vec2(al,ac*(.62/half1)))-.155; vec2 g=vec2(an*2.9+m*3.,di/.155+.25); vec2 c=floor(g); f.has=0.;f.sr=0.;f.sx=9.;f.sy=9.; float best=9.;
 for(int y=O-1;y<=1;y++)for(int x=O-1;x<=1;x++){vec2 id=c+vec2(x,y); if(id.y<-.5||id.y>2.5)continue; vec2 o=h22(id+m*7.+k)*.6+.2; float h=h21(id+m*3.+k*5.); if(h<.16)continue;
  vec2 d=(g-id-o)*vec2((di+.17)/2.9,.155); d=rot((h-.5)*1.5)*d; float e=length(vec2(d.x/(.034+.004*h)*(1.+.35*sat(-d.y/.03)),d.y/.050)); if(e<best){best=e;f.sx=d.x;f.sy=d.y;f.sr=h;}}
 f.has=best; return f;}
float cutBump(vec2 q,float k){Cut f=cutAt(q,k); float in1=smoothstep(-.012,.03,f.gel); float sd0=sat(1.-f.has*f.has);
 float flesh=.006*vnoise2(q*24.)+.004*vnoise2(q*55.); float room=-.035+.010*vnoise2(q*9.)+.045*sqrt(sd0)*step(f.has,1.);
 return mix(flesh,room,in1)-.02*smoothstep(.965,1.,f.r);}
void cutSkin(inout Surf u,vec2 q,float k,vec3 ex,vec3 ey,vec3 p,vec3 nb){Cut f=cutAt(q,k); float a=atan(q.y,q.x); vec3 rad=normalize(ex*q.x+ey*q.y),tang=normalize(-ex*q.y+ey*q.x);
 float core=smoothstep(.34,.06,f.r+.10*(vnoise2(q*9.+k)-.5)); float vein=smoothstep(.62,.8,vnoise2(vec2(a*9.,f.r*4.)));
 u.deep=rgb(0x9a1610);u.dark=rgb(0xc42c1c);u.mid=rgb(0xe2523a);u.light=rgb(0xf38a6c);u.hi=rgb(0xffeee2);u.refl=rgb(0xf08a6a);
 float ring=smoothstep(.035,.0,abs(f.r-.885-.02*(vnoise2(vec2(a*5.,2.))-.5)))*smoothstep(.35,.7,vnoise2(vec2(a*13.,5.)));
 float pale=max(core*.95,max(ring*.55,vein*.35*smoothstep(.75,.4,f.r))); u.dark=mix(u.dark,rgb(0xd9805e),pale);u.mid=mix(u.mid,rgb(0xf2b094),pale);u.light=mix(u.light,rgb(0xfbdcc2),pale);
 float skin=smoothstep(.945,.985,f.r+.01*vnoise2(vec2(a*20.,1.))); u.dark=mix(u.dark,rgb(0xa0140e),skin);u.mid=mix(u.mid,rgb(0xcf2612),skin);u.light=mix(u.light,rgb(0xe84a20),skin);
 float lip=smoothstep(-.050,-.018,f.gel)*(1.-smoothstep(-.014,-.004,f.gel)); u.lift=.02+.26*(vnoise2(vec2(a*16.,f.r*9.))-.5)-.10*smoothstep(.86,.97,f.r)+.09*lip-.14*smoothstep(.55,.8,vnoise2(q*3.3+k*2.))*step(f.r,.84); u.light=mix(u.light,rgb(0xfac8a8),lip*.7);u.mid=mix(u.mid,rgb(0xef8f70),lip); u.gloss=.12;u.gpow=20.;u.detail=1.;u.contrast=.7;u.reflA=.1;u.len=.35;u.fine=.6;u.dir=f.r>.8?tang:rad;
 float in1=smoothstep(-.010,.008,f.gel); if(in1>0.){
  float edge=smoothstep(.055,.0,f.gel),gr=smoothstep(.3,.75,vnoise2(q*5.+k*3.)); vec3 g0=rgb(0x7c1c08),g1=rgb(0xb23c0c),g2=rgb(0xd96a18),g3=rgb(0xf0a43c);
  g1=mix(g1,rgb(0x8f5a10),gr*.8);g2=mix(g2,rgb(0xb8902a),gr*.8);g3=mix(g3,rgb(0xe0c65a),gr*.8);
  float l=.0-.30*edge+.20*(vnoise2(q*17.)-.5); float halo=smoothstep(1.75,1.,f.has)*step(1.,f.has); l-=.16*halo;
  vec2 qr=rot(.7)*q; float wet=smoothstep(.60,.76,.6*vnoise2(qr*vec2(15.,24.)+k)+.4*vnoise2(rot(1.9)*q*31.+3.))*smoothstep(.015,.05,f.gel); float s=step(f.has,1.);
  if(s>.5){g0=rgb(0xa8702a);g1=rgb(0xd0a04e);g2=rgb(0xeccb82);g3=rgb(0xfaeabc);l=.12-.35*smoothstep(.55,1.,f.has)+.1*(f.sr-.5);wet*=.6;}
  u.deep=mix(u.deep,g0,in1);u.dark=mix(u.dark,g1,in1);u.mid=mix(u.mid,g2,in1);u.light=mix(u.light,g3,in1);u.hi=mix(u.hi,rgb(0xfffaea),in1);u.lift=mix(u.lift,l,in1);
  u.gpow=.02;u.gloss=in1*wet*.85;u.detail=1.5;u.contrast=.85;u.len=.16;u.fine=1.;u.dir=s>.5?normalize(rad+.3*tang):normalize(tang+rad*(vnoise2(q*8.)-.5)*3.);}
}
`
const all = [{ c: [0.36, 0.88, -1.6], ax: [-0.2, 0.86, 0.42], R: 1.03, k: 1.3 }, { c: [1.5, 0.75, 0.42], ax: [0.34, 0.8, 0.34], R: 0.87, k: 4.1 }, { c: [-0.82, 0.85, 0.9], ax: [-0.1, 0.84, 0.52], R: 0.98, k: 2.6 }]
const scene = /* glsl */ `
vec2 map(vec3 p){vec2 r=vec2(9.,0.);
 for(int i=O;i<NT;i++){Tm t=TM[i]; vec3 q=p-t.c; float bd=length(q)-1.36*t.R; if(bd>.3){r=U(r,vec2(bd,0.));continue;}
  q=(q*frame(t.ax))/t.R; float fi=float(i)*4.; if(i==HALF){float s=tom(vec3(q.xy,min(q.z,0.)),t.k),f=q.z; s=q.z>0.?max(s,q.z):s; r=U(r,vec2(smax(s,f,.02)*t.R,f>s?2.+fi:1.+fi));}
  else {float s=tom(q,t.k); r=U(r,vec2(s*t.R,1.+fi)); if(q.z>.2)r=U(r,vec2(green(q,t.k,s)*t.R,2.+fi));}}
 return r;}
int which(float id){return int((id-.5)/4.);}
float bump(vec3 p,float id){int i=which(id);Tm t=TM[i];vec3 q=(p-t.c)*frame(t.ax)/t.R; bool face=mod(id,4.)>1.5;
 if(!face)return tomBump(q,t.k)*t.R; if(i==HALF)return cutBump(q.xy,t.k)*t.R; return .006*vnoise(q*40.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){int i=which(id);Tm t=TM[i];mat3 m=frame(t.ax);vec3 q=(p-t.c)*m/t.R; bool face=mod(id,4.)>1.5;
 if(!face)tomSkin(u,q,p,n,nb,m,t.k,i==HALF); else if(i==HALF)cutSkin(u,q.xy,t.k,m[0],m[1],p,nb); else greenSkin(u,q,n,m,t.k);}
`
export const pencils = ['#fffaf0', '#fdeedd', '#fbdcc0', '#f6b89a', '#f08c6c', '#f0643c', '#e84420', '#d62a14', '#bd1a10', '#9a1012', '#780a10', '#54080c', '#f58a34', '#f2ac48', '#e8c878', '#c08a2a', '#8a4a14', '#1c3410', '#35601f', '#5a8c2e', '#8fba4c', '#c4d67c', '#e8efc0']
const red = { color: ['#8a1210', '#6e0c0e', '#b02414'], w: 2 }, leaf = { color: ['#234414', '#1a3410'], w: 1.4, search: 0 }
export default {
  aspect: 0.8, seed: 4,
  camera: { eye: [0, 8.2, 13], at: [0.27, 0.8, -0.25], fov: 20.7 },
  light: [-0.4, 1, 0.38], shadowLight: [-0.24, 1, -0.1], step: 0.8,
  shapes: '#define HALF 2\n' + tomatoList(all) + tomatoShape + tomatoSkin + tomatoFace + scene,
  pencils, voice: { amount: 0.7, hide: 0.42 },
  edges: { 1: red, 2: leaf, 5: red, 6: leaf, 9: { ...red, with: [10] }, 10: { color: ['#b8280f', '#8a1210'], w: 1.6, search: 0, press: 0.5 } },
  ground: { cast: 0.24, tint: ['#d8583a', '#c8402a', '#e88a5c'] },
}
// for buttons: one tomato and its star, seen large
export const small = {
  aspect: 1, seed: 4,
  camera: { eye: [0, 8.6, 12.6], at: [0.0, 0.98, 0.0], fov: 9.6 },
  light: [-0.4, 1, 0.38], shadowLight: [-0.24, 1, -0.1], step: 0.8,
  shapes: '#define HALF 9\n' + tomatoList([{ c: [0, 0.88, 0], ax: [0.1, 0.84, 0.5], R: 1.03, k: 4.1 }]) + tomatoShape + tomatoSkin + tomatoFace + scene.replace('smax(s,f,.02)*t.R', 's*t.R'),
  pencils, voice: { amount: 0.6, hide: 0.4 }, edges: { 1: red, 2: leaf }, ground: { cast: 0.05, amount: 0.25, tint: ['#d8583a', '#c8402a'] },
}
