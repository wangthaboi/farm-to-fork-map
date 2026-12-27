// GINGER: a fresh branching hand, one finger cut across, a small cut piece beside it.
// Each knob is a swollen link from a to b; links meet in pinched joints. [ax,ay,az, bx,by,bz, r at a, r at b]
const HAND = [
  [-1.22, 0.33, 0.36, -0.80, 0.35, 0.22, 0.37, 0.43], [-0.62, 0.38, 0.18, -0.14, 0.40, 0.00, 0.46, 0.49], [0.04, 0.40, -0.02, 0.48, 0.39, -0.14, 0.48, 0.45], [0.66, 0.37, -0.18, 1.02, 0.35, -0.30, 0.41, 0.38],
  [1.18, 0.33, -0.36, 1.50, 0.34, -0.52, 0.33, 0.27], [1.16, 0.30, -0.16, 1.62, 0.28, 0.14, 0.30, 0.25],
  [-0.56, 0.42, -0.14, -0.80, 0.50, -0.58, 0.36, 0.38], [-0.82, 0.56, -0.74, -0.66, 0.66, -1.16, 0.33, 0.29], [-1.02, 0.50, -0.56, -1.34, 0.52, -0.82, 0.26, 0.21],
  [0.26, 0.44, -0.42, 0.40, 0.52, -0.84, 0.34, 0.34], [0.46, 0.58, -1.00, 0.24, 0.68, -1.38, 0.29, 0.24],
  [0.84, 0.40, -0.54, 1.12, 0.46, -0.92, 0.29, 0.28], [1.18, 0.48, -1.02, 1.52, 0.52, -1.16, 0.24, 0.20],
  [0.16, 0.36, 0.30, 0.36, 0.34, 0.74, 0.40, 0.40], [0.42, 0.33, 0.90, 0.52, 0.33, 1.36, 0.37, 0.36],
  [-0.58, 0.31, 0.50, -0.56, 0.29, 0.86, 0.35, 0.31], [-0.52, 0.28, 0.96, -0.30, 0.29, 1.16, 0.26, 0.21],
  [-1.32, 0.30, 0.50, -1.62, 0.27, 0.80, 0.32, 0.30], [-1.68, 0.26, 0.92, -1.58, 0.26, 1.24, 0.27, 0.22],
  [-1.42, 0.34, 0.22, -1.84, 0.36, 0.02, 0.29, 0.27], [-1.92, 0.38, -0.08, -2.02, 0.46, -0.36, 0.25, 0.20],
]
const PIECE = [[1.24, 0.27, 1.56, 1.66, 0.27, 1.42, 0.33, 0.33], [1.78, 0.28, 1.32, 2.02, 0.34, 1.06, 0.27, 0.22], [1.62, 0.26, 1.60, 1.86, 0.24, 1.80, 0.22, 0.19]]
const list = (name, a, k) => `const vec4 ${name}[${a.length}]=vec4[${a.length}](${a.map((s) => `vec4(${s.slice(k * 3, k * 3 + 3).map((x) => x.toFixed(3)).join(',')},${s[6 + k].toFixed(3)})`).join(',')});\n`
const body = (H, P, cut) => list('Ha', [...H, ...P], 0) + list('Hb', [...H, ...P], 1) + `const int NH=${H.length},NS=${H.length + P.length};\n` + /* glsl */ `
// what the last call found: along the finger (length), its direction, which link, share of the link, depth under the skin
float gS,gI,gH,gD; vec3 gA; float gF;
float rings(float s,float i,vec3 p,out float f,out float amp){float ph=s/.145+i*.37+.85*vnoise(p*1.7)+.22*vnoise(p*6.); f=fract(ph); float hh=h11(floor(ph)*3.7+i*5.); amp=(.30+.70*hh*hh)*smoothstep(.15,.45,vnoise(p*3.3+floor(ph)*7.)); return f*smoothstep(1.,.86,f);}
float root(vec3 p,int i0,int i1,float k){float d=9.,near=9.; for(int i=i0;i<i1;i++){vec3 a=Ha[i].xyz,b=Hb[i].xyz,q=p-a,e=b-a;float L=length(e),h=sat(dot(q,e)/(L*L));
  vec3 w=q-e*h; w.y*=1.24; float R=mix(Ha[i].w,Hb[i].w,h)*(.86+.21*sin(PI*sat(h*.9+.05))); float x=length(w)-R; if(x<near){near=x;gI=float(i);gH=h;gA=e/L;gS=dot(q,gA);} d=smin(d,x,k);}
 return d;}
const vec3 SC[3]=vec3[3](vec3(-.40,.80,.10),vec3(.62,.76,-.08),vec3(-1.02,.70,.24));
float scar(vec3 p){float m=9.;for(int i=O;i<3;i++)m=min(m,length((p-SC[i])*vec3(1.,.6,1.))/(.135-.02*float(i)));return m+.25*(vnoise(p*9.)-.5);} // where a stem broke off
float knobbly(vec3 p,int i0,int i1){float d=root(p,i0,i1,.085); if(d>.3)return d-.08; float f,am; float rg=rings(gS,gI,p,f,am); gF=f;
 d-=.13*(vnoise(p*2.5+3.)-.5)+.045*(vnoise(p*6.)-.5)+.024*rg*am; float c=scar(p); d+=.045*smoothstep(1.05,.75,c)-.030*exp(-pow((c-1.1)/.16,2.)); return d;}
` + cut
const LOOK = /* glsl */ `
void fingerSkin(inout Surf u,vec3 p,vec3 n){ float f,am,rg=rings(gS,gI,p,f,am); vec3 A=normalize(gA-n*dot(gA,n)),C=cross(n,A);
 float fib=vnoise(vec3(dot(p,gA)*4.,dot(p,cross(gA,vec3(0,1,0)))*26.,p.y*26.)),pat=vnoise(p*2.4+1.),dry=smoothstep(.50,.68,vnoise(p*3.7+8.)*.75+.25*vnoise(p*14.)),tip=smoothstep(.55,1.,gH)*step(.27,1.-Hb[int(gI+.5)].w+.0);
 u.deep=rgb(0x5c3414);u.dark=rgb(0x9c6426);u.mid=rgb(0xcf9a48);u.light=rgb(0xebc67e);u.hi=rgb(0xfff4d8);u.refl=rgb(0xd89c50);
 u.mid=mix(u.mid,rgb(0xc48838),pat);u.light=mix(u.light,rgb(0xe0b264),pat*.8);
 u.dark=mix(u.dark,rgb(0x764418),dry);u.mid=mix(u.mid,rgb(0xa06c34),dry*.8);u.light=mix(u.light,rgb(0xc4945a),dry*.75);
 float bud=tip*step(Hb[int(gI+.5)].w,.262); u.mid=mix(u.mid,rgb(0xdb9a70),bud*.7);u.light=mix(u.light,rgb(0xf0bd98),bud*.7);u.dark=mix(u.dark,rgb(0xa8603c),bud*.6);
 float line=smoothstep(.93,.985,f)+smoothstep(.10,.0,f); line=sat(line)*am; float lip=smoothstep(.62,.86,f)*smoothstep(.97,.9,f)*am;
 u.lift=-.12-.18*line+.13*lip+(fib-.5)*.34; u.mid=mix(u.mid,rgb(0x9a6430),line*.6);u.light=mix(u.light,rgb(0xb98548),line*.6);
 float c=scar(p); if(c<1.3){float k=smoothstep(1.1,.9,c),e=exp(-pow((c-1.12)/.12,2.)); float w=.5+.5*sin(c*22.+vnoise(p*16.)*3.); u.dark=mix(u.dark,rgb(0x6a3e18),k);u.mid=mix(u.mid,rgb(0x9c6a34),k);u.light=mix(u.light,rgb(0xc49a62),k);u.lift+=k*(-.12+.16*w)+.14*e;line=max(line,step(.2,k));}
 float fl=vnoise(vec3(dot(p,gA)*3.,dot(p,C)*8.,p.y*5.)+2.); u.lift+=.16*(smoothstep(.45,.62,fl)-.5);
 u.gloss=.55*(1.-.7*dry);u.gpow=16.;u.contrast=1.45;u.detail=1.25;u.reflA=.45;u.len=.38;u.fine=.6;u.top=.88;
 float tw=(vnoise(p*5.)-.5)*.9; vec3 D=line>.35?C:A; u.dir=D*cos(tw)+cross(n,D)*sin(tw); if(line>.35)u.dir=C;}
void cutFace(inout Surf u,vec3 p,vec3 N,vec3 c){ // moist flesh: a ring near the skin, fibre dots, a few wet glints
 vec3 X=normalize(cross(vec3(0,1,0),N)),Y=cross(N,X); vec2 q=vec2(dot(p-c,X),dot(p-c,Y)); float dep=-gD+.012*(vnoise2(q*9.)-.5); float r=length(q);
 u.deep=rgb(0xb98a34);u.dark=rgb(0xdcb350);u.mid=rgb(0xf0d47c);u.light=rgb(0xfaeaa8);u.hi=rgb(0xfffdee);u.refl=rgb(0xf4dc8c);
 float cor=smoothstep(.085,.06,dep),line=exp(-pow((dep-.075)/.011,2.)); u.light=mix(u.light,rgb(0xfdf3c8),cor); u.mid=mix(u.mid,rgb(0xf4e09c),cor);
 vec4 c1=cell2(q*21.+3.); float dots=smoothstep(.30,.12,c1.x)*step(.35,c1.z); vec4 c2=cell2(q*36.); dots=max(dots,.6*smoothstep(.3,.1,c2.x)*step(.6,c2.z));
 float st=vnoise2(vec2(atan(q.y,q.x)*9.,r*7.))-.5; u.lift=.13-.24*line-.26*dots*(1.-cor*.4)+st*.13+.12*(vnoise2(q*5.)-.5)-.05*smoothstep(.25,.0,r);
 u.mid=mix(u.mid,rgb(0xe3b954),max(line,dots)*.7); float rim=smoothstep(.022,.008,dep); u.lift-=.45*rim;u.mid=mix(u.mid,rgb(0xa87030),rim);u.light=mix(u.light,rgb(0xc89050),rim);
 u.gloss=.3+.9*smoothstep(.55,.75,vnoise2(q*8.+5.));u.gpow=30.;u.contrast=.72;u.detail=1.;u.reflA=.15;u.dir=normalize(X*q.x+Y*q.y+X*.001);u.len=.3;u.fine=.9;u.top=.97;}
`
const PENCILS = ['#fffbee', '#fdf2cc', '#f9e6a4', '#f2d47c', '#e8be5c', '#f2d8a4', '#e6bf80', '#d8a75c', '#c89048', '#b47a38', '#9c642c', '#824e22', '#663a18', '#482810', '#eab694', '#d98e66', '#b86a44', '#cda46a', '#a8835a', '#7c5c38']
const KNOB = [[-0.62, 0.36, 0.10, 0.02, 0.38, 0.00, 0.40, 0.44], [0.18, 0.38, 0.02, 0.58, 0.36, 0.16, 0.43, 0.41], [-0.30, 0.44, -0.22, -0.52, 0.56, -0.72, 0.34, 0.31], [0.24, 0.46, -0.30, 0.42, 0.60, -0.78, 0.33, 0.27], [-0.78, 0.34, 0.02, -1.08, 0.36, -0.26, 0.31, 0.25], [-0.34, 0.33, 0.36, -0.44, 0.31, 0.74, 0.33, 0.27]]
export const small = {
  aspect: 1, seed: 4, step: 0.8,
  camera: { eye: [0, 10.5, 10.0], at: [-0.1, 0.42, -0.02], fov: 10.4 },
  light: [-0.42, 1, 0.36], shadowLight: [-0.26, 1, -0.1],
  shapes: body(KNOB, [KNOB[0]], /* glsl */ `
const vec3 N1=normalize(vec3(.62,.38,.72)),C1=vec3(.58,.36,.16);
vec2 map(vec3 p){float d=knobbly(p,O,NH),c=dot(p-C1,N1)-.012*vnoise(p*7.);return vec2(smax(d,c,.02),c>d?2.:1.);}
`) + LOOK + /* glsl */ `
float bump(vec3 p,float id){if(id>1.5)return .006*vnoise(p*30.);return .018*vnoise(p*12.)+.012*vnoise(p*30.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){gD=knobbly(p,O,NH); if(id>1.5){cutFace(u,p,N1,C1);u.lift+=.05;return;} fingerSkin(u,p,n);u.lift+=.05;}`,
  pencils: PENCILS, edges: { 1: { with: [2], color: ['#7a4a20', '#94602c', '#5e3616'], w: 2, search: 0 }, 2: { color: ['#94602c', '#a87434'], w: 1.8, search: 0, press: 0.6 } }, ground: { cast: 0, amount: 0 },
}
export default {
  aspect: 0.74, seed: 4, step: 0.8,
  camera: { eye: [0, 10.5, 10.0], at: [0.03, 0.32, 0.12], fov: 20.6 },
  light: [-0.42, 1, 0.36], shadowLight: [-0.26, 1, -0.1],
  shapes: body(HAND, PIECE, /* glsl */ `
const vec3 N1=normalize(vec3(.20,.46,.87)),C1=vec3(.50,.33,1.18),N2=normalize(vec3(-.58,.44,.68)),C2=vec3(1.24,.27,1.58);
vec2 map(vec3 p){
 vec2 r=vec2(9.,0.); float bd=sdBox(p-vec3(0,.45,-.1),vec3(2.45,.62,1.85),.3); if(bd>.35)r=vec2(bd,0.); else {float d=knobbly(p,O,NH); float c=dot(p-C1,N1)-.012*vnoise(p*7.); float s=smax(d,p.z>.75&&p.x<1.1&&p.x>.02?c:-1.,.02); r=vec2(s,c>d&&p.z>.75&&p.x>.02&&p.x<1.1?2.:1.);}
 bd=length(p-vec3(1.62,.3,1.45))-.80; if(bd>.3)r=U(r,vec2(bd,0.)); else {float d=knobbly(p,NH,NS); float c=dot(p-C2,N2)-.012*vnoise(p*7.); r=U(r,vec2(smax(d,c,.02),c>d?4.:3.));}
 return r;}
`) + LOOK + /* glsl */ `
float bump(vec3 p,float id){if(mod(id,2.)<.5)return .006*vnoise(p*30.)+.004*vnoise(p*70.); return .016*vnoise(p*13.)+.012*vnoise(p*30.)+.006*vnoise(p*70.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){ bool h=id<2.5; float d=knobbly(p,h?O:NH,h?NH:NS); gD=d;
 if(mod(id,2.)<.5){cutFace(u,p,h?N1:N2,h?C1:C2);return;} fingerSkin(u,p,n);}`,
  pencils: PENCILS,
  edges: { 1: { with: [2], color: ['#7a4a20', '#94602c', '#5e3616'], w: 2 }, 2: { color: ['#94602c', '#a87434'], w: 1.8, search: 0, press: 0.6 }, 3: { with: [4], color: ['#7a4a20', '#94602c', '#5e3616'], w: 2 }, 4: { color: ['#94602c', '#a87434'], w: 1.8, search: 0, press: 0.6 } },
  ground: { cast: 0.16, reach: 0.5, tint: ['#d8a24c', '#c08a3c', '#e4b868'], tintShare: 0.24 },
}
