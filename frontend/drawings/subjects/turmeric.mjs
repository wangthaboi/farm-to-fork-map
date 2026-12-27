// TURMERIC: slim fresh fingers crossing each other, two of them cut, one slice.
// A finger is a chain of links [ax,ay,az, bx,by,bz, r at a, r at b]; cut = where it is cut (point, direction).
const FINGERS = [
  { links: [[-1.92, 0.25, -0.62, -1.20, 0.26, -0.80, 0.21, 0.25], [-1.16, 0.26, -0.81, -0.40, 0.26, -0.78, 0.26, 0.26], [-0.36, 0.26, -0.78, 0.40, 0.26, -0.98, 0.26, 0.25], [0.44, 0.25, -1.00, 1.02, 0.27, -1.36, 0.24, 0.18], [-0.86, 0.28, -0.98, -0.72, 0.34, -1.30, 0.18, 0.15]] },
  { links: [[-1.00, 0.27, 0.62, -0.62, 0.40, 0.10, 0.23, 0.26], [-0.60, 0.41, 0.07, -0.22, 0.66, -0.52, 0.27, 0.27], [-0.20, 0.67, -0.55, 0.12, 0.78, -1.12, 0.26, 0.25], [0.13, 0.78, -1.15, 0.52, 0.76, -1.66, 0.24, 0.17], [-0.70, 0.36, 0.20, -1.06, 0.38, -0.06, 0.18, 0.14]] },
  { links: [[1.98, 0.27, -0.72, 1.64, 0.28, -0.16, 0.20, 0.27], [1.62, 0.28, -0.13, 1.18, 0.29, 0.40, 0.29, 0.30], [1.16, 0.29, 0.43, 0.62, 0.29, 0.98, 0.30, 0.30], [1.36, 0.30, 0.10, 0.94, 0.38, -0.18, 0.20, 0.16]], cut: [0.66, 0.29, 0.92, -0.46, 0.36, 0.81] },
  { links: [[-2.12, 0.24, 0.88, -1.72, 0.23, 1.12, 0.14, 0.22], [-1.70, 0.23, 1.13, -1.00, 0.24, 1.34, 0.24, 0.26], [-0.98, 0.24, 1.35, -0.14, 0.24, 1.52, 0.25, 0.26], [-1.34, 0.24, 1.38, -1.50, 0.20, 1.70, 0.17, 0.14]], cut: [-0.28, 0.24, 1.49, 0.62, 0.36, 0.70] },
]
const flat = (F) => { const all = F.flatMap((f) => f.links), v = (a, m) => `vec${m}(${a.map((x) => Number(x).toFixed(3)).join(',')})`, arr = (name, m, l) => `const vec${m} ${name}[${l.length}]=vec${m}[${l.length}](${l.map((a) => v(a, m)).join(',')});\n`
  return arr('Ha', 4, all.map((s) => [s[0], s[1], s[2], s[6]])) + arr('Hb', 4, all.map((s) => [s[3], s[4], s[5], s[7]])) + `const int NL=${all.length};\nconst int LAST[${all.length}]=int[${all.length}](${F.flatMap((f, j) => f.links.map((_, i) => (i === f.links.length - 1 ? j : -1))).join(',')});\n`
    + arr('Cp', 3, F.map((f) => f.cut?.slice(0, 3) ?? [0, -9, 0])) + arr('Cn', 3, F.map((f) => { const c = f.cut?.slice(3) ?? [0, 1, 0], l = Math.hypot(...c); return c.map((x) => x / l) })) }
