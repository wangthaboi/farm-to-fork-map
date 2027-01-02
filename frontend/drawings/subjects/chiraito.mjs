// CHIRAITO (Swertia chirayita): a small tied bundle of the bitter hill herb: square purple-brown stems, pointed leaves in pairs, four-petalled flowers.
import { add, bez, cross, f, m3, norm, r2, rnd, v3 } from '../engine/light.mjs'
const v4 = (a) => `vec4(${a.map(f).join(',')})`, list = (t, name, l) => `const ${t} ${name}[${l.length}]=${t}[${l.length}](${l.join(',')});\n`
// The bundle lies on the ground: A = along the stems, B = to the right of them, C = up. at(t, s, h) = a place t from the foot, s to the right, h high.
const A = norm([-0.2, 0, -1]), B = [-A[2], 0, A[0]], C = [0, 1, 0], FOOT = [0.35, 0, 1.95], TIE = 0.8, at = (t, s, h) => add(add(add(FOOT, A, t), B, s), C, h)
// stem: s = how far it leans to the side at its end, t = where it ends, h = height there, nodes = where pairs of leaves stand (0 cord .. 1 end), L = length of its leaves, flowers = how many at the top
function grow({ stems, r, tieR, leafL, leafW, petal, seed = 1 }) {
  const seg = [], leaves = [], flowers = [], buds = [], H = tieR + 0.06, line = (pts, r0, r1, kind) => { for (let i = 0; i < pts.length - 1; i++) { const n = pts.length - 1; seg.push({ a: pts[i], b: pts[i + 1], r0: r0 + (r1 - r0) * (i / n), r1: r0 + (r1 - r0) * ((i + 1) / n), kind }) } }
  stems.forEach((st, i) => {
    const a = i * 2.39996 + seed, q = tieR * 0.78 * Math.sqrt((i + 0.5) / stems.length), x = Math.cos(a) * q, y = Math.sin(a) * q, t0 = at(TIE, x, H + y), foot = at(0.16 * r2(i + 60 + seed), x * 1.9 + 0.05 * r2(i + 40), Math.max(r, H + y * 1.4 - 0.05)), end = at(st.t, st.s, st.h), up = norm(add(t0, foot, -1)), d = Math.hypot(...add(end, t0, -1)), out = norm(add(A, B, st.s * 0.42 + 0.12 * r2(i + 9)))
    const c = [t0, add(t0, up, d * 0.36), add(end, out, -d * 0.36), end]; line([foot, ...Array.from({ length: 7 }, (_, k) => bez(c, k / 6))], r, r * 0.55, 0)
    st.nodes.forEach((u, j) => { const p = bez(c, u), dir = norm(add(bez(c, Math.min(1, u + 0.02)), bez(c, u - 0.02), -1)), side = norm(cross(dir, C)), top = cross(side, dir); seg.push({ a: add(p, dir, -0.02), b: add(p, dir, 0.02), r0: r * 1.3, r1: r * 1.25, kind: 0 })
      for (const g of [1, -1]) { const n = i * 31 + j * 7 + g * 3 + seed, roll = (j % 2 ? 0.5 : 0.12) * (g > 0 ? 1 : -0.35), w = add(side.map((v) => v * g * Math.cos(roll)), top, Math.sin(roll) + 0.1), L = (st.L ?? leafL) * (1 - 0.34 * u) * (0.9 + 0.2 * rnd(n)), dd = norm(add(dir.map((v) => v * (0.72 + 0.25 * r2(n + 2))), w)), nn = norm(add(add(C, w, -0.35 + 0.25 * r2(n + 5)), dir, -0.25 + 0.2 * r2(n + 6)))
        leaves.push({ c: add(p, w, r * 0.5), dir: dd, up: nn, L, W: leafW * (L / leafL) ** 0.6, k: -(0.25 + 0.3 * rnd(n + 7)), tw: 0.3 * r2(n + 8) }) } })
    for (let k = 0; k < (st.flowers ?? 0); k++) { const n = i * 17 + k * 5 + seed, u = 1 - 0.07 * k, p = bez(c, u), g = k === 0 ? 0 : k % 2 ? 1 : -1; flowers.push({ root: p, dir: out, p: add(add(add(p, out, k ? 0.26 + 0.05 * k : 0.2), B, g * (0.26 + 0.11 * Math.floor((k + 1) / 2)) + 0.06 * r2(n)), C, 0.1 + 0.12 * rnd(n + 1)), R: petal * (0.9 + 0.2 * rnd(n + 2)), turn: rnd(n + 3) * 1.57, tip: [r2(n + 4) * 0.45, r2(n + 5) * 0.35] }) }
    for (let k = 0; k < (st.buds ?? 0); k++) { const n = i * 13 + k * 3 + seed + 5, u = 0.9 - 0.1 * k, p = bez(c, u), g = (k + i) % 2 ? 1 : -1; buds.push({ root: p, dir: out, p: add(add(add(p, out, 0.42), B, g * (0.34 + 0.1 * rnd(n))), C, 0.06) }) }
  })
  // move flowers apart, so that each one shows its four petals
  for (let k = 0; k < 30; k++) for (let i = 0; i < flowers.length; i++) for (let j = i + 1; j < flowers.length; j++) { const e = flowers[i], g = flowers[j], d = add(e.p, g.p, -1), l = Math.hypot(d[0], d[2]) || 0.01, need = (e.R + g.R) * 0.98 - l; if (need > 0) { const v = [d[0] / l, 0, d[2] / l]; e.p = add(e.p, v, need * 0.25); g.p = add(g.p, v, -need * 0.25) } }
  for (const g of [...flowers, ...buds]) line([0, 1, 2, 3].map((k) => bez([g.root, add(g.root, g.dir, 0.12), add(g.p, [0, -0.14, 0.05]), add(g.p, C, -0.03)], k / 3)), r * 0.42, r * 0.34, 1)
  return { seg, leaves, flowers, buds }
}
const shapes = (o) => { const { seg, leaves, flowers, buds } = grow(o), H = o.tieR + 0.06, frame = (x, up) => { const X = norm(x), z = norm(cross(X, up)); return m3(X, cross(z, X), z) }
  const face = (g) => { const y = norm([g.tip[0], 1, 0.62 + g.tip[1]]), x = norm(cross(y, [Math.sin(g.turn), 0.1, Math.cos(g.turn)])); return m3(x, y, cross(x, y)) }
  return `const int NS=${seg.length},NL=${leaves.length},NF=${flowers.length},NB=${Math.max(buds.length, 1)};const float TR=${f(o.tieR)};\nvec3 atTie(vec3 p){return (p-${v3(at(TIE, 0, H))})*${m3(B, A, C)};}\n` +
    list('vec4', 'S0', seg.map((s) => v4([...s.a, s.r0]))) + list('vec4', 'S1', seg.map((s) => v4([...s.b, s.kind ? -s.r1 : s.r1]))) +
    list('mat3', 'LM', leaves.map((l) => frame(l.dir, l.up))) + list('vec4', 'LA', leaves.map((l) => v4([...l.c, l.L]))) + list('vec3', 'LB', leaves.map((l) => v3([l.W, l.k, l.tw]))) +
    list('mat3', 'FM', flowers.map(face)) + list('vec4', 'FA', flowers.map((g) => v4([...g.p, g.R]))) + list('vec4', 'BA', (buds.length ? buds : [{ p: [0, -9, 0], dir: [0, 1, 0] }]).map((g) => v4([...g.p, 0.07]))) + /* glsl */ `
// a stem with four edges, one of them toward the viewer; q = place across it
float stemD(vec3 p,int i,out vec2 q){vec3 a=S0[i].xyz,d=S1[i].xyz-a,v=p-a;float l=length(d),h=dot(v,d)/(l*l),hh=sat(h);d/=l;vec3 x=normalize(cross(d,vec3(0,1,0))),y=cross(x,d);v-=d*hh*l;q=vec2(dot(v,x),dot(v,y));float r=mix(S0[i].w,abs(S1[i].w),hh);
 if(S1[i].w<0.)return length(v)-r;vec2 e=abs(vec2(q.x+q.y,q.x-q.y)*.7071)-r*.62;float k=length(max(e,0.))+min(max(e.x,e.y),0.)-r*.26;float ax=abs(h-hh)*l;return length(vec2(max(k,0.),ax))+min(k,0.);}
vec3 flatten(vec3 p,int i,out float ta){vec3 q=(p-LA[i].xyz)*LM[i];float k=LB[i].y;q.yz=rot(LB[i].z*q.x)*q.yz;float g=sign(k),r=1./abs(k),a=atan(q.x,r-g*q.y);float s=a*r,h=g*(r-length(vec2(q.x,r-g*q.y)));ta=a*g;
 float e=.34*(sqrt(q.z*q.z+.0012)-.035)+.014*sin(s*8.+float(i)*2.);return vec3(s,h-e,q.z);}
float leafW(float x,float W){x=sat(x);return W*pow(max(sin(PI*pow(x*.97+.03,.66)),0.),.95)+.003;}
float leafD(vec3 p,int i){float ta;vec3 q=flatten(p,i,ta);float L=LA[i].w,x=q.x/L;float side=max(abs(q.z)-leafW(x,LB[i].x),max(-q.x,q.x-L)),sl=abs(q.y)-.008-.010*exp(-q.z*q.z*1500.)*(1.-x);
 return (length(max(vec2(side,sl),0.))+min(max(side,sl),0.))*.75;}
// a flower: four pointed petals, four thin green sepals between them, a small middle. returns distance and part (0 petal, 1 sepal, 2 middle)
vec2 petalQ(vec2 q,float turn){float a=atan(q.y,q.x)-turn,k=floor(a/1.5708+.5)*1.5708+turn;return rot(-k)*q;}
float petalW(float x){return .30*pow(max(sin(PI*pow(sat(x*.96+.04),.90)),0.),.72);}
vec2 flowerD(vec3 p,int i){float R=FA[i].w;vec3 q=(p-FA[i].xyz)*FM[i]/R;float r=length(q.xz);float cup=.10+.34*r*r-.20*r*r*r*r;
 vec2 e=petalQ(q.xz,0.);float y=q.y-cup+.5*e.y*e.y;float w=petalW(e.x);float d=length(vec2(max(max(abs(e.y)-w,e.x-1.),0.),max(abs(y)-.028,0.)));d-=.012;
 vec2 g=petalQ(q.xz,.7854);float s=length(vec2(max(max(abs(g.y)-.10*(1.-g.x*1.15),g.x-.80),0.),max(abs(q.y-.04-.12*r*r)-.02,0.)))-.014;
 float m=sdCone(q,vec3(0.,.06,0.),vec3(0.,.42,0.),.15,.05);vec3 t=vec3(g.x,q.y,g.y);m=min(m,min(sdCaps(t,vec3(.10,.10,0.),vec3(.34,.40,0.),.022),length((t-vec3(.35,.42,0.))*vec3(1.,1.,.7))-.062));
 vec2 o=vec2(d,0.);if(s<o.x)o=vec2(s,1.);if(m<o.x)o=vec2(m,2.);return vec2(o.x*R*.7,o.y);}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.),q;
 for(int i=O;i<NL;i++){float L=LA[i].w;vec3 md=LA[i].xyz+LM[i]*vec3(L*.48,L*L*.12*LB[i].y,0.);float b=length(p-md)-L*.54;if(b>.25){r=U(r,vec2(b,0.));continue;}r=U(r,vec2(leafD(p,i),5.+mod(float(i),5.)+float(i)*.001));}
 for(int i=O;i<NF;i++){float R=FA[i].w,b=length(p-FA[i].xyz)-R*1.08;if(b>.12){r=U(r,vec2(b,0.));continue;}vec2 h=flowerD(p,i);r=U(r,vec2(h.x,(h.y<.5?10.+mod(float(i),3.):h.y<1.5?14.:15.)+float(i)*.001));}
 for(int i=O;i<NB;i++){vec3 e=p-BA[i].xyz;r=U(r,vec2(sdEll(e-vec3(0.,.02,-.03),vec3(.055,.06,.095))+.006*cos(atan(e.y,e.x)*4.),16.));}
 vec3 e=atTie(p);float b=length(e)-.45;if(b>.5)r=U(r,vec2(b,0.));else{float a=atan(e.z,e.x),l=length(e.xz);float y=e.y+.02*sin(a)+.012*sin(a*2.+1.);float k=clamp(floor(y/.056+.5),-${f(o.turns ?? 2)},${f(o.turns ?? 2)});
  r=U(r,vec2((length(vec2(l-TR-.03-.008*sin(a*3.+k*2.),y-k*.056-.010*sin(a+k)))-.032)*.8,20.));
  vec3 g=e-vec3(.05,.0,TR+.07);r=U(r,vec2(min(length(g*vec3(.8,1.,1.))-.060,min(sdCaps(g,vec3(0),vec3(.24,-.12,-.08),.020),sdCaps(g,vec3(0),vec3(.13,-.28,-.06),.020))),21.));}
 // stems last: a piece farther away than what was already found is skipped
 for(int i=O;i<NS;i++){vec4 a=S0[i];vec3 e=S1[i].xyz-a.xyz,v=p-a.xyz;v-=e*sat(dot(v,e)/dot(e,e));float k=r.x+a.w*1.2;if(dot(v,v)>k*k)continue;float d=stemD(p,i,q);if(d<r.x)r=vec2(d,(S1[i].w<0.?4.:1.+mod(floor(float(i)/3.),3.))+float(i)*.001);}
 r.x=max(r.x,.002-p.y);return r;}
int part(float id){return int(fract(id)*1000.+.5);}
float bump(vec3 p,float id){
 if(id<4.9)return .004*vnoise(p*30.);
 if(id<9.9){int i=part(id);float ta;vec3 q=flatten(p,i,ta);float w=q.z/leafW(q.x/LA[i].w,LB[i].x);return -.006*(exp(-q.z*q.z*6000.)+.6*exp(-pow((abs(w)-.40)*LB[i].x/.012,2.))+.4*exp(-pow((abs(w)-.74)*LB[i].x/.010,2.)))*sign(q.y)+.004*vnoise(vec3(q.x*10.,q.z*50.,float(i)));}
 if(id<12.9){int i=part(id);vec3 q=(p-FA[i].xyz)*FM[i]/FA[i].w;vec2 e=petalQ(q.xz,0.);return .0035*cos(e.y*42./(.6+e.x));}
 if(id>19.5){vec3 q=atTie(p);return .006*sin(atan(q.z,q.x)*46.+q.y*120.)+.003*vnoise(p*50.);}
 return .002*vnoise(p*50.);}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id<4.9){int i=part(id);vec2 q;stemD(p,i,q);vec3 d=normalize(S1[i].xyz-S0[i].xyz);float far=dot(p-${v3(FOOT)},${v3(A)}),s=vnoise(vec3(dot(p,d)*5.,q*46.)),y=smoothstep(2.2,4.2,far+.8*(s-.5));
  u.deep=rgb(0x33161f);u.dark=rgb(0x6e3a42);u.mid=rgb(0x9c6450);u.light=rgb(0xcc9c7c);u.hi=rgb(0xfaeadc);u.refl=rgb(0xb07a68);u.mid=mix(u.mid,rgb(0x8e5260),s*.6);
  if(id>3.9)y=.75;u.dark=mix(u.dark,rgb(0x6c6a34),y*.6);u.mid=mix(u.mid,rgb(0xa9a058),y*.6);u.light=mix(u.light,rgb(0xdcd49a),y*.6);
  float ridge=smoothstep(.35,.0,abs(q.x)/S0[i].w);u.lift=.06+(s-.5)*.30+.14*ridge;u.gloss=.45;u.gpow=14.;u.contrast=1.35;u.dir=d;u.len=.5;u.fine=.6;return;}
 if(id<9.9){int i=part(id);float ta,W=LB[i].x,L=LA[i].w,ph=float(i)*3.1;vec3 q=flatten(p,i,ta);float x=q.x/L,w=q.z/leafW(x,W),s=vnoise(vec3(q.x*3.,q.z*46.,ph)),s2=vnoise(vec3(q.x*2.,q.z*9.,ph+3.)),h=h11(ph+2.);bool back=q.y<0.;
  u.deep=rgb(0x23401c);u.dark=rgb(0x4d7434);u.mid=rgb(0x86a650);u.light=rgb(0xbed084);u.hi=rgb(0xf6fae2);u.refl=rgb(0xa2b85e);u.mid=mix(u.mid,rgb(0xa4ac54),h*.7);u.light=mix(u.light,rgb(0xd6d68e),h*.7);u.dark=mix(u.dark,rgb(0x3a643c),smoothstep(.4,.8,s2));
  if(back){u.mid=mix(u.mid,rgb(0xa8bb80),.6);u.light=mix(u.light,rgb(0xd6e0b4),.6);u.dark=mix(u.dark,rgb(0x70905a),.5);}
  float vn=max(smoothstep(.014,.004,abs(q.z)),.75*max(smoothstep(.011,.003,abs(abs(w)-.40)*W),.8*smoothstep(.010,.003,abs(abs(w)-.74)*W)))*smoothstep(1.,.9,x);u.mid=mix(u.mid,rgb(0xdbe2a8),vn*.8);u.light=mix(u.light,rgb(0xf2f4d2),vn*.8);u.dark=mix(u.dark,rgb(0x9ab06c),vn*.6);
  float pu=smoothstep(.80,1.,x)+.5*smoothstep(.18,.0,x);u.mid=mix(u.mid,rgb(0x9a6a60),pu*.6);u.dark=mix(u.dark,rgb(0x6a3e44),pu*.6);float th=sat(-dot(n,uL));
  u.lift=(s-.5)*.30+.08*vn+.05+.14*th+(q.z>0.?-.06:.04);u.gloss=.5;u.gpow=14.;u.contrast=1.25;u.dir=LM[i]*vec3(cos(ta),sin(ta),-.25*w*(x-.35));u.len=.45;u.fine=.6;return;}
 if(id<12.9){int i=part(id);vec3 q=(p-FA[i].xyz)*FM[i]/FA[i].w;vec2 e=petalQ(q.xz,0.);float w=e.y/max(petalW(e.x),.02),s=vnoise(vec3(e*9.,float(i)));bool back=dot(n,FM[i][1])<0.;
  u.deep=rgb(0x6e6a30);u.dark=rgb(0xaeae50);u.mid=rgb(0xdfe084);u.light=rgb(0xf5f4b8);u.hi=rgb(0xfffff0);u.refl=rgb(0xe4e494);
  float pv=smoothstep(.16,.04,abs(fract(w*2.5+.5)-.5))*smoothstep(.30,.5,e.x)*smoothstep(1.02,.7,e.x),tipk=smoothstep(.66,1.02,e.x+.12*(s-.5)),ed=smoothstep(.74,1.,abs(w));float pu=sat(max(max(pv*.50,tipk*.72),ed*.30));
  u.dark=mix(u.dark,rgb(0x5e2e52),pu);u.mid=mix(u.mid,rgb(0xa06a90),pu);u.light=mix(u.light,rgb(0xd0a6bc),pu);
  // two green honey glands at the foot of each petal
  float gl=smoothstep(.085,.05,length((vec2(e.x,abs(e.y))-vec2(.36,.10))*vec2(.7,1.)));u.dark=mix(u.dark,rgb(0x3c5c22),gl);u.mid=mix(u.mid,rgb(0x6f9438),gl);u.light=mix(u.light,rgb(0xa2bc62),gl);
  u.lift=.19+(s-.5)*.12-.10*gl-.20*smoothstep(.30,.10,e.x);if(back){u.mid=mix(u.mid,rgb(0xb88ea2),.4);u.lift-=.06;}u.gloss=.25;u.contrast=1.1;u.reflA=.3;u.dir=FM[i]*(vec3(1,0,0)*q.x/max(length(q.xz),.01)+vec3(0,0,1)*q.z/max(length(q.xz),.01));u.len=.16;u.fine=.95;return;}
 if(id<14.9||id>15.9&&id<16.9){float s=vnoise(p*30.);u.deep=rgb(0x2c4a1c);u.dark=rgb(0x5c8034);u.mid=rgb(0x94b050);u.light=rgb(0xc8d688);u.hi=rgb(0xf8fbe2);u.refl=rgb(0xacc062);if(id>15.5){u.mid=mix(u.mid,rgb(0xc2bc7c),.5);u.dark=mix(u.dark,rgb(0x7a5a5c),.5);}u.lift=.04+(s-.5)*.2;u.gloss=.4;u.contrast=1.2;u.dir=vec3(0,0,1);u.len=.14;u.fine=.9;return;}
 if(id<15.9){int i=part(id);vec3 q=(p-FA[i].xyz)*FM[i]/FA[i].w;float an=step(.16,length(q.xz))*step(.33,q.y);u.deep=mix(rgb(0x3c5018),rgb(0x2c1028),an);u.dark=mix(rgb(0x76882c),rgb(0x5a2450),an);u.mid=mix(rgb(0xb8be58),rgb(0x8a4a7c),an);u.light=mix(rgb(0xe2e29a),rgb(0xc08ab2),an);u.hi=rgb(0xfffdf0);u.lift=.04;u.gloss=.3;u.len=.1;u.fine=1.;return;}
 float s=vnoise(p*40.);vec3 q=atTie(p);u.deep=rgb(0x4a2c12);u.dark=rgb(0x85582a);u.mid=rgb(0xbd8c50);u.light=rgb(0xe4c08a);u.hi=rgb(0xfbeed0);u.refl=rgb(0xc08c48);u.lift=.05+(s-.5)*.3;u.gloss=.1;u.contrast=1.3;u.dir=id<20.5?${m3(B, A, C)}*vec3(-q.z,.1,q.x):vec3(.3,0.,1.);u.len=.14;u.fine=.9;
}` }
const pencils = ['#fffff2', '#faf8d6', '#f0edb8', '#e2de94', '#cfcb74', '#b4b45a', '#dfe8b8', '#bccf82', '#98b45c', '#789a46', '#587c36', '#3f632e', '#2c4a26', '#1b321a', '#f6dfce', '#d8ae98', '#b67e70', '#8e5458', '#6a3842', '#4a2230', '#2e141e', '#d8b0c8', '#a8709a', '#7c4672', '#e2bd86', '#b98849', '#845628', '#4e2e14']
const stemE = { color: ['#4c2430', '#602f38', '#3c1a26'], w: 1.7, search: 0.2, press: 0.65 }, blade = { color: ['#35562a', '#466a32', '#28451f'], w: 1.6, search: 0.25, press: 0.62 }, petalE = { color: ['#744468', '#86566a', '#5e3454'], w: 1.4, search: 0.05, press: 0.55 }, cordE = { color: ['#5e3a18', '#744a22'], w: 1.6, search: 0, press: 0.6 }
const edgesOf = (k = {}) => ({ ...Object.fromEntries([1, 2, 3].map((i) => [i, { ...stemE, ...k }])), 4: { ...stemE, color: ['#5c4a30', '#5e3a3a'], w: 1.3, search: 0, ...k }, ...Object.fromEntries([5, 6, 7, 8, 9].map((i) => [i, { ...blade, ...k }])), ...Object.fromEntries([10, 11, 12].map((i) => [i, { ...petalE, ...k }])), 14: { ...blade, w: 1.3, search: 0 }, 15: { color: ['#4a2442'], w: 1.2, search: 0, press: 0.45 }, 16: { ...blade, w: 1.3, search: 0 }, 20: { ...cordE, ...k }, 21: { ...cordE, ...k } })
export default {
  aspect: 1.2, seed: 6,
  camera: { eye: [0, 12.6, 9.4], at: [0.02, 0.3, -0.3], fov: 15.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.1], step: 0.78,
  shapes: shapes({ r: 0.038, tieR: 0.155, leafL: 0.98, leafW: 0.118, petal: 0.235, stems: [
    { s: -0.3, t: 4.15, h: 0.35, nodes: [0.3, 0.5, 0.68, 0.84], flowers: 4, buds: 2 },
    { s: 0.5, t: 4.05, h: 0.4, nodes: [0.34, 0.54, 0.74], flowers: 3, buds: 2 },
    { s: -1.05, t: 3.65, h: 0.4, nodes: [0.36, 0.56, 0.76], flowers: 3, buds: 2 },
    { s: 1.25, t: 3.4, h: 0.45, nodes: [0.38, 0.6, 0.8], flowers: 3, buds: 2 },
    { s: 0.08, t: 3.3, h: 0.75, nodes: [0.32, 0.56, 0.8], flowers: 3, buds: 1 },
    { s: -1.45, t: 2.8, h: 0.4, nodes: [0.45, 0.72], flowers: 2, buds: 2 },
    { s: 0.85, t: 2.7, h: 0.75, nodes: [0.5, 0.78], flowers: 2, buds: 2 },
    { s: -0.6, t: 2.75, h: 0.8, nodes: [0.38, 0.68], flowers: 2, buds: 1 },
    { s: 1.55, t: 2.5, h: 0.35, nodes: [0.5, 0.8], flowers: 1, buds: 2 },
  ] }),
  pencils, edges: edgesOf(),
  ground: { cast: 0.12, reach: 0.4, tint: ['#a88a5c', '#8a9a58', '#a0708a'], tintShare: 0.24 },
}

// for buttons: three thick stems, broad leaves and five large flowers
const heavy = { w: 2.6, search: 0, press: 0.85 }
export const small = {
  aspect: 1.1, seed: 6,
  camera: { eye: [0, 12.6, 9.4], at: [0.02, 0.3, 0.1], fov: 13.8 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.1], step: 0.78,
  shapes: shapes({ r: 0.085, tieR: 0.18, leafL: 1.3, leafW: 0.25, petal: 0.64, stems: [
    { s: -0.72, t: 2.62, h: 0.34, nodes: [0.62], flowers: 1 },
    { s: 0.98, t: 2.35, h: 0.34, nodes: [0.58], flowers: 1 },
    { s: 0.1, t: 2.72, h: 0.9, nodes: [0.32], flowers: 1, L: 1.25 },
  ] }).replace('.014,.004,abs(q.z)', '.026,.010,abs(q.z)').replace('u.contrast=1.25', 'u.contrast=1.4'),
  pencils, edges: edgesOf(heavy),
  ground: { amount: 0 },
}
export const quality = 0.33
