// ORANGE: one whole, one half facing us, one wedge.
import { v3 } from '../engine/light.mjs'
const HALF = [0.62, 1, 0.62], WHOLE = [0.02, 1, -1.95], WEDGE = [-1.28, 1, -0.02]
export default {
  aspect: 0.78, seed: 3,
  camera: { eye: [0, 7.6, 13.2], at: [-0.16, 0.84, -0.5], fov: 18.9 },
  light: [-0.36, 1, 0.36], shadowLight: [-0.24, 1, -0.1],
  shapes: /* glsl */ `
const vec3 cW=${v3(WHOLE)},cH=${v3(HALF)},cQ=${v3(WEDGE)};
const vec3 pole=normalize(vec3(.2,.95,.24)), nH=normalize(vec3(-.16,.9,.42)), nQ=normalize(vec3(-.16,.42,.9));
// a frame for a direction: x, y across it, z along it
mat3 frame(vec3 a){vec3 x=normalize(cross(abs(a.y)<.95?vec3(0,1,0):vec3(0,0,1),a));return mat3(x,cross(a,x),a);}
vec3 topQ(){mat3 m=frame(nQ);float a=.2;return normalize(m[1]*cos(a)+m[0]*sin(a)-nQ*.17);}
float fruit(vec3 p){float l=length(p);return l-1.;}
float whole(vec3 p){vec3 q=p*frame(pole);float rr=length(q.xy),a=atan(q.y,q.x);
 float l=length(p*vec3(1.,1.03,1.))-1.; l+=.075*exp(-rr*rr*13.)*step(0.,q.z);
 float gr=pow(.5+.5*cos(a*6.+sin(a*2.+1.)*1.1),5.); l+=.02*gr*smoothstep(.5,.1,rr)*smoothstep(.0,.1,rr)*step(0.,q.z);return l;}
float stalk(vec3 p){vec3 q=p*frame(pole);q.z-=.893;float a=atan(q.y,q.x),rr=length(q.xy);
 float star=.05+.055*pow(.5+.5*cos(a*5.+.6+.5*sin(a*2.)),1.6)+.01*sin(a*3.);
 float d=max((rr-star)*.5,abs(q.z-.012-rr*rr*.9+.35*smoothstep(.05,.12,rr)*.05)-.009)-.004; d=smin(d,sdCone(q,vec3(0,0,0),vec3(.012,-.006,.075),.036,.031),.028);
 return max(d,dot(q-vec3(.012,-.006,.082),normalize(vec3(.12,-.25,1.))));}
vec2 map(vec3 p){
 vec2 r=vec2(whole(p-cW),1.); r=U(r,vec2(stalk(p-cW),2.));
 vec3 h=p-cH; float s=fruit(h),f=dot(h,nH); r=U(r,vec2(smax(s,f,.018),f>s?4.:3.));
 h=p-cQ; s=fruit(h); f=dot(h,nQ); float g=dot(h,topQ()); r=U(r,vec2(smax(smax(s,f,.018),g+.02*sin(h.x*9.),.03),f>max(s,g)?6.:g>s?7.:5.));
 return r;}
// ---- the cut face, on a disc of radius 1
const float NS=11.;
float sA(float i,float k){i=mod(i,NS);return (h11(i*3.71+k)-.5)*.36;}
// juice sacs: long drops, fat at the outer end, pointed toward the middle
vec4 sacs(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,r=0.,e=0.;
 for(int y=O-1;y<=1;y++)for(int x=O-2;x<=2;x++){vec2 g=vec2(x,y),o=h22(i+g)*.9+.05;vec2 d=f-g-o;d.x*=1.+.75*clamp(-d.y,-.6,1.);float q=dot(d,d);if(q<a){b=a;a=q;r=h21(i+g+3.7);e=d.y;}else if(q<b)b=q;}
 return vec4(sqrt(a),sqrt(b),r,e);}
struct Face{float sd,r,mid,lat;vec4 c;float id;};
Face faceAt(vec2 q,float k){
 Face f; float w=2.*PI/NS,r=length(q),a=atan(q.y,q.x)/w; float i=floor(a);
 if(a<i+sA(i,k))i-=1.; else if(a>i+1.+sA(i+1.,k))i+=1.;
 float a0=(i+sA(i,k))*w,a1=(i+1.+sA(i+1.,k))*w; vec2 j0=(h22(vec2(mod(i,NS),k))-.5)*.05,j1=(h22(vec2(mod(i+1.,NS),k))-.5)*.05;
 float wob=.012*(vnoise2(q*7.+k)-.5);
 float d1=dot(q-j0,vec2(-sin(a0),cos(a0)))+wob, d2=-dot(q-j1,vec2(-sin(a1),cos(a1)))-wob;
 float m=mod(i,NS),ro=.862+.022*(h11(m*1.9+k)-.5)+.02*(vnoise2(q*5.+2.*k)-.5), d3=ro-r, d4=r-.085-.055*h11(m*5.3+k);
 f.sd=smin(smin(d1,d2,.05),smin(d3,d4,.03),.10)-.0065; f.r=r; f.id=m; f.mid=(a0+a1)*.5;
 float th=a*w-f.mid; f.lat=th*(r*.8+.12);
 vec2 g=vec2(f.lat/.047,r/.205+h11(m)*7.); g.x+=.8*(vnoise2(q*6.+4.)-.5); g.y+=.9*(vnoise2(q*9.+9.)-.5)-abs(f.lat)*3.;
 f.c=sacs(g); return f;}
vec2 onH(vec3 p){vec3 q=(p-cH)*frame(nH);return rot(.35)*q.xy;}
vec2 onQ(vec3 p){vec3 t=topQ(),x=cross(t,nQ);vec3 h=p-cQ;return vec2(dot(h,x),dot(h,t));}
float peel(vec3 q){ // q on the unit ball: dimples and soft pebbling
 vec3 c=cell3(q*18.); float big=step(.35,c.z); float pit=smoothstep(.4,.05,c.x)*mix(.35,.85,big);
 return -.0105*pit + .013*vnoise(q*21.) + .0055*vnoise(q*39.+3.) + .02*vnoise(q*4.);}
float faceBump(vec2 q,float k){Face f=faceAt(q,k); float e=f.c.y-f.c.x;
 float in1=smoothstep(-.004,.02,f.sd);
 float sac=.010*smoothstep(.0,.5,e)*(.35+.65*fract(f.c.z*7.3))+.007*f.c.z; float pith=.006*vnoise2(q*26.)+.004*vnoise2(q*60.);
 float mid=smoothstep(.13,.04,f.r)*.03*vnoise2(q*22.);
 return mix(.012+pith-mid,sac,in1)-.02*smoothstep(.955,1.,f.r);}
float bump(vec3 p,float id){
 if(id>1.5&&id<2.5)return .006*vnoise((p-cW)*40.); if(id>6.5)return .02*vnoise(p*14.);
 bool f=(id>3.5&&id<4.5)||id>5.5; if(f)return faceBump(id<5.?onH(p):onQ(p),id<5.?1.:7.);
 return peel(id<1.5?(p-cW)*frame(pole):id<4.?p-cH+5.:p-cQ+9.);}
void skin(inout Surf u,vec3 q,vec3 n,vec3 axis){
 vec3 d0=normalize(cross(n,axis)); float tw=(vnoise(q*2.2+2.)-.5)*.9+(vnoise(q*11.)-.5)*.7; u.dir=d0*cos(tw)+cross(n,d0)*sin(tw);
 u.deep=rgb(0x8c2a06);u.dark=rgb(0xce4807);u.mid=rgb(0xf57f08);u.light=rgb(0xfda71a);u.hi=rgb(0xfff5dc);u.refl=rgb(0xf4843a);
 u.gloss=1.3;u.gpow=19.;u.detail=1.2;u.reflA=.7;u.contrast=1.28;u.top=.78;u.len=.5;
 vec3 c=cell3(q*18.); float pit=smoothstep(.26,.05,c.x)*step(.35,c.z)*(.35+.65*fract(c.z*17.)); u.lift=-.08-.24*pit; u.gloss*=1.-.75*pit;
 float v=vnoise(q*3.1); u.light=mix(u.light,rgb(0xffbd2c),v); u.mid=mix(u.mid,rgb(0xe9660a),vnoise(q*2.3+4.)*.8);}
void faceSkin(inout Surf u,vec2 q,float k,vec3 ex,vec3 ey){
 Face f=faceAt(q,k); float e=f.c.y-f.c.x,a=atan(q.y,q.x); vec3 rad=normalize(ex*q.x+ey*q.y),tang=normalize(-ex*q.y+ey*q.x);
 // white pith and rind
 u.deep=rgb(0xb9782e);u.dark=rgb(0xe9b550);u.mid=rgb(0xf8dc84);u.light=rgb(0xfdf0c4);u.hi=rgb(0xfffaf0);u.refl=rgb(0xfbe0a8);
 if(f.sd>-.035&&f.r<.88)u.dir=rad; if(f.r<.15){float w=vnoise2(q*17.)*9.;u.dir=rad*cos(w)+tang*sin(w);}
 float outr=smoothstep(.855,.95,f.r+.02*(vnoise2(vec2(a*6.,f.r*9.))-.5)); u.light=mix(rgb(0xfff6dc),rgb(0xfddc68),outr); u.mid=mix(rgb(0xfae8b8),rgb(0xf7c334),outr);u.hi=mix(rgb(0xfffcf4),rgb(0xfff0b4),outr);
 u.gloss=.1;u.detail=.8;u.reflA=.1;u.contrast=.5;u.lift=.12+.1*vnoise2(vec2(a*5.,f.r*40.));u.dir=tang;u.len=.75;
 float dots=smoothstep(.34,.18,cell2(vec2(a*26.,f.r*22.)).x)*smoothstep(.9,.945,f.r);
 float rim=smoothstep(.948,.972,f.r+.014*(vnoise2(vec2(a*31.,3.))-.5)); float sk=max(rim,dots*.85);
 vec3 c1=rgb(0xc9480a),c2=rgb(0xec7f10),c3=rgb(0xf6a01c); u.dark=mix(u.dark,c1,sk);u.mid=mix(u.mid,c2,sk);u.light=mix(u.light,c3,sk);u.hi=mix(u.hi,rgb(0xfcc04a),sk);u.lift-=.12*sk;
 // the pale middle, with a few brown dabs
 float mid=smoothstep(.15,.06,f.r+.05*(vnoise2(q*14.)-.5)); float dab=smoothstep(.38,.72,vnoise2(q*vec2(25.,31.)+k)*.7+.3*vnoise2(q*60.)); u.lift-=mid*dab*.55; u.dark=mix(u.dark,rgb(0xc99a48),mid*dab);u.deep=mix(u.deep,rgb(0x9a6a2a),mid*dab);
 if(f.sd>-.012){float in1=smoothstep(-.004,.006,f.sd),rimS=smoothstep(.028,.004,f.sd);
  Surf w=u; w.deep=rgb(0xb8420a);w.dark=rgb(0xe06406);w.mid=rgb(0xf48a0a);w.light=rgb(0xfcb11e);w.hi=rgb(0xfff2d4);w.refl=rgb(0xf79a50);
  float yel=smoothstep(.28,.7,vnoise2(q*3.4+k*3.)); w.mid=mix(w.mid,rgb(0xf8a818),yel);w.light=mix(w.light,rgb(0xfdcc40),yel);
  float fr=fract(f.c.z*13.7); w.lift=.0+(f.c.z-.5)*.26-(.04+.2*fr*fr)*smoothstep(.2,.0,e)-.34*rimS-.16*smoothstep(.6,.84,f.r)*(.4+f.c.z)+.42*(vnoise2(vec2(f.lat/.011+f.id*9.,f.r/.11))-.5)+.16*smoothstep(.45,.1,f.r); w.contrast=.8;w.detail=1.25;w.gpow=26.;w.gloss=.15+1.9*smoothstep(.66,.8,vnoise2(vec2(f.lat/.02+f.id*5.,f.r/.07)))*smoothstep(.05,.3,e);
  if(h11(f.c.z*91.)>.8)w.hi=rgb(0xffdcc6);
  w.dir=normalize(rad+tang*clamp(f.lat*2.6,-.7,.7)*-1.*sign(1.)); w.len=.28;w.fine=1.;
  u.deep=mix(u.deep,w.deep,in1);u.dark=mix(u.dark,w.dark,in1);u.mid=mix(u.mid,w.mid,in1);u.light=mix(u.light,w.light,in1);u.hi=mix(u.hi,w.hi,in1);
  u.lift=mix(u.lift,w.lift,in1);u.contrast=mix(u.contrast,w.contrast,in1);u.detail=mix(u.detail,w.detail,in1);u.gloss=mix(u.gloss,w.gloss,in1);u.gpow=w.gpow;u.dir=normalize(mix(u.dir,w.dir,in1));u.len=mix(u.len,w.len,in1);u.fine=mix(u.fine,w.fine,in1);}
}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 q=(p-cW)*frame(pole);
 if(id>1.5&&id<2.5){u.deep=rgb(0x26340f);u.dark=rgb(0x455a1a);u.mid=rgb(0x74882c);u.light=rgb(0xa9b456);u.hi=rgb(0xf2f3cf);u.refl=rgb(0x9aa040);u.gloss=.4;u.len=.2;u.fine=1.;
  if(q.z>.955){u.dark=rgb(0x8a7a4c);u.mid=rgb(0xb8aa78);u.light=rgb(0xd9d0a8);}return;}
 if(id>6.5){vec3 h=p-cQ;float l=length(h),x=abs(dot(h,cross(topQ(),nQ))),k=smoothstep(.86,.9,l+.03*vnoise(p*9.)),m=smoothstep(.12,.05,x+.04*vnoise(p*17.));
  float st=vnoise(vec3(x*30.,dot(h,nQ)*7.,1.)); u.deep=rgb(0xb8480a);u.dark=rgb(0xe07410);u.mid=rgb(0xf59a1c);u.light=rgb(0xfcc048);u.hi=rgb(0xfff0c4);u.lift=.22+(st-.5)*.5;u.detail=.5;u.contrast=.7;u.dir=nQ;
  float w=max(k,m); u.dark=mix(u.dark,rgb(0xe2b25a),w);u.mid=mix(u.mid,rgb(0xf7dc90),w);u.light=mix(u.light,rgb(0xfdf0c8),w); w=smoothstep(.95,.98,l); u.dark=mix(u.dark,rgb(0xc9480a),w);u.mid=mix(u.mid,rgb(0xec7f10),w);u.light=mix(u.light,rgb(0xf6a01c),w);return;}
 if((id>3.5&&id<4.5)||id>5.5){vec3 x,y;vec2 f;float k;
  if(id<5.){mat3 m=frame(nH);mat2 r=rot(.35);vec2 a=vec2(1,0)*r,b=vec2(0,1)*r;x=m[0]*a.x+m[1]*a.y;y=m[0]*b.x+m[1]*b.y;f=onH(p);k=1.;}
  else{y=topQ();x=cross(y,nQ);f=onQ(p);k=7.;}
  faceSkin(u,f,k,x,y);return;}
 skin(u,id<1.5?q:id<4.?p-cH+5.:p-cQ+9.,n,id<1.5?pole:id<4.?nH:nQ);
 if(id<1.5){float a=atan(q.y,q.x),rr=length(q.xy); float gr=pow(.5+.5*cos(a*6.+sin(a*2.+1.)*1.1),5.)*smoothstep(.42,.1,rr)*step(0.,q.z); u.lift-=.3*gr; u.gloss*=1.-.9*smoothstep(.85,.3,rr)*step(0.,q.z); u.detail*=1.-.6*smoothstep(.45,.25,rr)*step(0.,q.z); u.reflA*=1.-smoothstep(.6,.3,rr)*step(0.,q.z); u.dir=mix(u.dir,frame(pole)*vec3(q.xy/max(rr,.01),0.),smoothstep(.4,.3,rr)*step(0.,q.z));}
}`,
  pencils: ['#fff8e6', '#fdf0c8', '#fce58e', '#fdd548', '#fdbf2c', '#fba51e', '#f78e14', '#f07a10', '#e8650e', '#dc500c', '#c8400c', '#ad340c', '#8f2c0c', '#6d220c', '#f6a878', '#ee8456', '#d8a85a', '#a87a34', '#3a5216', '#6b8a24', '#a4b84c', '#27340f'],
  edges: { 1: { color: ['#c04a14', '#a83a12', '#d8601c'], w: 2 }, 2: { color: ['#2c3c12'], w: 1.4, search: 0 }, 3: { with: [4], color: ['#a83a12', '#8f3212', '#c04a14'], w: 2.2 }, 4: { color: ['#c2500f', '#d9700f'], w: 1.8, search: 0, press: 0.6 }, 5: { with: [6, 7], color: ['#a83a12', '#c25a1a', '#8f3212'], w: 2 }, 6: { color: ['#c8651a', '#dd8420'], w: 1.6, search: 0, press: 0.5 } },
  ground: { cast: 0.26, tint: ['#ea8a3c', '#e0702a', '#f0a45c'] },
}

// ---- the simple version for buttons: one half facing us, the whole orange just behind it
import big from './orange.mjs' // this very file: the default export above stays untouched
const near = (from, to) => (text) => { if (!text.includes(from)) throw new Error('orange small: text not found: ' + from.slice(0, 40)); return text.replace(from, to) }
export const small = {
  ...big, aspect: 1, seed: 3,
  camera: { eye: [0, 6.6, 13.8], at: [0.16, 1.12, -0.4], fov: 12.2 },
  shapes: [
    near(v3(HALF), v3([0, 1, 0.5])), near(v3(WHOLE), v3([0.5, 1, -1.45])), near('normalize(vec3(-.16,.9,.42))', 'normalize(vec3(-.2,.62,.76))'),
    near(/ h=p-cQ; s=fruit.*\n/.exec(big.shapes)[0], ''), // no wedge
    near('u.contrast=.5;u.lift=.12', 'u.contrast=.5;u.lift=.16'),
  ].reduce((text, change) => change(text), big.shapes),
  ground: { ...big.ground, cast: 0.05, amount: 0.22 },
}
