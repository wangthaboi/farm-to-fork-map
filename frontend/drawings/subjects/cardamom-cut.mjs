// LARGE CARDAMOM seen closer: one opened pod, the lifted-off half of its husk lying inside up, a few seeds.
import { PENCILS, POD, SKIN } from './cardamom.mjs'
export default {
  aspect: 0.72, seed: 6,
  camera: { eye: [0, 8.6, 11.6], at: [0.16, 0.5, -0.18], fov: 21.6 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1],
  step: 0.7,
  shapes: POD + /* glsl */ `
const vec3 CN=normalize(vec3(.02,.86,.50));
const vec3 C0=vec3(-.92,.72,.30),C1=vec3(1.45,.52,-.98); const float K0=5.,K1=2.;
const vec3 LS[4]=vec3[4](vec3(1.42,.125,1.22),vec3(1.98,.12,.92),vec3(1.86,.125,1.48),vec3(1.05,.12,1.68));
#define M0 lay(-.13,.02)
#define M1 lay(.80,.15)
vec3 q0(vec3 p){return (p-C0)*M0;}
vec3 q1(vec3 p){vec3 q=(p-C1)*M1;q.yz=rot(.22)*q.yz;return q;}
// the lifted half: a shallow boat of husk, its smooth inside up
vec2 half1(vec3 q){float sm,h=husk(q,K1,sm); float cut=q.y+.10-.05*sin(q.x*3.7+1.)-.03*sin(q.x*9.+q.z*3.)-.016*sin(q.x*25.)-.22*smoothstep(.6,1.1,q.x/A);
 float in0=smax(sm+.032,h+.028,.04); float d=smax(smax(h,cut,.02),-in0,.014)*.9; float w=max(-in0,cut)>h-.004?(cut>-in0-.004?5.:3.):1.;
 if(q.x>A-.6){float t=max(neck(q,K1),max(-sm-.02,cut-.10)); w=t<d?2.:w; d=smin(d,t,.06);} return vec2(d,w);}
vec2 map(vec3 p){
 vec2 r=vec2(9.,0.); vec3 q=q0(p); float bd=length(q-vec3(.15,0,0))-1.9;
 if(bd>.4)r=vec2(bd,0.); else {vec3 s=opened(q,K0,CN); r=vec2(s.x,s.y>4.5?10.:s.y<.5?9.:s.y<1.5?11.:s.y<2.5?12.:s.y<3.5?20.+s.z*7.9:13.);}
 q=q1(p); bd=length(q-vec3(.15,0,0))-1.9; r=U(r,bd>.4?vec2(bd,0.):half1(q));
 for(int i=O;i<4;i++){float d=length(p-LS[i])-.2; r=U(r,vec2(d>.1?d:seedOne(p-LS[i],.155,float(i)*3.7+1.),14.+float(i)*.5));}
 return r;}
` + SKIN + /* glsl */ `
float bump(vec3 p,float id){
 if(id>13.8)return .010*vnoise(p*22.)+.005*vnoise(p*60.);
 vec3 q=id<8.?q1(p):q0(p); bool in1=id>10.5||(id>2.5&&id<8.); if(in1)return .009*vnoise(vec3(q.x*3.,q.yz*24.))+.004*vnoise(q*40.);
 if(id<8.?id>1.5:id>9.5)return .018*vnoise(vec3(q.x*6.,q.yz*36.));
 return huskBump(q,id<8.?K1:K0);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id>13.8){bool in0=id>19.5;seedSkin(u,p,in0?sat((id-20.)/7.9):.6,in0?(id<20.5?-.25:.0):-.04);return;}
 bool b=id<8.; vec3 q=b?q1(p):q0(p),ax=b?M1[0]:M0[0];
 if(id>10.5||(b&&id>2.5)){innerSkin(u,q,ax,n);
  if(b&&id<4.){float a=atan(q.z,-q.y); float v=exp(-pow((a-.08-.10*sin(q.x*2.))*6.,2.)),w2=a*13.+sin(q.x*2.6)*.7+vnoise(q*3.)*1.6; float rib=pow(.5+.5*sin(w2),7.),gro=pow(.5+.5*sin(w2+2.2),9.); // smooth inside with pale long veins
   float st=vnoise(vec3(q.x*2.,q.yz*30.)); u.deep=rgb(0x6e4220);u.dark=rgb(0xa06c38);u.mid=rgb(0xc69660);u.light=rgb(0xe0b988);u.hi=rgb(0xfaebcb);u.refl=rgb(0xcf9558);
   float pk=smoothstep(.4,.75,vnoise(q*2.+3.)); u.mid=mix(u.mid,rgb(0xb67c50),pk);u.light=mix(u.light,rgb(0xd6a274),pk*.8); u.gloss=.7;u.gpow=22.;u.top=.84;u.contrast=1.1;
   u.lift=-.10+.17*v+.13*rib-.16*gro+(st-.5)*.22-.12*smoothstep(.6,1.2,q.x);}
  if((id>11.5&&id<12.5)||(b&&id>4.)){u.dark=rgb(0x7e4c22);u.mid=rgb(0xb98448);u.light=rgb(0xdcb274);u.hi=rgb(0xf4dfb2);} if(id>12.5){u.lift+=.10;u.mid=rgb(0xdcb274);}return;}
 if(b?id>1.5:id>9.5){tuftSkin(u,q,ax,n);return;}
 huskSkin(u,q,b?K1:K0,ax,n);}`,
  pencils: PENCILS,
  edges: { 1: { with: [2, 3, 5], color: ['#4e2410', '#6e3616', '#3a1a0c'], w: 2 }, 5: { color: ['#8a5a2c', '#6e4220'], w: 1.4, search: 0, press: 0.5 }, 9: { with: [10, 11, 12, 13, 20, 21, 22, 23, 24, 25, 26, 27, 28], color: ['#4e2410', '#6e3616'], w: 2 }, 12: { color: ['#8a5a2c', '#6e4220'], w: 1.4, search: 0, press: 0.5 }, 13: { color: ['#7a4a24'], w: 1.4, search: 0, press: 0.5 },
    14: { with: [15, 16, 17], color: ['#2a1409', '#4a2614'], w: 1.6, search: 0.2 } },
  ground: { cast: 0.14, reach: 0.5, tint: ['#b8733a', '#a05a28', '#cf9454'], tintShare: 0.24 },
}
