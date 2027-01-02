// PANEER: a white pressed block of fresh cheese; one corner is cut away into cubes that lie in front of it.
// c = middle, turn = way round, tip = leaning, r = half sizes
const shapes = (o) => /* glsl */ `
const int NC=${o.cubes.length};
const vec4 CU[NC]=vec4[NC](${o.cubes.map((c) => `vec4(${[...c.c, c.r].map((x) => x.toFixed(4)).join(',')})`).join(',')});
const vec3 CT[NC]=vec3[NC](${o.cubes.map((c) => `vec3(${c.t.map((x) => x.toFixed(4)).join(',')})`).join(',')});
const float TURN=${o.turn.toFixed(3)}; const vec3 BC=vec3(${o.block.at.map((x) => x.toFixed(3)).join(',')}),BH=vec3(${o.block.half.map((x) => x.toFixed(3)).join(',')}); const vec2 CUT=vec2(${o.block.cut.map((x) => x.toFixed(3)).join(',')}); // the block, its half sizes, and where the corner was cut (x, z)
int gK; vec3 gQ; // which piece (-1 = the block) and the place in its own space
vec3 inCube(vec3 p,int i){vec3 q=p-CU[i].xyz; q.xz=rot(CT[i].x)*q.xz; q.xy=rot(CT[i].y)*q.xy; q.yz=rot(CT[i].z)*q.yz; return q;}
float gC; // how near the cut face is, against the outside (above 0: cut)
float blockD(vec3 q){ // pressed in a cloth: round soft edges, slightly bulging sides, uneven top
 vec3 a=q; a.xz*=1.-.035*(1.-q.y*q.y/(BH.y*BH.y)); float w=.030*(vnoise(q*1.3+3.)-.5); float d=sdBox(a,BH,.17)+w+.010*(vnoise(q*6.)-.5);
 vec2 e=q.xz-CUT+.010*(vec2(vnoise(q*5.),vnoise(q*5.+8.))-.5); float cut=-max(-e.x,-e.y); cut=min(e.x,e.y); gC=cut-d; return smax(d,cut,.030);}
vec2 map(vec3 p){
 vec3 q=ry(p-BC,TURN); gK=-1;gQ=q; float d=sdBox(q,BH,.1); vec2 r; if(d>.25)r=vec2(d-.06,1.); else {d=blockD(q); r=vec2(d*.93,gC>0.?(q.x-CUT.x<q.z-CUT.y?2.:3.):1.);}
 for(int i=O;i<NC;i++){vec3 k=inCube(p,i); float s=CU[i].w,b=length(k)-s*1.75; if(b>.15){if(b<r.x)r=vec2(b,1.);continue;} vec3 h=s*(1.+.10*(h33(vec3(float(i),3.,1.))-.5)); float e=sdBox(k,h,.062)+.016*(vnoise(k*4.5+float(i)*3.)-.5)+.010*(vnoise(k*11.)-.5); if(e*.93<r.x){r=vec2(e*.93,0.);gK=i;gQ=k;vec3 a=abs(k)/h; r.y=(a.y>a.x&&a.y>a.z?4.:a.x>a.z?5.:6.)+3.*float(i);}}
 return r;}
// curd: fine soft grains pressed together, with a few little holes where they did not close
float curd(vec3 q,out float hole){vec3 w=q+.05*vec3(vnoise(q*9.),vnoise(q*9.+5.),vnoise(q*9.+9.)); vec3 c=cell3(w*${o.grain.toFixed(1)}),d=cell3(w*vec3(1.,1.5,1.)*${(o.grain * 0.36).toFixed(1)}+5.); hole=smoothstep(.20+.14*vnoise(q*31.),.06,d.x)*step(${o.holes.toFixed(2)},d.z); return smoothstep(.0,.55,c.y-c.x);}
// the mark of the cloth it was pressed in: over and under threads, clear in some places and gone in others, and one fold
float cloth(vec3 q){vec2 w=abs(q.y)>BH.y-.14?q.xz:abs(q.x)>BH.x-.14?q.zy:q.xy; w=w*${o.cloth.toFixed(1)}; vec2 f=abs(fract(w)-.5)*2.; float k=mod(floor(w.x)+floor(w.y),2.); return (k<.5?1.-f.x*f.x:1.-f.y*f.y)*smoothstep(.30,.62,vnoise(q*1.9+6.));}
float fold(vec3 q){float a=q.z+.42*q.x-.12+.05*sin(q.x*4.); return exp(-a*a/.0012)*smoothstep(-.9,.1,q.x)+.7*exp(-pow((q.x+.95+.05*sin(q.z*3.+q.y*2.))/.03,2.));}
float bump(vec3 p,float id){float h; if(id<1.5)return .0036*cloth(gQ)+.016*fold(gQ)+.012*vnoise(gQ*5.)+.003*vnoise(gQ*26.); float c=curd(gQ,h); return .0022*c-.016*h+.014*vnoise(gQ*6.)+.0045*vnoise(gQ*21.)+.0025*vnoise(gQ*47.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 map(p); vec3 q=gQ; float h,c=curd(q,h),t=vnoise(q*2.3+float(gK)*4.),t2=vnoise(q*8.),t3=vnoise(q*24.);
 // white, creamy in the light, grey-blue and straw in the shade
 u.deep=rgb(0x9a917c);u.dark=rgb(0xcdc5b0);u.mid=rgb(0xefe9d9);u.light=rgb(0xfcf9f0);u.hi=rgb(0xffffff);u.refl=rgb(0xf8ecd0);
 float cool=smoothstep(.25,.95,t); u.dark=mix(u.dark,rgb(0xb9bdba),cool*.7);u.mid=mix(u.mid,rgb(0xe4e5df),cool*.6);
 u.gloss=.12;u.gpow=12.;u.contrast=1.20;u.detail=1.0;u.reflA=.55;u.len=.34;u.fine=.6;u.top=.97;
 vec3 a=abs(n); vec3 side=normalize(vec3(-n.z,0.,n.x)+1e-4); u.dir=a.y>.75?vec3(.86,0.,-.5):normalize(vec3(0.,1.,0.)+side*.45);
 bool cut=id>1.5; if(cut){u.lift=.03+(c-.6)*.13-.15*h+(t2-.5)*.10+(t3-.5)*.12;u.len=.24;} else {u.lift=.0+(t-.5)*.08+(t2-.5)*.08+(cloth(q)-.3)*.12;}
 u.lift+=a.y>.75?.05-.10*smoothstep(.3,-1.5,p.z)*step(id,1.5):.03;
}`
const pencils = ['#ffffff', '#fefcf4', '#f8f4e6', '#ece7d6', '#dcd6c4', '#c9c2ae', '#b2aa96', '#989080', '#7c7466', '#5e574c', '#433d35', '#e9eeee', '#d0d8da', '#b4bfc4', '#95a2a9', '#74828a', '#56636c', '#f6e9c8', '#e6d09c', '#c8ab74', '#9a8058', '#f3f0e6', '#d6d2c6', '#bfbaad']
const rim = { color: ['#6c6456', '#857c6c', '#56504a'], w: 2.1, search: 0.5, press: 0.78 }, inner = { ...rim, w: 1.5, search: 0, press: 0.38 }
const edgesFor = (n) => { const e = { 1: { with: [2, 3], ...rim }, 2: inner, 3: inner }; for (let i = 0; i < n; i++) { e[4 + 3 * i] = { with: [5 + 3 * i, 6 + 3 * i], ...rim, w: 1.8 }; e[5 + 3 * i] = { ...inner, press: 0.28 } } return e }
const CUBES = [
  { c: [0.55, 0.31, 1.35], t: [-0.35, 0, 0], r: 0.31 },
  { c: [1.34, 0.31, 1.02], t: [0.25, 0, 0], r: 0.31 },
  { c: [-0.28, 0.31, 1.95], t: [0.42, 0, 0], r: 0.31 },
  { c: [1.16, 0.31, 1.86], t: [-0.72, 0, 0], r: 0.31 },
  { c: [0.94, 0.905, 1.2], t: [-0.12, 0.02, 0.03], r: 0.295 },
]
export default {
  aspect: 0.86, seed: 5,
  camera: { eye: [0, 8.4, 12.4], at: [0.0, 0.42, 0.3], fov: 18.9 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ cubes: CUBES, turn: -0.5, grain: 21, holes: 0.8, cloth: 23, block: { at: [-0.35, 0.62, -0.35], half: [1.5, 0.62, 1.1], cut: [0.45, 0.3] } }),
  pencils, edges: edgesFor(CUBES.length),
  ground: { cast: 0.3, reach: 0.6, tint: ['#b8a888', '#98a8b0', '#c8b890'], tintShare: 0.26 },
}
const FEW = [{ c: [0.42, 0.47, 1.62], t: [-0.42, 0, 0], r: 0.47 }, { c: [1.5, 0.47, 0.98], t: [0.3, 0, 0], r: 0.47 }]
const bold = { color: ['#5a5348', '#6c6456', '#47423a'], w: 3, search: 0.2, press: 0.9 }
export const small = {
  aspect: 1, seed: 5,
  camera: { eye: [0, 8.8, 12.1], at: [0.18, 0.46, 0.16], fov: 18.5 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.08], step: 0.85,
  shapes: shapes({ cubes: FEW, turn: -0.55, grain: 11, holes: 0.72, cloth: 11, block: { at: [-0.3, 0.74, -0.45], half: [1.38, 0.74, 1.05], cut: [0.1, 0.05] } }).replace('u.contrast=1.20', 'u.contrast=1.75').replace('u.lift+=a.y>.75?.05-', 'u.lift+=-.05;u.lift+=a.y>.75?.12-'),
  pencils, edges: Object.fromEntries(Object.entries(edgesFor(FEW.length)).map(([k, e]) => [k, e.with ? { ...bold, with: e.with } : { ...e, press: 0.6, w: 2 }])), voice: { amount: 0.5, hide: 0.4 }, ground: { cast: 0.06, amount: 0.45, reach: 0.5, tint: ['#b8a888', '#98a8b0'] },
}
