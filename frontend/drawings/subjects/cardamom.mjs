// LARGE CARDAMOM of the eastern Himalaya (Amomum subulatum), dried: two whole pods, one opened, loose seeds.
// POD and SKIN are shared with cardamom-cut.mjs, so both drawings show the same crop.
export const POD = /* glsl */ `
// A pod lies along its own x axis: rounded end at -x, neck and frayed tuft at +x. Half length A, half width B.
const float A=1.30,B=.775;
mat3 lay(float yaw,float pitch){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);vec3 x=vec3(a*c,d,-b*c),z=normalize(cross(x,vec3(0,1,0)));return mat3(x,cross(z,x),z);}
float crest(float n){return 1.-abs(2.*n-1.);}
// distance to the smooth barrel (r = distance from the axis)
float barrel(vec3 q,float a,float b){float u=q.x/A,t=1.-.16*u-.12*u*u*step(0.,u); float X=abs(q.x)/a,R=length(q.yz)/(b*t),k=pow(pow(X,2.5)+pow(R,2.5),.4)+1e-4;
 return (k-1.)*pow(k,1.5)/max(length(vec2(pow(X,1.5)/a,pow(R,1.5)/b)),.35);}
// how the husk is folded: x = height of the ridges (0 to 1), y = big shrunken hollows
vec2 folds(vec3 q,float k){float u=q.x/A,w=smoothstep(-1.05,.25,u),a=atan(q.z,q.y);
 a+=w*(.07*sin(q.x*6.+a*3.+k)+.035*sin(q.x*15.+a*7.)); vec2 d=vec2(cos(a),sin(a));
 float n=crest(vnoise(vec3(q.x*1.25,d*5.6)+k*5.)),m=crest(vnoise(vec3(q.x*2.2,d*11.)+k*9.)); float f=.55*pow(n,3.)+.45*pow(m,2.5);
 return vec2(f*mix(.35,1.,w),vnoise(vec3(q.x*1.5,d*1.6)+k*3.));}
float neck(vec3 q,float k){ // short ribbed neck, then a torn papery tuft: broad flat strips, some split, some curled
 vec3 t=(q-vec3(A-.12,0,0))*.8; float x=t.x,m0=max(x,0.); t.y-=.22*sin(k*4.)*m0*m0; t.z-=.25*cos(k*5.)*m0*m0; float r=length(t.yz),a=atan(t.z,t.y);
 float d=max(r-(.235-.105*smoothstep(-.15,.22,x)+.016*sin(a*9.+k+x*4.))-.35*max(-x,0.),abs(x-.06)-.32);
 float s=floor(a*7./(2.*PI)+.5),da=a-s*2.*PI/7.,h=h11(mod(s,7.)*2.3+k*3.),h2=h11(mod(s,7.)*5.1+k); float y=max(x-.14,0.);
 float R=.115+(.10+.62*h)*y-.5*h2*y*y+.010*sin(x*34.+s*3.)+.008*sin(da*40.); float w=mix(.075,.055+.03*h2,smoothstep(.1,.45,x)); float side=r*sin(da)+.02*sin(x*11.+s*2.);
 float L=.40+.20*h2+.05*sin(side*70.+s)+.03*sin(side*160.); float st=max(max(abs(r*cos(da)-R)-.009,abs(side)-w*(1.-.5*smoothstep(L-.2,L,x))),max(x-L,.05-x))*.5;
 return smin(d*.8,st,.03)*1.25;}
float husk(vec3 q,float k,out float sm){ sm=barrel(q,A,B); if(sm>.25)return sm-.12; vec2 f=folds(q,k); return (sm-.105*f.x-.09*(f.y-.5)+.035);}
float seedOne(vec3 p,float r,float n){p=rx(ry(p,n*2.1),n*1.3); p*=mix(vec3(.84),vec3(1.2),h33(vec3(n,n*1.7,3.))); vec3 q=abs(p); float d=max(max(q.x,q.y),q.z)-r*.82; d=smax(d,dot(q,vec3(.577))-r*1.1,.03); d=smax(d,dot(p,normalize(vec3(1.,.7,-.5+h11(n))))-r*.6,.025); d=smax(d,dot(p,normalize(vec3(-.8+h11(n+3.),.9,.8)))-r*.62,.025); return smax(d,length(p)-r*1.06,.04)*.82;}
// OPENED POD. cn = the way the opening faces. x = distance, y = 0 husk, 1 inner wall, 2 torn edge, 3 seeds, 4 membrane, 5 neck, z = which seed
float midline(float x){return .02+.045*sin(x*2.3+1.)+.018*sin(x*7.);}
vec3 opened(vec3 q,float k,vec3 cn){ float sm,h=husk(q,k,sm); vec3 e=cross(vec3(1,0,0),cn); float up=dot(q,cn),sd=dot(q,e),u=q.x/A;
 float lip=.035*sin(q.x*4.3+k)+.022*sin(q.x*11.+sd*4.)+.014*sin(q.x*27.); float cut=up-.10-lip-.10*sd*sd-.42*smoothstep(.45,1.05,u);
 float in0=smax(sm+.035,h+.03,.04); float shell=smax(smax(h,cut,.02),-in0,.015); vec3 r=vec3(shell*.9,max(-in0,cut)>h-.004?(cut>-in0-.004?2.:1.):0.,0.);
 if(q.x>A-.6){float t=max(neck(q,k),-sm-.025); r=vec3(smin(r.x,t,.06),t<r.x?5.:r.y,0.);}
 if(in0<.15){
  // two rows of seeds pressed together, a thin skin standing between them
  float mid=midline(q.x),sg=sd>mid?1.:-1.,nar=sqrt(max(1.-q.x*q.x/1.5,.05)); vec3 g=vec3(q.x/1.04,(up+.40)/.36,(sg*(sd-mid)-.31*nar)/.30); float m=max((length(g)-1.)*.3,in0+.02); if(m<r.x)r=vec3(m,3.,.02);
  for(int j=O;j<6;j++){float row=float(j%3),cs=row>1.5?.25:.27; float gx=(q.x+.13*row+.06*sg)/cs,ix=floor(gx)+float(j/3); float n=ix*3.1+row*17.3+sg*5.+40.; vec3 o=h33(vec3(n,k,2.))-.5;
   float cx=ix*cs-.13*row-.06*sg+cs*0.+o.x*.07; float na=sqrt(max(1.-cx*cx/1.42,0.)); if(abs(cx)>1.1)continue; float la=(row<.5?.145:row<1.5?.40:.60)*na; float hh=(row<.5?.00:row<1.5?-.02:-.13)-.16*cx*cx;
   vec3 c=vec3(cx,0,0)+cn*(hh+o.y*.09)+e*(midline(cx)+sg*(la+o.z*.05)); float ss=.150+.035*h11(n+7.); vec3 w=q-c; if(length(w)>ss*1.9){r.x=min(r.x,length(w)-ss*1.4);continue;}
   float z=smax(seedOne(w,ss,n),in0+.012,.03); if(z<r.x)r=vec3(z,3.,.1+.9*h11(n+2.));}
  float f=max(abs(sd-mid)-.010,max(up-.09+.10*q.x*q.x-.045*sin(q.x*6.+2.)-.035*sin(q.x*13.),in0+.01)); f=max(f,abs(q.x+.02)-1.0); if(f*.7<r.x)r=vec3(f*.7,4.,0.);}
 return r;}
`
export const SKIN = /* glsl */ `
float huskBump(vec3 q,float k){float a=atan(q.z,q.y); vec2 d=vec2(cos(a),sin(a)); return .016*vnoise(vec3(q.x*3.,d*22.)+k)+.010*vnoise(vec3(q.x*7.,d*44.))+.010*vnoise(q*22.)*smoothstep(-.6,.5,q.x);}
void along(inout Surf u,vec3 ax,vec3 n,float tw){vec3 d0=normalize(ax-n*dot(ax,n)); u.dir=d0*cos(tw)+cross(n,d0)*sin(tw);}
void huskSkin(inout Surf u,vec3 q,float k,vec3 ax,vec3 n){ vec2 f=folds(q,k); float a=atan(q.z,q.y); vec2 d=vec2(cos(a),sin(a)); float w=smoothstep(-.7,1.,q.x/A);
 float fib=vnoise(vec3(q.x*3.5,d*24.)+k),tone=vnoise(vec3(q.x*1.6,d*1.8)+k*3.),spot=vnoise(vec3(q.x*4.,d*5.)+k*2.);
 u.deep=rgb(0x2c1207);u.dark=rgb(0x5f2b10);u.mid=rgb(0x964c20);u.light=rgb(0xc27c3e);u.hi=rgb(0xf6dcb0);u.refl=rgb(0xb06434);
 float red=smoothstep(.45,.8,tone); u.dark=mix(u.dark,rgb(0x662013),red); u.mid=mix(u.mid,rgb(0x8a3424),red*.9); u.light=mix(u.light,rgb(0xb8623c),red*.8);
 float och=smoothstep(.45,.75,spot)*mix(.35,1.,w); u.mid=mix(u.mid,rgb(0xa8622a),och*.5); u.light=mix(u.light,rgb(0xd0944a),och*.5);
 float top=smoothstep(.18,.55,f.x); u.light=mix(u.light,rgb(0xdca45a),top*.65); u.mid=mix(u.mid,rgb(0xb07032),top*.45);
 u.top=.86;u.lift=-.12+.14*top-.16*smoothstep(.16,.02,f.x)+(fib-.5)*.36+(f.y-.5)*.15; u.gloss=.3;u.gpow=14.;u.contrast=1.15;u.detail=1.1;u.reflA=.55;u.len=.5;u.fine=.7;
 along(u,ax,n,(vnoise(q*4.)-.5)*.7);}
void tuftSkin(inout Surf u,vec3 q,vec3 ax,vec3 n){float a=atan(q.z,q.y),s=vnoise(vec3(q.x*4.,cos(a)*14.,sin(a)*14.)),x=smoothstep(A-.2,A+.35,q.x);
 u.deep=rgb(0x4a2810);u.dark=rgb(0x8a5524);u.mid=rgb(0xc08c46);u.light=rgb(0xe3bd78);u.hi=rgb(0xfbeccb);u.refl=rgb(0xc88a4a);u.gloss=.2;u.lift=(s-.5)*.5-.1*(1.-x);u.len=.32;u.fine=.8;
 u.mid=mix(rgb(0xa4662c),u.mid,x);u.light=mix(rgb(0xcf9448),u.light,x);along(u,ax,n,0.);}
void innerSkin(inout Surf u,vec3 q,vec3 ax,vec3 n){float a=atan(q.z,q.y); float s=vnoise(vec3(q.x*2.5,cos(a)*26.,sin(a)*26.));
 u.deep=rgb(0x6b3f1c);u.dark=rgb(0xa9743c);u.mid=rgb(0xd6aa6c);u.light=rgb(0xeed3a0);u.hi=rgb(0xfdf3da);u.refl=rgb(0xdca868);u.gloss=.3;u.gpow=12.;u.contrast=.95;u.lift=(s-.5)*.34;along(u,ax,n,(s-.5)*.3);u.len=.55;}
void seedSkin(inout Surf u,vec3 p,float r,float lift){float t=vnoise(p*6.);
 u.deep=rgb(0x200d07);u.dark=rgb(0x48220f);u.mid=rgb(0x7a4322);u.light=rgb(0xa96c3e);u.hi=rgb(0xf6e2c6);u.refl=rgb(0x8a4e2c);
 u.mid=mix(u.mid,rgb(0x64301c),t);u.light=mix(u.light,rgb(0xb0703c),r);u.gloss=.35+.9*smoothstep(.45,.75,vnoise(p*9.+3.));u.gpow=34.;u.contrast=1.12;u.lift=lift+.11*(r-.5);u.top=.8;u.detail=1.1;u.len=.14;u.fine=1.;u.reflA=.5;}
`
export const PENCILS = ['#fff8e8', '#fbecc8', '#f4d8a0', '#e8bd74', '#dba455', '#c98a40', '#b87030', '#a45a24', '#8f461c', '#783418', '#642414', '#4c1c0e', '#361409', '#241008', '#8c3a26', '#a85438', '#c47a50', '#d8a070', '#6e4220', '#9c6c3a', '#5a3018']
const EDGE = { color: ['#4e2410', '#6e3616', '#3a1a0c'], w: 2 }
export const small = {
  aspect: 1, seed: 6, step: 0.75,
  camera: { eye: [0, 9.6, 10.4], at: [0.2, 0.75, 0], fov: 14.6 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1],
  shapes: POD + `
vec3 loc(vec3 p){vec3 q=(p-vec3(-.12,.76,0))*lay(.62,.12);q.yz=rot(1.0)*q.yz;return q;}
vec2 map(vec3 p){vec3 q=loc(p);float sm,h=husk(q,2.,sm),e=q.x>A-.6?neck(q,2.):9.;return vec2(smin(h,e,.10),h<e?1.:2.);}
` + SKIN + `
float bump(vec3 p,float id){vec3 q=loc(p);return id>1.5?.018*vnoise(vec3(q.x*6.,q.yz*36.)):huskBump(q,2.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){vec3 q=loc(p),ax=lay(.62,.12)[0]; if(id>1.5){tuftSkin(u,q,ax,n);u.lift+=.14;return;} huskSkin(u,q,2.,ax,n);u.contrast=1.3;u.lift+=.09;}`,
  pencils: PENCILS, edges: { 1: { with: [2], ...EDGE, search: 0 } }, ground: { cast: 0, amount: 0 },
}
export default {
  aspect: 0.72, seed: 6,
  camera: { eye: [0, 9.1, 12.0], at: [0.30, 0.5, -0.02], fov: 24.6 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1],
  step: 0.75,
  shapes: POD + /* glsl */ `
struct Pod{vec3 c;mat3 m;float roll,k;};
Pod pod(int i){Pod p; if(i==0){p.c=vec3(-.35,.76,-1.85);p.m=lay(3.62,.02);p.roll=.3;p.k=1.;} else if(i==1){p.c=vec3(1.66,.74,-.50);p.m=lay(-.95,-.05);p.roll=1.1;p.k=2.;} else {p.c=vec3(-.95,.72,.95);p.m=lay(-.20,.0);p.roll=0.;p.k=3.;} return p;}
const vec3 CN=normalize(vec3(.03,.80,.60));
const vec3 LS[6]=vec3[6](vec3(1.02,.125,1.72),vec3(1.42,.12,1.32),vec3(1.36,.125,2.14),vec3(1.90,.12,1.66),vec3(.60,.12,2.30),vec3(2.30,.115,1.30));
vec2 map(vec3 p){
 vec2 r=vec2(9.,0.);
 for(int i=O;i<3;i++){Pod o=pod(i); vec3 q=(p-o.c)*o.m; float bd=length(q-vec3(.15,0,0))-1.9; if(bd>.4){r=U(r,vec2(bd,0.));continue;}
  q.yz=rot(o.roll)*q.yz; float fi=float(i)*4.;
  if(i<2){float sm,e=q.x>A-.6?neck(q,o.k):9.,h=husk(q,o.k,sm); r=U(r,vec2(smin(h,e,.10),h<e?1.+fi:2.+fi));}
  else {vec3 s=opened(q,o.k,CN); r=U(r,vec2(s.x,s.y>4.5?10.:s.y<.5?9.:s.y<1.5?11.:s.y<2.5?12.:s.y<3.5?20.+s.z*7.9:13.));}}
 for(int i=O;i<6;i++){float d=length(p-LS[i])-.2; r=U(r,vec2(d>.1?d:seedOne(p-LS[i],.15,float(i)*3.7+1.),14.+float(i)*.5));}
 return r;}
Pod near(float id){return pod(id<4.5?0:id<8.5?1:2);}
vec3 loc(vec3 p,float id){Pod o=near(id);vec3 q=(p-o.c)*o.m;q.yz=rot(o.roll)*q.yz;return q;}
` + SKIN + /* glsl */ `
float bump(vec3 p,float id){
 if(id>13.8)return .010*vnoise(p*22.)+.005*vnoise(p*60.);
 vec3 q=loc(p,id); if(id>10.5)return .012*vnoise(vec3(q.x*4.,q.yz*24.))+.004*vnoise(q*40.);
 if(mod(id,4.)>1.5)return .018*vnoise(vec3(q.x*6.,q.yz*36.));
 return huskBump(q,near(id).k);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id>13.8){bool in0=id>19.5;seedSkin(u,p,in0?sat((id-20.)/7.9):.6,in0?(id<20.5?-.25:.0):-.04);return;}
 vec3 q=loc(p,id); Pod o=near(id); vec3 ax=o.m[0];
 if(id>10.5){innerSkin(u,q,ax,n); if(id>11.5&&id<12.5){u.dark=rgb(0x7e4c22);u.mid=rgb(0xb98448);u.light=rgb(0xdcb274);u.hi=rgb(0xf4dfb2);} if(id>12.5){u.lift+=.10;u.mid=rgb(0xdcb274);}return;}
 if(mod(id,4.)>1.5){tuftSkin(u,q,ax,n);return;}
 huskSkin(u,q,o.k,ax,n);}`,
  pencils: PENCILS,
  edges: { 1: { with: [2], color: ['#4e2410', '#6e3616', '#3a1a0c'], w: 2 }, 5: { with: [6], color: ['#4e2410', '#6e3616', '#3a1a0c'], w: 2 }, 9: { with: [10, 11, 12, 13, 20, 21, 22, 23, 24, 25, 26, 27, 28], color: ['#4e2410', '#6e3616'], w: 2 }, 12: { color: ['#8a5a2c', '#6e4220'], w: 1.4, search: 0, press: 0.5 }, 13: { color: ['#7a4a24'], w: 1.4, search: 0, press: 0.5 },
    14: { with: [15, 16, 17], color: ['#2a1409', '#4a2614'], w: 1.6, search: 0.2 } },
  ground: { cast: 0.14, reach: 0.5, tint: ['#b8733a', '#a05a28', '#cf9454'], tintShare: 0.24 },
}
