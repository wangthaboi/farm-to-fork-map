// HILL VEGETABLES: a cauliflower leads; a tomato, a carrot, an open pea pod and a green chilli lean around it.
import { v3 } from '../engine/light.mjs'
import { tomatoList, tomatoShape, tomatoSkin } from './tomato.mjs'
import { beanList, beanShape } from './bean.mjs'
const unit = (a) => a.map((x) => x / Math.hypot(...a))
export const podShape = /* glsl */ `
// an open pea pod: a thin-walled boat, with a row of round peas
float boat(vec3 q,Bn b,out float inr,out float open){float s=clamp(q.x,-b.a.z,b.a.z),r=thick(s,b),u=abs(s)/b.a.z,w=1.-smoothstep(.45,.95,u),wide=mix(1.,1.36,w);
 vec2 yz=q.yz; yz.y/=wide; float d=length(vec3(q.x-s,yz))-r; inr=d+.034; open=q.y-(r*cos(1.36*sat((.92-u)*2.2))+(.012*sin(q.x*6.)+.008*sin(q.x*15.))*sat((.88-u)*6.)+step(.92,u));
 return smax(smax(d,open,.02),-inr,.02)*.8;}
float peas(vec3 q,Bn b,out float n){float sp=b.a.w*1.36,g=q.x/sp,i0=floor(g+.5),d=9.;n=0.; for(int j=O;j<2;j++){float i=i0+(j==0?0.:sign(g-i0)); if(abs(i)>2.5)continue; float h=h11(i+21.),r=b.a.w*(.82-.085*max(abs(i)-.8,0.)-.06*h);
  float s=length((q-vec3((i+(h-.5)*.16)*sp,b.a.w*.12,.03*(h-.5)))*vec3(1.05,1.,1.))-r; if(s<d){d=s;n=i+3.;}} return d;}
void peaSkin(inout Surf u,vec3 q,vec3 T,vec3 n,vec3 nb,vec3 p){u.deep=rgb(0x2f5a14);u.dark=rgb(0x5a8f22);u.mid=rgb(0x8dbd38);u.light=rgb(0xbede62);u.hi=rgb(0xfbfee4);u.refl=rgb(0xa8cc5a);
 u.contrast=1.15;u.lift=.0;u.len=.2;u.fine=.6;u.reflA=.6;float w=window(normalize(mix(n,nb,.4)),p,normalize(vec3(-.55,1.,.45)),vec2(.20,.24));u.gpow=.02;u.gloss=.9*w;u.dir=cross(n,normalize(T+vec3(0,.6,.3)));}
void podSkin(inout Surf u,vec3 q,Bn b,vec3 T,vec3 n,bool inside){float a=atan(q.z,q.y),fib=vnoise(vec3(q.x*4.,cos(a)*13.,sin(a)*13.)); u.dir=normalize(T+cross(n,T)*(vnoise(q*6.)-.5)*.8); u.len=.45;u.fine=.6;
 if(inside){float in1,op;boat(q,b,in1,op);float lip=smoothstep(-.012,.0,in1); float s=vnoise(vec3(q.x*9.,q.yz*30.)); u.deep=rgb(0x3d6a1c);u.dark=mix(rgb(0x5d8c2c),rgb(0x86ad48),lip);u.mid=mix(rgb(0x93bb50),rgb(0xbfd87c),lip);u.light=rgb(0xe0eeb0);u.hi=rgb(0xfcfee8);u.refl=rgb(0xb4d070);u.gloss=.4;u.gpow=18.;u.contrast=.9;u.lift=mix(-.16,.10,lip)+(s-.5)*.3;return;}
 float blot=vnoise(q*vec3(3.,6.,6.)); u.deep=rgb(0x16380f);u.dark=rgb(0x32691c);u.mid=rgb(0x5c9c30);u.light=rgb(0x9ccb54);u.hi=rgb(0xf2fad4);u.refl=rgb(0x9cb850);u.gloss=.55;u.gpow=14.;u.contrast=1.15;u.lift=.0+(fib-.5)*.26+(blot-.5)*.14;u.reflA=.6;u.light=mix(u.light,rgb(0xc4de74),blot*.6);
 float e=smoothstep(.75,1.,abs(q.x/b.a.z));u.mid=mix(u.mid,rgb(0x86ae40),e);u.light=mix(u.light,rgb(0xc8dc7c),e);}
`
// the same soft noise with a much shorter program: this scene has many parts and must still compile quickly
const quick = /* glsl */ `
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 n=dot(i,vec3(1.,57.,113.))+vec4(0.,57.,113.,170.)+uSeed,m=mix(fract(sin(n)*43758.5453),fract(sin(n+1.)*43758.5453),f.x);m.xy=mix(m.xz,m.yw,f.y);return mix(m.x,m.y,f.z);}
#define vnoise(x) nz(x)
`
const cauli = { c: [-0.28, 1.12, -0.95], ax: unit([-0.12, 0.9, 0.42]) }
const crown = [-1.5, 0.33, 0.42], tip = [0.42, 0.10, 1.5]
const florets = Array.from({ length: 46 }, (_, f) => { const z = 1 - (f + 0.4 + 0.5 * Math.sin(f * 7.1)) * 0.0292, t = f * 2.39996 + 0.16 * Math.sin(f * 5.3), r = Math.sqrt(1 - z * z); return `vec4(${[r * Math.cos(t), r * Math.sin(t), z, 1 + 0.34 * Math.sin(f * 3.7 + 1)].map((x) => x.toFixed(4)).join(',')})` })
const shapes = `const vec4 FL[46]=vec4[46](${florets.join(',')});\n` + /* glsl */ `
const vec3 CC=${v3(cauli.c)},CA=${v3(cauli.ax)},K0=${v3(crown)},K1=${v3(tip)};
// ---- cauliflower, in a frame with z along its axis; the side toward us is -y
// big florets sit on a spiral, as they grow; c = nearest and second distance, and which floret
float curd(vec3 q,out vec3 c){c=vec3(1.); float l=length(q*vec3(1.,1.,1.06)),d=l-1.02; if(d>.35)return d-.2; vec3 n=q/l; float a=9.,b=9.;
 for(int i=O;i<46;i++){vec4 f=FL[i]; vec3 e=n-f.xyz; float s=dot(e,e)*f.w; if(s<a){b=a;a=s;c.z=float(i);}else if(s<b)b=s;}
 c.x=sqrt(a);c.y=sqrt(b); d-=.16*max(1.-pow(a/.085,1.35),0.)-.07; return (d-.018*vnoise(q*13.))*.58;}
vec3 knobs(vec3 q,vec3 c){return cell3(normalize(q)*(8.2+fract(c.z*.37)*1.6)+c.z*1.7);}
float leafs(vec3 q,float ly,out float m,out float lat,out float u,out float W){float r=length(q.xy),off=ly*.80+.42,a=atan(q.y,q.x)+off,w=PI*.5,i=floor(a/w+.5); m=mod(i+4.,4.)+ly*4.; float da=a-i*w-(h11(m+2.)-.5)*.22;
 float fr=.5-.5*sin(i*w-off),Ht=mix(1.05,.02,fr)+.34*(h11(m+5.)-.5); u=(q.z+1.05)/(Ht+1.05); lat=da*min(r,1.3); float v=clamp(u,0.,1.2);
 W=(.26+.52*smoothstep(0.,.55,v))*sqrt(max(1.-pow(v,5.),0.))+(.03*sin(u*19.+m*3.)+.02*sin(u*37.+m))*v; W=min(W,.86);
 float ro=1.13*(q.z<0.?sqrt(max(1.-q.z*q.z/1.5,.05)):1.)+(ly<.5?.13:.05)+mix(.16,.50,fr)*(.6+.8*h11(m+8.))*pow(v,5.)-.10*lat*lat+(.06*sin(lat*6.+u*5.+m*2.)+.035*sin(lat*15.-u*9.+m*3.))*v;
 float tk=.014+.055*exp(-lat*lat/(.004*(1.3-v)))*max(1.-v*.85,0.); return max(max(abs(r-ro)-tk,abs(lat)-W),u-1.)*.55;}
// ---- carrot: x along it from the crown, ring grooves, rounded shoulder
const vec4 LP[3]=vec4[3](vec4(.64,.15,2.26,.155),vec4(1.02,.14,2.40,.142),vec4(1.98,.15,2.02,.15)); // loose peas
vec3 inK(vec3 p){vec3 x=normalize(K1-K0),z=normalize(cross(x,vec3(0,1,0)));return (p-K0)*mat3(x,cross(z,x),z);}
float carrot(vec3 q){float L=length(K1-K0),s=clamp(q.x,0.,L),u=s/L; q.z-=.05*sin(u*5.)-.02; float r=.335*pow(max(1.-u,0.),.62)*(1.-.12*u)+.012; r*=smoothstep(-.10,.10,s+.03)*.5+.5; r+=.010*sin(u*23.+sin(u*51.))*(1.-u);
 return (length(vec3((q.x-s)*1.3,q.yz))-r)*.85;}
vec2 tops(vec3 q){vec2 r=vec2(9.,8.); // cut stems and feathery leaves behind the crown
 for(int i=O;i<6;i++){float f=float(i),h=h11(f+3.),g=h11(f+11.),t=(f-2.5)/2.5; vec3 a=vec3(.02,.05*h,.07*t),b=vec3(-.34-.12*g,.16+.20*h,.26*t),e=b+vec3(-.34-.22*h,.30+.34*g,.30*t+.12*(g-.5));
  float d=smin(sdCone(q,a,b,.050,.034),sdCone(q,b,e,.034,.016),.03); r=U(r,vec2(d,8.));
  vec3 x=normalize(e-b),z=normalize(cross(x,vec3(.3*t,.8,.6))),y=cross(z,x),v=vec3(dot(q-b,x),dot(q-b,y),dot(q-b,z)); float Le=length(e-b)*1.12; if(length(v-vec3(Le*.6,0,0))<Le*.5+.3){
   float k=(v.x-abs(v.y)*.95)/Le,cl=floor(k*8.),sd=v.y<0.?1.:0.,hh=h21(vec2(cl+f*9.,sd)); float len=(.15+.07*hh)*smoothstep(-.15,.3,k)*smoothstep(1.02,.5,k); vec3 l=vec3(v.x-(cl+.35+.3*hh)/8.*Le-abs(v.y)*.95,abs(v.y)-len*.85,v.z-.05*(hh-.5)-.35*abs(v.y)*(hh-.3)); 
   float lf=sdEll(l,vec3(.030,len+.02,.013))-.011*sin(l.y*70.+hh*9.)*sat(1.15-1.5*abs(l.y)/(len+.02)); lf=max(lf*.42,max(k-.84,-k)*.2); r=U(r,vec2(lf,9.));}}
 return r;}
// ---- green chilli: slim, shiny, long point, a cap and a bent stalk
float chilli(vec3 q,Bn b){float s=clamp(q.x,-b.a.z,b.a.z),u=s/b.a.z*.5+.5; float r=b.a.w*(.72+.28*smoothstep(0.,.1,u))*(1.-pow(u,2.1)*.93)*(1.+.06*sin(u*13.)+.04*sin(u*29.+1.)); return (length(vec3(q.x-s,q.y,q.z*(1.+.07*sin(u*9.))))-r)*.8;}
float cap(vec3 q,Bn b){vec3 e=vec3(q.x+b.a.z,q.yz)/b.a.w; float a=atan(e.z,e.y); float d=length(vec3((e.x-.05)*1.1,e.yz))-.90; d=max(d,e.x-.05-.10*sin(a*5.)); d=smin(d,smin(sdCone(e,vec3(-.6,0,0),vec3(-2.0,.25,-.35),.36,.24),sdCone(e,vec3(-2.0,.25,-.35),vec3(-3.7,1.0,-.2),.24,.30),.2),.35); return max(d,dot(e-vec3(-3.7,1.,-.2),normalize(vec3(-1.7,.75,.15))))*b.a.w*.8;}
vec2 map(vec3 p){vec2 r=vec2(9.,0.); float bd;
 bd=length(p-CC)-1.75; if(bd>.25)r=U(r,vec2(bd,0.)); else {vec3 q=(p-CC)*frame(CA),c; r=U(r,vec2(curd(q,c),1.)); if(r.x>-.2)for(int i=O;i<2;i++){float m,lat,u,W,d=leafs(q,float(i),m,lat,u,W); r=U(r,vec2(d,22.+m));}}
 for(int i=O;i<2;i++){Tm t=TM[i]; bd=length(p-t.c)-1.36*t.R; if(bd>.25)r=U(r,vec2(bd,0.)); else {float to=i==0?0.:25.; vec3 q=(p-t.c)*frame(t.ax)/t.R; float s=tom(q,t.k); r=U(r,vec2(s*t.R,5.+to)); if(q.z>.2)r=U(r,vec2(green(q,t.k,s)*t.R,6.+to));}}
 {vec3 q=inK(p); bd=length(q.yz)-.5; if(q.x>-.1&&bd>.25)r=U(r,vec2(bd,0.)); else {bd=length(q-vec3(-.45,.3,0.))-1.05; r=U(r,vec2(carrot(q),7.)); if(bd>.25)r=U(r,vec2(max(bd,.2),0.)); else r=U(r,tops(q));}}
 for(int i=O;i<2;i++){Bn b=BN[i]; bd=length(p-b.c)-b.a.z-.3; if(bd>.25){r=U(r,vec2(bd,0.));continue;} vec3 T,q=un(p,b,T); if(length(q.yz)>.7){r=U(r,vec2(length(q.yz)-.45,0.));continue;}
  if(i==0){float in0,op,n,d=boat(q,b,in0,op); r=U(r,vec2(d,max(-in0,op)>-.006&&abs(q.x)<b.a.z*.915?11.:10.)); r=U(r,vec2(peas(q,b,n)*.9,12.+n)); b.a.w*=.6; r=U(r,vec2(stalk(q,b),19.));}
  else {r=U(r,vec2(chilli(q,b),20.)); r=U(r,vec2(cap(q,b),21.));}}
 float lp=9.; for(int i=O;i<3;i++)lp=min(lp,length((p-LP[i].xyz)*vec3(1.,1.04,1.))-LP[i].w); if(lp<r.x)r=vec2(lp,18.);
 return r;}
float bump(vec3 p,float id){Tm t=TM[id>29.5?1:0]; if(id>30.5)return .004*vnoise(p*50.); if(id>29.5||(id>4.5&&id<5.5))return tomBump((p-t.c)*frame(t.ax)/t.R,t.k)*t.R;
 if(id>21.5){vec3 q=(p-CC)*frame(CA); float m,lat,u,W;leafs(q,id>25.5?1.:0.,m,lat,u,W); float vn=abs(sin((u*3.4-abs(lat)*2.2+.12*sin(lat*20.))*PI*1.6)); return .020*pow(1.-vn,5.)*smoothstep(.0,.2,abs(lat))+.018*vnoise(q*9.)+.009*vnoise(q*21.);}
 if(id<1.5){vec3 q=(p-CC)*frame(CA),c;curd(q,c); vec3 k=knobs(q,c); return .034*sqrt(max(1.-k.x*k.x*1.5,0.))+.008*vnoise(q*34.);}
 if(id<6.5)return .004*vnoise(p*50.);
 if(id<7.5){vec3 q=inK(p); float a=atan(q.z,q.y),g=vnoise(vec3(q.x*30.,cos(a)*1.6,sin(a)*1.6)); return .014*smoothstep(.45,.85,g)+.006*vnoise(vec3(q.x*70.,cos(a)*2.,sin(a)*2.))+.003*vnoise(q*40.);}
 if(id<9.5)return .004*vnoise(p*50.); Bn b=BN[id>19.5?1:0]; vec3 T,q=un(p,b,T); float a=atan(q.z,q.y);
 if(id>19.5)return .004*vnoise(q*vec3(7.,14.,14.))+.0006*vnoise(q*60.); if(id>11.5&&id<18.5)return .003*vnoise(q*22.); if(id>18.5)return .005*vnoise(vec3(q.x*12.,q.yz*60.));
 return .006*vnoise(q*vec3(5.,9.,9.))+.0035*vnoise(vec3(q.x*6.,cos(a)*9.,sin(a)*9.));}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id>29.5||(id>4.5&&id<6.5)){Tm t=TM[id>29.5?1:0];mat3 m=frame(t.ax);vec3 q=(p-t.c)*m/t.R; if(id<5.5||(id>29.5&&id<30.5))tomSkin(u,q,p,n,nb,m,t.k,false);else greenSkin(u,q,n,m,t.k);return;}
 if(id>21.5){vec3 q=(p-CC)*frame(CA); mat3 f=frame(CA); float m,lat,t,W;leafs(q,id>25.5?1.:0.,m,lat,t,W); float r=length(q.xy); vec3 up=f*normalize(vec3(q.xy/r*.35,1.)),sd=normalize(cross(n,up)); float s=lat<0.?-1.:1.;
  float rib=smoothstep(.075*(1.25-t),.02,abs(lat)); float vn=abs(sin((t*3.4-abs(lat)*2.2+.12*sin(lat*20.))*PI*1.6)),vein=pow(1.-vn,5.)*smoothstep(.95,.5,abs(lat)/max(W,.1)); float base=smoothstep(.5,.05,t),tone=vnoise(q*3.+m);
  u.deep=rgb(0x1c3a18);u.dark=rgb(0x3a6a2c);u.mid=rgb(0x669a44);u.light=rgb(0xa4c870);u.hi=rgb(0xf2f8dc);u.refl=rgb(0x9cb468); u.mid=mix(u.mid,rgb(0x4f8a4c),tone*.7);u.light=mix(u.light,rgb(0x8dbc6e),tone*.6);
  float w=max(rib,max(vein*.75,base*.6)); u.dark=mix(u.dark,rgb(0x7f9a58),w);u.mid=mix(u.mid,rgb(0xb9cc8a),w);u.light=mix(u.light,rgb(0xe6efc8),w); float ed=smoothstep(.06,.0,W-abs(lat))+smoothstep(.94,1.,t); u.mid=mix(u.mid,rgb(0xa4b85c),sat(ed)*.6);
  u.gloss=.3;u.gpow=12.;u.contrast=1.12;u.detail=1.15;u.lift=.09+.10*(vnoise(q*11.)-.5);u.len=.4;u.fine=.7;u.reflA=.5;u.dir=rib>.4?up:normalize(up+sd*s*1.1);return;}
 if(id<1.5){vec3 q=(p-CC)*frame(CA),c;curd(q,c); vec3 c2=knobs(q,c); float g=smoothstep(.0,.10,c.y-c.x),g2=smoothstep(.0,.35,c2.y-c2.x);
  u.deep=rgb(0x8c7440);u.dark=rgb(0xc8b07a);u.mid=rgb(0xeddcb2);u.light=rgb(0xfcf5e2);u.hi=rgb(0xfffdf5);u.refl=rgb(0xd9d79a); float t=vnoise(q*3.); u.mid=mix(u.mid,rgb(0xe8cf94),t);u.dark=mix(u.dark,rgb(0xa9a069),smoothstep(.4,.8,vnoise(q*2.+7.))*.7);
  u.lift=.17-.34*(1.-g)-.09*(1.-g2)*(.5+.5*c2.z)+.06*(c2.z-.5)+.08*(vnoise(q*24.)-.5);u.gloss=.12;u.gpow=10.;u.contrast=1.28;u.detail=1.15;u.reflA=.6;u.len=.2;u.fine=.8;u.top=.98;u.dir=normalize(cross(n,vec3(.3,1.,.4))+.8*cross(n,vec3(1.,.2,.1))*(vnoise(q*7.)-.5));return;}
 if(id<7.5){vec3 q=inK(p),x=normalize(K1-K0); float a=atan(q.z,q.y),g=vnoise(vec3(q.x*30.,cos(a)*1.6,sin(a)*1.6)),t=q.x/length(K1-K0),v=vnoise(vec3(q.x*2.5,cos(a)*2.,sin(a)*2.));
  u.deep=rgb(0x80260a);u.dark=rgb(0xc0480c);u.mid=rgb(0xec7418);u.light=rgb(0xfba244);u.hi=rgb(0xfff2dc);u.refl=rgb(0xf4a060);u.mid=mix(u.mid,rgb(0xe2620f),v);u.light=mix(u.light,rgb(0xfdb458),v);
  float line=smoothstep(.62,.78,g)*step(.35,vnoise(vec3(q.x*11.,a*1.5,3.))); u.lift=.0-.20*line+.18*(vnoise(vec3(q.x*42.,cos(a)*3.,sin(a)*3.))-.5); float cr=smoothstep(.10,-.02,q.x); u.dark=mix(u.dark,rgb(0x7a6420),cr);u.mid=mix(u.mid,rgb(0xb09030),cr*.8);u.light=mix(u.light,rgb(0xd8b858),cr*.7);
  u.gloss=.5;u.gpow=16.;u.contrast=1.2;u.reflA=.7;u.len=.4;u.top=.86;vec3 c=normalize(cross(n,x));float w=(vnoise(q*7.)-.5)*1.2;u.dir=c+x*w*.8;return;}
 if(id<9.5){vec3 q=inK(p),x=normalize(K1-K0); bool st=id<8.5; u.deep=rgb(0x16340f);u.dark=rgb(0x33641e);u.mid=rgb(0x5f962f);u.light=rgb(0x9cc650);u.hi=rgb(0xf0f8d0);u.refl=rgb(0x9cb450);if(st){u.mid=rgb(0x7aa640);u.light=rgb(0xb6d070);u.dark=rgb(0x4a7426);}u.gloss=.3;u.gpow=12.;u.lift=.10+.2*(vnoise(p*17.)-.5)+.34*(vnoise(p*4.5)-.5);u.len=st?.35:.14;u.fine=1.;u.dir=st?x-vec3(0,.5,0):normalize(vec3(.3,1.,.2)+vnoise(p*9.));return;}
 Bn b=BN[id>19.5?1:0]; vec3 T,q=un(p,b,T); if(id<11.5){podSkin(u,q,b,T,n,id>10.5);return;} if(id<18.5){peaSkin(u,q,T,n,nb,p);return;}
 if(id<19.5||id>20.5){u.deep=rgb(0x1c3c12);u.dark=rgb(0x426a24);u.mid=rgb(0x74a03c);u.light=rgb(0xaecd66);u.hi=rgb(0xf4f8d8);u.refl=rgb(0x9cb050);u.gloss=.3;u.gpow=12.;u.dir=T;u.len=.2;u.fine=.9;u.lift=.2*(vnoise(vec3(q.x*12.,q.yz*50.))-.5);return;}
 float a=atan(q.z,q.y); u.deep=rgb(0x0c2c10);u.dark=rgb(0x1c5a1c);u.mid=rgb(0x3a8c26);u.light=rgb(0x78bc3a);u.hi=rgb(0xf6fce6);u.refl=rgb(0x9ab84a);u.light=mix(u.light,rgb(0xa4cc48),smoothstep(.2,1.,q.x/b.a.z));u.contrast=1.25;u.lift=-.02+.14*(vnoise(vec3(q.x*4.,cos(a)*8.,sin(a)*8.))-.5);u.reflA=.6;u.top=.82;u.len=.5;
 float w=window(normalize(mix(n,nb,.6)),p,normalize(vec3(-.45,1.,.35)),vec2(.5,.16));u.gpow=.02;u.gloss=.9*w*smoothstep(-.98,-.8,q.x/b.a.z);u.dir=normalize(T+cross(n,T)*(vnoise(q*5.)-.5)*.6);}
`
const pencils = ['#fffdf5', '#fbf3dc', '#f0e2b8', '#dcc48c', '#b89a62', '#86703f', '#e2eebc', '#c0d88a', '#98c25a', '#72a840', '#549034', '#3c7428', '#28581e', '#183c14', '#0c280e', '#fbc890', '#fba042', '#ee7618', '#d0540e', '#9a340a', '#f0643c', '#e23c1c', '#c21c10', '#941010', '#5a080c', '#8a9a6a']
const g = (color, more) => ({ color, w: 1.8, ...more }), greens = ['#24501a', '#1a3e14', '#36662a']
const edges = { 1: g(['#a8905c', '#8f7a48'], { w: 1.6, press: 0.6, search: 0.3 }), 5: g(['#8a1210', '#6e0c0e'], { w: 2 }), 6: g(['#234414'], { w: 1.4, search: 0 }), 30: g(['#8a1210', '#6e0c0e'], { w: 2 }), 31: g(['#234414'], { w: 1.4, search: 0 }), 7: g(['#a83c0c', '#8a300c'], { w: 2 }), 8: g(['#2c5a1c'], { w: 1.4, search: 0, press: 0.6 }), 9: g(['#2c5a1c'], { w: 1.3, search: 0, press: 0.4 }),
  10: g(greens, { with: [11, 12, 13, 14, 15, 16, 17, 18, 19] }), 11: g(['#4a7a24'], { w: 1.4, search: 0, press: 0.5 }), 19: g(greens, { w: 1.4, search: 0 }), 20: g(['#12400f', '#1c5218'], { with: [21] }), 21: g(greens, { w: 1.4, search: 0 }) }
