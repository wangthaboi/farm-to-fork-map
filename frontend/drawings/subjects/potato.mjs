// POTATO: uneven potatoes from the hills, one cut in half. c = middle, turn = [yaw, pitch, roll], r = half sizes, cut = way the cut face looks.
const HEAP = [
  { c: [-0.80, 0.80, -0.72], turn: [0.30, 0.10, 0.4], r: [1.22, 0.84, 0.93], k: 1 },
  { c: [1.32, 0.64, -0.42], turn: [-0.75, -0.06, 1.9], r: [0.92, 0.66, 0.76], k: 4 },
  { c: [0.20, 0.66, 1.02], turn: [0.16, 0.0, 0.8], r: [1.02, 0.70, 0.78], k: 7, cut: [-0.14, 0.70, 0.70] },
]
const vec = (a) => `vec3(${a.map((x) => Number(x).toFixed(4)).join(',')})`, unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }
const arr = (t, name, l) => `const ${t} ${name}[${l.length}]=${t}[${l.length}](${l.join(',')});\n`
const shapes = (H) => `const int NP=${H.length};\n` + arr('vec3', 'Pc', H.map((h) => vec(h.c))) + arr('vec3', 'Pt', H.map((h) => vec(h.turn))) + arr('vec3', 'Pr', H.map((h) => vec(h.r))) + arr('vec4', 'Pn', H.map((h) => `vec4(${vec(unit(h.cut ?? [0, 1, 0]))},${h.cut ? '1.' : '0.'})`)) + arr('float', 'Pk', H.map((h) => h.k.toFixed(1))) + /* glsl */ `
mat3 lay(float yaw,float pitch){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);vec3 x=vec3(a*c,d,-b*c),z=normalize(cross(x,vec3(0,1,0)));return mat3(x,cross(z,x),z);}
int gK; vec3 gQ; float gD,gC; // which potato, the place in its own space, depth under the skin, cut
vec3 loc(vec3 p,int i){vec3 q=(p-Pc[i])*lay(Pt[i].x,Pt[i].y);q.yz=rot(Pt[i].z)*q.yz;return q;}
// eyes: small hollows with a raised brow on one side. x = hollow, y = brow, z = the dark crease
vec3 eyes(vec3 q,vec3 r,float k){vec3 w=normalize(q/r),o=vec3(0); for(int j=O;j<11;j++){float t=float(j)+.5,y=1.-t*2./11.,a=t*2.4+k; vec3 e=normalize(vec3(y,sqrt(1.-y*y)*vec2(cos(a),sin(a)))+(h33(vec3(t,k,2.))-.5)*.5);
  vec3 v=(w-e)*r; float l2=dot(v,v); if(l2>.12||dot(w,e)<0.)continue; float sz=.8+.5*h11(t+k); vec3 up=normalize(vec3(1,0,0)-e*e.x+vec3(0,.001,0)); float b=dot(v,up)/sz,s=dot(v,cross(e,up))/sz,l=length(vec2(b,s*.72));
  o.x+=exp(-l*l/.0085)*sz; float arc=b-.075+s*s*2.6; o.y+=exp(-arc*arc/.0011)*smoothstep(.22,.08,abs(s))*sz; float cr=b-.028+s*s*2.2; o.z+=exp(-cr*cr/.00016)*smoothstep(.15,.06,abs(s));}
 return o;}
float skinD(vec3 p){float best=9.; gD=9.;gC=-1.;gK=0;gQ=p; for(int i=O;i<NP;i++){vec3 q=loc(p,i),r=Pr[i]; vec3 s=q; s.yz*=1.+.13*q.x/r.x; float d=sdEll(s,r)*.92,c=Pn[i].w>.5?dot(p-Pc[i],Pn[i].xyz):-1.,m=max(d,c); if(m<best){best=m;gD=d;gC=c;gK=i;gQ=q;}}
 if(best>.35)return best-.12; float k=Pk[gK]; vec3 e=eyes(gQ,Pr[gK],k); gD-=.20*(vnoise(gQ*1.35+k)-.5)+.055*(vnoise(gQ*3.4+k)-.5)-.050*e.x+.026*e.y; if(gC>-.9)gC-=.010*vnoise(p*6.); return smax(gD,gC,.018);}
vec2 map(vec3 p){float d=skinD(p);return vec2(d,1.+2.*float(gK)+(gC>gD?1.:0.));}
float bump(vec3 p,float id){if(mod(id,2.)<.5)return .006*vnoise(p*24.)+.004*vnoise(p*60.); vec3 c=cell3(p*11.); return .014*vnoise(p*9.)+.010*vnoise(p*22.)+.008*vnoise(p*48.)-(c.z>.6?.010*smoothstep(.2,.05,c.x):0.);}
void skin(inout Surf u,vec3 p,vec3 n){ vec3 q=gQ,ax=lay(Pt[gK].x,Pt[gK].y)[0]; float k=Pk[gK]; vec3 e=eyes(q,Pr[gK],k);
 float tone=vnoise(q*1.7+k),gold=smoothstep(.45,.75,vnoise(q*2.3+k*2.)),soil=smoothstep(.56,.74,vnoise(q*2.6+k*3.)*.7+.3*vnoise(q*11.)),net=vnoise(vec3(q.x*9.,q.yz*17.));
 u.deep=rgb(0x54331a);u.dark=rgb(0x936435);u.mid=rgb(0xc7985a);u.light=rgb(0xe6c388);u.hi=rgb(0xfdf0d2);u.refl=rgb(0xd39c58);
 u.mid=mix(u.mid,rgb(0xb98648),tone);u.light=mix(u.light,rgb(0xdab070),tone*.8);u.mid=mix(u.mid,rgb(0xd49c48),gold*.7);u.light=mix(u.light,rgb(0xefc678),gold*.7);
 u.dark=mix(u.dark,rgb(0x6e4c30),soil);u.mid=mix(u.mid,rgb(0x97714a),soil*.85);u.light=mix(u.light,rgb(0xbb966a),soil*.8);
 vec3 c=cell3(q*8.5+k),c2=cell3(q*17.+k); float fl=smoothstep(.20,.10,c.x)*step(.52,c.z)+.7*smoothstep(.24,.12,c2.x)*step(.6,c2.z); fl=sat(fl);
 u.lift=-.10-.26*fl-.24*e.z-.13*e.x+.10*e.y+(net-.5)*.34-.06*soil; u.mid=mix(u.mid,rgb(0x8a5a2c),fl*.7);u.light=mix(u.light,rgb(0xb08048),fl*.7);
 u.gloss=.42*(1.-.8*soil)*(1.-fl);u.gpow=12.;u.contrast=1.35;u.detail=1.15;u.reflA=.5;u.len=.42;u.fine=.55;u.top=.88;
 vec3 d0=normalize(cross(n,ax)+.001); float tw=(vnoise(q*2.6)-.5)*1.5+(vnoise(q*9.)-.5)*.6; u.dir=d0*cos(tw)+cross(n,d0)*sin(tw);}
void flesh(inout Surf u,vec3 p,vec3 N){ // cream-yellow and moist, a slightly glassy ring near the skin, a faint star in the middle
 vec3 c=Pc[gK],X=normalize(cross(vec3(0,1,0),N)),Y=cross(N,X); vec2 q=vec2(dot(p-c,X),dot(p-c,Y)); float r=length(q),a=atan(q.y,q.x),dep=-gD+.05*(vnoise2(q*3.)-.5)+.012*(vnoise2(q*14.)-.5);
 u.deep=rgb(0xb98c3c);u.dark=rgb(0xdcb458);u.mid=rgb(0xf0d27c);u.light=rgb(0xfbe9ac);u.hi=rgb(0xfffcea);u.refl=rgb(0xf0d484);
 float ring=exp(-pow((dep-.115)/.017,2.))*(.55+.45*vnoise2(vec2(a*3.,2.))),cor=smoothstep(.11,.08,dep); float star=smoothstep(.44,.62,vnoise2(vec2(a*1.6,r*2.4)+3.)*.6+.4*vnoise2(q*5.)+.25*smoothstep(.5,.0,length(q*vec2(.6,1.1)))-.05)*smoothstep(.75,.35,r);
 u.mid=mix(u.mid,rgb(0xcfa446),ring*.95);u.light=mix(u.light,rgb(0xe2bd62),ring*.9);u.light=mix(u.light,rgb(0xeed084),star*.9);u.mid=mix(u.mid,rgb(0xdcb75c),star*.8);
 u.light=mix(u.light,rgb(0xfbe9b0),cor*.7);
 vec4 c1=cell2(q*13.+2.); float dt=smoothstep(.16,.06,c1.x)*step(.62,c1.z); float st=vnoise2(vec2(dot(q,vec2(.8,.6))*5.,dot(q,vec2(-.6,.8))*30.))-.5;
 float knife=vnoise2(vec2(dot(q,vec2(.95,.3))*1.5,dot(q,vec2(-.3,.95))*22.))-.5; u.lift=.045-.20*ring-.09*star-.18*dt+.12*st+.12*knife+.12*(vnoise2(q*2.6)-.5); float rim=smoothstep(.026,.008,dep); u.lift-=.42*rim;u.mid=mix(u.mid,rgb(0xa06a30),rim);u.light=mix(u.light,rgb(0xc08a4c),rim);
 vec2 gq=rot(.5)*q; u.gloss=.10+.75*smoothstep(.60,.80,.55*vnoise2(gq*vec2(6.,13.)+5.)+.30*vnoise2(rot(.8)*q*17.)+.15*vnoise2(rot(1.9)*q*34.));u.gpow=30.;u.contrast=.72;u.detail=1.1;u.reflA=.12;u.top=.90; float tw=(vnoise2(q*2.2)-.5)*1.; vec2 d=normalize(vec2(.8,.6)); d=rot(tw)*d; if(dep<.16)d=normalize(vec2(-q.y,q.x)); u.dir=X*d.x+Y*d.y;u.len=.46;u.fine=.7;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){skinD(p); if(mod(id,2.)<.5){flesh(u,p,Pn[gK].xyz);return;} skin(u,p,n); LIFT}`
