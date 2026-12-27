// CORD: one long coiled telephone cord, gently sagging, from the left border to the right border, no shadow under it.
export default {
  aspect: 0.1, trim: false, seed: 8,
  camera: { eye: [0, 6.6, 20], at: [0, 3, 0], fov: 27.6 },
  light: [-0.4, 1, 0.55],
  step: 0.6,
  shapes: /* glsl */ `
const float K=29.; // turns: radians per unit of length
float line(float x){return 3.17-.36*.5*(cos(PI*clamp(x/4.75,-1.,1.))+1.)+.012*sin(x*1.9);}
float wide(float x){return (.185+.010*sin(x*2.3)+.007*sin(x*5.1))*smoothstep(4.92,4.15,abs(x));}
vec2 map(vec3 p){
 float R=wide(p.x); vec2 q=vec2(p.y-line(p.x),p.z); float r=length(q); if(r>R+.30)return vec2(r-R-.12,0.);
 float a=atan(q.y,q.x),ph=p.x*K+.55*sin(p.x*1.3)+.35*sin(p.x*3.7+1.)-a; float dx=(mod(ph+PI,2.*PI)-PI)/K; dx*=smoothstep(.0,.06,R);
 float d=length(vec2(r-R,dx))-.052; return vec2(d*.9,mod(floor((ph+PI)/(2.*PI)),2.)<.5?1.:2.);}
float bump(vec3 p,float id){return .0015*vnoise(p*30.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec2 q=vec2(p.y-line(p.x),p.z); float R=wide(p.x),t=vnoise(p*3.),t2=vnoise(p*14.); vec3 X=vec3(1,0,0); vec3 ar=normalize(vec3(0.,-q.y,q.x)+1e-4);
 u.deep=rgb(0x43070a);u.dark=rgb(0x7c0f12);u.mid=rgb(0xb01c1b);u.light=rgb(0xdc4a34);u.hi=rgb(0xffe9da);u.refl=rgb(0xb84430);u.gloss=1.5;u.gpow=24.;u.contrast=1.35;u.top=.82;u.reflA=.55;u.len=.2;u.fine=.9;
 u.mid=mix(u.mid,rgb(0xa0161c),t);u.light=mix(u.light,rgb(0xe65e40),t2*.6); u.lift=.02+(t2-.5)*.16;
 u.dir=mix(ar,X,smoothstep(.09,.03,R)); if(R<.09){u.gloss=.45;u.lift-=.12;} if(R>.05&&length(q)<R-.012)u.lift-=.22;
}`,
  pencils: ['#fff2e8', '#fbd2be', '#f2a084', '#e8694a', '#d8432e', '#c42a20', '#ac1a1a', '#901316', '#720d12', '#54090d', '#3a0608', '#24050a'],
  edges: { 1: { color: ['#4a070b', '#5e0a0e'], w: 1.6, search: 0.1, press: 0.65 }, 2: { color: ['#4a070b', '#5e0a0e'], w: 1.6, search: 0.1, press: 0.65 } },
  ground: { amount: 0 },
}