for (let i = 12; i < 19; i++) edges[i] = g(['#4f8420', '#3f7018'], { w: 1.4, search: 0, press: 0.55 }); for (let i = 22; i < 30; i++) edges[i] = g(['#2c5a22', '#3f6e30'], { w: 1.7, search: 0.3, press: 0.65 })
const tomato = { c: [1.42, 0.70, 0.18], ax: [-0.14, 0.84, 0.46], R: 0.82, k: 4.1 }
const pod = { at: [1.12, 0.2, 1.52], yaw: 0.2, L: 0.98, R: 0.215, K: 0.3, kind: 1 }, chilli = { at: [-0.95, 0.12, 1.45], yaw: -0.16, L: 0.78, R: 0.125, K: -0.35, roll: 1 }
export default {
  aspect: 0.95, seed: 5,
  camera: { eye: [0, 8.6, 13.2], at: [-0.05, 0.9, 0.0], fov: 21.8 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1], step: 0.8,
  shapes: quick + tomatoList([tomato, { c: [1.86, 0.55, -1.02], ax: [0.42, 0.82, 0.3], R: 0.66, k: 1.3 }]) + beanList([pod, chilli]) + tomatoShape + tomatoSkin + beanShape + podShape + shapes,
  pencils, edges, voice: { amount: 0.75, hide: 0.45 },
  ground: { cast: 0.22, reach: 0.7, tint: ['#8a9a4a', '#c8803c', '#a8a860'], tintShare: 0.22 },
}