const PENCILS = ['#fffcf0', '#fdf3d0', '#f9e8ae', '#f2d888', '#e4c066', '#f0d6a4', '#e4c088', '#d6a868', '#c8944e', '#b67e3e', '#a06a30', '#875426', '#6c401e', '#4e2e16', '#33200f', '#c09c70', '#a07c54', '#80603e', '#d8a04a', '#94683a']
const E = { color: ['#6a4220', '#85562a', '#4e2e16'], w: 2 }, F = { color: ['#94622c', '#a87438'], w: 1.8, search: 0, press: 0.6 }
const PAIR = [
  { c: [-0.42, 0.80, -0.66], turn: [0.36, 0.10, 0.4], r: [1.12, 0.84, 0.90], k: 1 },
  { c: [0.44, 0.68, 0.62], turn: [0.16, 0.0, 0.8], r: [0.98, 0.72, 0.80], k: 7, cut: [-0.12, 0.66, 0.74] },
]
export const small = {
  aspect: 1, seed: 11, step: 0.85,
  camera: { eye: [0, 8.6, 12.0], at: [-0.08, 0.72, -0.1], fov: 13.4 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1],
  shapes: shapes(PAIR).replace('LIFT', 'u.lift+=.06;'), pencils: PENCILS,
  edges: { 1: { ...E, search: 0 }, 3: { with: [4], ...E, search: 0 }, 4: F }, ground: { cast: 0, amount: 0 },
}
export default {
  aspect: 0.74, seed: 11, step: 0.85,
  camera: { eye: [0, 9.0, 11.7], at: [0.08, 0.62, 0.02], fov: 20.2 },
  light: [-0.42, 1, 0.38], shadowLight: [-0.26, 1, -0.1],
  shapes: shapes(HEAP).replace('LIFT', ''), pencils: PENCILS,
  edges: { 1: E, 3: E, 5: { with: [6], ...E }, 6: F },
  ground: { cast: 0.2, reach: 0.8, tint: ['#d09c50', '#b88040', '#dcb068'], tintShare: 0.24 },
}