const FORM = /* glsl */ `
float gS,gI,gH,gD; vec3 gA; // along the finger, which link, share of the link, depth under the skin, direction
float rings(float s,float i,vec3 p,out float f,out float amp){float ph=s/.108+i*.37+1.1*vnoise(p*2.1)+.30*vnoise(p*7.); f=fract(ph); float hh=h11(floor(ph)*3.7+i*5.); amp=(.32+.68*hh)*smoothstep(.12,.42,vnoise(p*4.+floor(ph)*7.)); return f*smoothstep(1.,.84,f);}
// the bare fingers: one loop over all links; returns distance to the nearest finger (cut included) and its number
float gC; int gK;
vec2 fingers(vec3 p){ float best=9.,d=9.,near=9.,tI=0.,tH=0.,tS=0.;vec3 tA=vec3(1,0,0); int k=0; gC=-1.;gK=0;gD=9.;
 for(int i=O;i<NL;i++){vec3 a=Ha[i].xyz,b=Hb[i].xyz,q=p-a,e=b-a;float L=length(e),h=sat(dot(q,e)/(L*L)); float R=mix(Ha[i].w,Hb[i].w,h)*(.95+.07*sin(PI*h)),x=length(q-e*h)-R;
  if(x<near){near=x;tI=float(i);tH=h;tA=e/L;tS=dot(q,tA);} d=smin(d,x,.09);
  if(LAST[i]>-1){int j=LAST[i]; float c=Cp[j].y<-1.?-1.:dot(p-Cp[j],Cn[j]),m=max(d,c); if(m<best){best=m;gC=c;gK=j;gD=d;gI=tI;gH=tH;gA=tA;gS=tS;} d=9.;near=9.;}}
 return vec2(best,float(gK));}
float knobbly(vec3 p){float d=fingers(p).x; if(d>.3)return d-.06; float f,am; float rg=rings(gS,gI,p,f,am); float w=.055*(vnoise(p*3.+3.)-.5)+.030*(vnoise(p*7.)-.5)+.017*rg*am; gD-=w; gC-=.014*vnoise(p*7.); return smax(gD,gC,.016);}
vec3 rootlet(vec3 p){return cell3(p*5.2+3.);} // small scars and stubs where thin roots grew
`
const LOOK = /* glsl */ `
void fingerSkin(inout Surf u,vec3 p,vec3 n){ float f,am; rings(gS,gI,p,f,am); vec3 A=normalize(gA-n*dot(gA,n)),C=cross(n,A);
 float fib=vnoise(vec3(dot(p,gA)*5.,dot(p,cross(gA,vec3(0,1,0)))*28.,p.y*28.)),pat=vnoise(p*2.6+1.),dry=smoothstep(.50,.72,vnoise(p*4.1+8.)*.75+.25*vnoise(p*15.)),org=smoothstep(.5,.78,vnoise(p*3.1+20.));
 int i=int(gI+.5); float tip=smoothstep(.72,1.,gH)*step(Hb[i].w,.185);
 u.deep=rgb(0x3c1808);u.dark=rgb(0x7a390c);u.mid=rgb(0xb06018);u.light=rgb(0xd98f36);u.hi=rgb(0xfce2b0);u.refl=rgb(0xd87420);
 u.mid=mix(u.mid,rgb(0x9c4f16),pat);u.light=mix(u.light,rgb(0xc67a2c),pat*.8); u.mid=mix(u.mid,rgb(0xcc6810),org*.9);u.light=mix(u.light,rgb(0xee9a2c),org*.9);
 u.dark=mix(u.dark,rgb(0x5a3214),dry);u.mid=mix(u.mid,rgb(0x8c5a2a),dry*.75);u.light=mix(u.light,rgb(0xb98a50),dry*.7);
 u.mid=mix(u.mid,rgb(0xe28a26),tip*.7);u.light=mix(u.light,rgb(0xf6c060),tip*.7);
 float line=sat(smoothstep(.86,.97,f)+smoothstep(.14,.0,f))*am,lip=smoothstep(.50,.78,f)*smoothstep(.92,.82,f)*am;
 u.lift=-.10-.32*line+.15*lip+(fib-.5)*.30; u.mid=mix(u.mid,rgb(0x6e3812),line*.75);u.light=mix(u.light,rgb(0x9a5a22),line*.7);
 vec3 c=rootlet(p); if(c.z>.55){float o=smoothstep(.17,.11,c.x),r=exp(-pow((c.x-.19)/.04,2.)); u.lift+=-.30*o+.16*r;u.mid=mix(u.mid,rgb(0x6a3a18),o);line=max(line,o);}
 u.gloss=.42*(1.-.7*dry);u.gpow=15.;u.contrast=1.35;u.detail=1.2;u.reflA=.5;u.len=.32;u.fine=.6;u.top=.88;
 float tw=(vnoise(p*5.)-.5)*.8; u.dir=line>.4?C:A*cos(tw)+C*sin(tw);}
void cutFace(inout Surf u,vec3 p,vec3 N,vec3 c){ // deep glowing orange, moist: a darker ring near the skin, a warmer heart with fibre dots
 vec3 X=normalize(cross(abs(N.y)<.9?vec3(0,1,0):vec3(0,0,1),N)),Y=cross(N,X); vec2 q=vec2(dot(p-c,X),dot(p-c,Y)); float dep=-gD+.014*(vnoise2(q*11.)-.5),r=length(q);
 u.deep=rgb(0x9c3203);u.dark=rgb(0xc94c02);u.mid=rgb(0xe86c06);u.light=rgb(0xf98e14);u.hi=rgb(0xffdc9c);u.refl=rgb(0xf58c1c);
 float cor=smoothstep(.078,.055,dep),line=exp(-pow((dep-.068)/.010,2.)); u.light=mix(u.light,rgb(0xfba023),cor);u.mid=mix(u.mid,rgb(0xee7e0e),cor);
 vec4 c1=cell2(q*26.+3.); float dots=smoothstep(.32,.12,c1.x)*step(.35,c1.z),st=vnoise2(vec2(atan(q.y,q.x)*8.,r*8.))-.5;
 u.lift=.02+.10*(1.-smoothstep(.55,.95,N.y))-.34*line-.24*dots*(1.-.5*cor)+st*.26+.24*(vnoise2(q*7.)-.5)-.09*(1.-cor); u.mid=mix(u.mid,rgb(0xd9600a),max(line,dots*.6));
 float rim=smoothstep(.022,.007,dep); u.lift-=.45*rim;u.mid=mix(u.mid,rgb(0x8f4a14),rim);u.light=mix(u.light,rgb(0xb8702a),rim);
 u.gloss=.35+1.1*smoothstep(.55,.75,vnoise2(q*10.+5.));u.gpow=30.;u.contrast=.8;u.detail=1.1;u.reflA=.15;u.dir=normalize(X*q.x+Y*q.y+X*.001);u.len=.28;u.fine=.9;u.top=.95;}
float skinBump(vec3 p){vec3 c=rootlet(p); return (c.z>.55?.030*smoothstep(.22,.08,c.x):0.)+ .013*vnoise(p*15.)+.011*vnoise(p*34.)+.006*vnoise(p*70.);}
`
const PENCILS = ['#fff6dc', '#fde6ae', '#f9cf74', '#fbb63c', '#f89c1e', '#f0800e', '#e06808', '#cc5206', '#aa3e06', '#e4a850', '#cc8a38', '#b47026', '#98561a', '#7c4212', '#60300e', '#44200a', '#2e1508', '#a87a44', '#845c30', '#c89c60']
const E = { color: ['#5e300e', '#7a4212', '#44200a'], w: 2 }, F = { color: ['#a04808', '#8a4210'], w: 1.8, search: 0, press: 0.6 }
const SHORT = [
  { links: [[0.92, 0.32, -0.42, 0.52, 0.33, 0.02, 0.25, 0.33], [0.50, 0.33, 0.04, -0.12, 0.34, 0.72, 0.35, 0.36], [0.60, 0.40, 0.18, 1.00, 0.46, 0.38, 0.23, 0.20]], cut: [-0.04, 0.34, 0.64, -0.36, 0.42, 0.84] },
  { links: [[-1.02, 0.32, -0.12, -0.60, 0.33, -0.44, 0.25, 0.32], [-0.58, 0.33, -0.46, 0.02, 0.34, -0.80, 0.33, 0.32], [0.04, 0.34, -0.82, 0.42, 0.36, -1.14, 0.31, 0.23]] },
]
export const small = {
  aspect: 1, seed: 8, step: 0.8,
  camera: { eye: [0, 10.2, 10.2], at: [0.0, 0.32, -0.12], fov: 11.2 },
  light: [-0.42, 1, 0.36], shadowLight: [-0.26, 1, -0.1],
  shapes: flat(SHORT) + FORM + `
vec2 map(vec3 p){float d=knobbly(p);return vec2(d,1.+2.*float(gK)+(gC>gD?1.:0.));}
` + LOOK + `
float bump(vec3 p,float id){return mod(id,2.)<.5?.007*vnoise(p*28.):skinBump(p);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){knobbly(p);if(mod(id,2.)<.5){cutFace(u,p,Cn[gK],Cp[gK]);u.lift+=.04;return;}fingerSkin(u,p,n);u.lift+=.05;}`,
  pencils: PENCILS, edges: { 1: { with: [2], ...E, search: 0 }, 2: F, 3: { ...E, search: 0 } }, ground: { cast: 0, amount: 0 },
}
export default {
  aspect: 0.76, seed: 8, step: 0.8,
  camera: { eye: [0, 10.2, 10.2], at: [0.0, 0.32, 0.08], fov: 20.8 },
  light: [-0.42, 1, 0.36], shadowLight: [-0.26, 1, -0.1],
  shapes: flat(FINGERS) + FORM + /* glsl */ `
const vec3 S0=vec3(1.42,.10,1.40),SN=normalize(vec3(.10,.96,.26));
float slab(vec3 p,out float c){vec3 q=p-S0;float h=dot(q,SN);vec3 l=q-SN*h; gD=length(l*vec3(1.,1.,1.08))-.325-.05*(vnoise(p*3.+1.)-.5)*2.; c=abs(h)-.072-.012*vnoise(p*7.); return smax(gD,c,.02);}
vec2 map(vec3 p){float d=knobbly(p); vec2 r=vec2(d,1.+2.*float(gK)+(gC>gD?1.:0.)); float c,s=slab(p,c); return U(r,vec2(s,c>gD?10.:9.));}
` + LOOK + /* glsl */ `
float bump(vec3 p,float id){return mod(id,2.)<.5?.007*vnoise(p*28.)+.004*vnoise(p*70.):skinBump(p);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id>8.5){float c;slab(p,c); if(id>9.5){cutFace(u,p,SN,S0);return;} float d=gD;gA=SN;gS=dot(p-S0,SN);gI=0.;gH=.2;fingerSkin(u,p,n);return;}
 knobbly(p); if(mod(id,2.)<.5){cutFace(u,p,Cn[gK],Cp[gK]);return;} fingerSkin(u,p,n);}`,
  pencils: PENCILS,
  edges: { 1: E, 3: E, 5: { with: [6], ...E }, 6: F, 7: { with: [8], ...E }, 8: F, 9: { with: [10], ...E }, 10: F },
  ground: { cast: 0.16, reach: 0.5, tint: ['#e8881c', '#c86a14', '#f0a840'], tintShare: 0.28 },
}
