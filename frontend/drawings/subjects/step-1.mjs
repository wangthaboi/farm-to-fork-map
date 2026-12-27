// STEP 1, FIND: an unfolded paper map of green hills, raised at its folds, with one red pin standing in it.
export default {
  aspect: 0.573, trim: false, seed: 4,
  camera: { eye: [0, 8.6, 13.8], at: [0, 0.72, 0], fov: 21 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.05],
  step: 0.62,
  shapes: /* glsl */ `
const vec2 HALF=vec2(2.18,1.60); // half width and half depth of the sheet
const vec3 TIP=vec3(.40,.19,-.62), HEAD=vec3(.50,1.36,-.58);
float sab(float a,float e){return sqrt(a*a+e*e);}
vec3 loc(vec3 p){p-=vec3(-.06,0.,-.34);return ry(p,.10);}
float sheet(vec2 q){ // height of the paper: two ridges, one valley, a soft cross fold, a lifted corner
 float x=q.x+.03*sin(q.y*1.7),r=1.-sab(sab(x,.03)-1.15,.035)/1.15;
 float h=.42*r*(1.+.12*q.y+.10*sin(q.x*1.9+1.)); h+=.055*sin(PI*fract(sab(x,.01)/1.15))*(.6+.4*sin(q.y*2.+q.x));
 h+=.05*(1.-sab(q.y+.02*sin(q.x*2.),.03)/1.6)*(q.x>0.?1.:.7);
 vec2 c=q-HALF*vec2(1.,1.); h+=.20*exp(-dot(c,c)*3.2); c=q-HALF*vec2(-1.,1.); h+=.10*exp(-dot(c,c)*4.); return h+.025;}
vec2 map(vec3 p){
 vec3 q=loc(p); vec2 e=abs(q.xz)-HALF; float side=max(e.x,e.y);
 float d=(abs(q.y-sheet(clamp(q.xz,-HALF,HALF)))-.011)*.9; d=smax(d,side+.006*sin(q.x*7.+q.z*5.),.012);
 float k=q.x<-1.15?1.:q.x<0.?2.:q.x<1.15?3.:4.; vec2 r=vec2(d,k);
 float b=length(p-vec3(.46,1.,-.6))-1.05; if(b>.3)return U(r,vec2(b,5.));
 vec3 a=HEAD-TIP; float H=length(a),al=dot(p-TIP,a)/H; vec2 c=vec2(length(p-TIP-a*al/H),al); float bb=(.02-.5)/H,aa=sqrt(1.-bb*bb),kk=dot(c,vec2(-bb,aa)); float pin=kk<0.?length(c)-.02:kk>aa*H?length(c-vec2(0,H))-.5:dot(c,vec2(aa,bb))-.02+.035*sin(PI*sat(c.y/H))*smoothstep(0.,.3,c.y);
 vec3 f=normalize(vec3(.03,.17,.98)); vec3 z=p-HEAD-f*.62; float dish=length(z)-.265; float bd=pin; pin=smax(pin,-dish,.03);
 return U(r,vec2(pin*.85,-dish>bd-.004?6.:5.));}
// ---- what is printed on the map
float river(float z){return -.42+.50*sin(z*1.55+.5)+.20*sin(z*3.7+1.);}
float road(float x){return .42+.40*sin(x*1.45-.6)+.13*sin(x*4.1);}
float toRiver(vec2 q){float s=(river(q.y+.02)-river(q.y-.02))/.04;return abs(q.x-river(q.y))/sqrt(1.+s*s);}
float toRoad(vec2 q){float s=(road(q.x+.02)-road(q.x-.02))/.04;return abs(q.y-road(q.x))/sqrt(1.+s*s);}
float land(vec2 q){float h=0.; vec2 d=q-vec2(-1.55,-.75);h+=1.05*exp(-dot(d,d)*1.5); d=q-vec2(1.35,-.70);h+=1.25*exp(-dot(d*vec2(1.,1.25),d)*1.25); d=q-vec2(.95,1.15);h+=.75*exp(-dot(d,d)*2.4); d=q-vec2(-1.60,1.05);h+=.70*exp(-dot(d,d)*2.);
 h+=.42*vnoise2(q*1.7+3.)+.16*vnoise2(q*4.1+1.)+.05*vnoise2(q*9.); return h*(.35+.65*smoothstep(0.,.75,toRiver(q)));}
float bump(vec3 p,float id){return id<4.5?.0035*vnoise(p*34.)+.002*vnoise(p*80.):0.;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 if(id>4.5){
  u.deep=rgb(0x5a0a12);u.dark=rgb(0x9a1519);u.mid=rgb(0xcf2b22);u.light=rgb(0xee5a3c);u.hi=rgb(0xfff0e4);u.refl=rgb(0xc9563a);u.gloss=2.6;u.gpow=26.;u.contrast=1.3;u.top=.80;u.reflA=.6;u.lift=-.03+(vnoise(p*5.)-.5)*.10;u.len=.5;
  vec3 a=normalize(HEAD-TIP); u.dir=cross(n,a); if(p.y<.85)u.dir=mix(u.dir,a,.35);
  if(id>5.5){u.deep=rgb(0x9a6a5a);u.dark=rgb(0xcfa38c);u.mid=rgb(0xf0dac6);u.light=rgb(0xfdf3e6);u.hi=rgb(0xfffdf8);u.gloss=.2;u.contrast=.9;u.lift=.12;u.len=.25;u.refl=rgb(0xe8a08c);}
  return;}
 vec3 l=loc(p); vec2 q=l.xz; vec2 m=HALF-abs(q); float inn=min(m.x,m.y)-.13+.008*sin(q.x*6.+q.y*8.);
 // paper
 float wear=vnoise2(q*2.3)*.6+.4*vnoise2(q*9.);
 u.deep=rgb(0x8a7452);u.dark=rgb(0xc4b088);u.mid=rgb(0xeadfbf);u.light=rgb(0xfaf4e0);u.hi=rgb(0xfffdf6);u.refl=rgb(0xe6d3a0);u.gloss=.04;u.gpow=9.;u.contrast=1.5;u.lift=-.01+(wear-.5)*.10;u.detail=.8;u.len=.6;u.fine=.6;u.reflA=.35;
 vec3 ax=vec3(1,0,0),az=vec3(0,0,1); ax=ry(ax,-.10);az=ry(az,-.10); u.dir=ax*.9+az*.45;
 float fold=min(min(abs(q.x+1.15),abs(q.x)),min(abs(q.x-1.15),abs(q.y))); float crease=smoothstep(.03,.0,fold-.012*vnoise2(q*17.));
 if(inn>0.){
  float h=land(q),e=.03; vec2 g=vec2(land(q+vec2(e,0.))-h,land(q+vec2(0.,e))-h)/e; float gl=length(g);
  float hs=dot(normalize(vec3(-g.x*.75,1.,-g.y*.75)),normalize(vec3(-.65,.9,.1)))-.81; // hills shaded as printed relief
  float hi=smoothstep(.25,1.25,h); float wood=smoothstep(.50,.62,vnoise2(q*2.1+11.)*.75+.25*vnoise2(q*8.));
  u.deep=rgb(0x33501f);u.dark=mix(rgb(0x6d9446),rgb(0x5a8038),hi);u.mid=mix(rgb(0xb6d07c),rgb(0x8fb356),hi);u.light=mix(rgb(0xd2e298),rgb(0xb8d274),hi);u.hi=rgb(0xf4f5cc);u.top=.86;u.refl=rgb(0xc9d488);
  u.dark=mix(u.dark,rgb(0x3d6a34),wood);u.mid=mix(u.mid,rgb(0x6d9a4a),wood);u.light=mix(u.light,rgb(0x9dbf68),wood);
  float dry=smoothstep(.55,.75,vnoise2(q*1.5+23.)); u.mid=mix(u.mid,rgb(0xd8cc7c),dry*.6);u.light=mix(u.light,rgb(0xf0e6ac),dry*.6);
  u.lift+=clamp(hs*1.15,-.32,.26); u.dir=normalize(ax*(-g.y)+az*g.x+ax*.25); u.len=.4;
  // trees in the woods, rows in the tea gardens
  if(wood>.5){vec4 c=cell2(q*13.); u.lift+=(.36-c.x)*.55*wood;}
  float tea=smoothstep(.10,.02,length((q-vec2(1.62,.62))*vec2(1.,1.5))-.34)+smoothstep(.10,.02,length((q-vec2(-1.62,1.02))*vec2(1.,1.5))-.30); float rows=smoothstep(-.3,.5,sin((q.x*.45+q.y+.05*sin(q.x*7.))*46.)); u.mid=mix(u.mid,rgb(0xa8cc5c),tea*.8);u.light=mix(u.light,rgb(0xd6e88c),tea*.8);u.dark=mix(u.dark,rgb(0x4c8038),tea); u.lift+=tea*(.10-rows*.42);
  // contour lines
  float n1=h*6.5,f=abs(fract(n1)-.5),w=f/max(gl*6.5,.35); float line=smoothstep(.013,.006,w)*(.6+.4*vnoise2(q*6.)); float big=mod(floor(n1),4.)<.5?1.:0.; line=max(line,big*smoothstep(.020,.011,w));
  vec3 ink=rgb(0x8a5a2a); u.dark=mix(u.dark,ink*.8,line*.8);u.mid=mix(u.mid,ink,line*.8);u.light=mix(u.light,ink*1.12,line*.75);u.hi=mix(u.hi,rgb(0xc09a62),line*.6);
  // river, with a side stream
  float rv=toRiver(q),wd=.055+.030*(q.y+1.6)+.012*sin(q.y*9.); float side=abs(q.y-(-.25+.28*sin(q.x*2.6+.6)+.10*sin(q.x*6.)))/1.2; side=q.x<river(q.y)?side+.02:9.; float wat=max(smoothstep(.012,-.008,rv-wd),smoothstep(.034,.022,side)*smoothstep(-2.2,-1.5,q.x)),bank=smoothstep(.034,.014,abs(rv-wd));
  float fl=vnoise2(vec2((q.x-river(q.y))*30.,q.y*5.)); u.deep=mix(u.deep,rgb(0x1c4a78),wat);u.dark=mix(u.dark,rgb(0x3f86b8),wat);u.mid=mix(u.mid,rgb(0x74b4d8),wat);u.light=mix(u.light,rgb(0x92cbe6),wat);u.hi=mix(u.hi,rgb(0xd4eef6),wat);
  u.lift=mix(u.lift,(fl-.5)*.34,wat); u.lift-=bank*.16; if(wat>.5)u.dir=normalize(az+ax*(river(q.y+.05)-river(q.y-.05))/.1);
  // road
  float ro=toRoad(q),rd=smoothstep(.034,.024,ro),cas=smoothstep(.060,.048,ro)-rd;
  u.dark=mix(u.dark,rgb(0xc98a34),rd);u.mid=mix(u.mid,rgb(0xf4c25a),rd);u.light=mix(u.light,rgb(0xfde39a),rd);u.hi=mix(u.hi,rgb(0xfff6da),rd);u.lift=mix(u.lift,.04,rd); u.dark=mix(u.dark,rgb(0x5a3216),cas);u.mid=mix(u.mid,rgb(0x84502a),cas);u.light=mix(u.light,rgb(0xa8703e),cas);u.hi=mix(u.hi,rgb(0xc89a66),cas); if(rd+cas>.4)u.dir=normalize(ax+az*(road(q.x+.05)-road(q.x-.05))/.1);
 } else {float fr=smoothstep(.022,.010,abs(inn+.022)); u.dark=mix(u.dark,rgb(0x5a6a3a),fr);u.mid=mix(u.mid,rgb(0x7c8c54),fr);u.light=mix(u.light,rgb(0x9caa74),fr);}
 u.lift-=.30*exp(-length(p-TIP)*7.);
 // worn pale folds
 u.mid=mix(u.mid,rgb(0xf4ecd4),crease*.7);u.light=mix(u.light,rgb(0xfffaec),crease*.7);u.dark=mix(u.dark,rgb(0xc8b890),crease*.6);
}`,
  pencils: ['#fffaf0', '#f8efd6', '#ecdfba', '#d9c594', '#b99c66', '#8a6a3c', '#eef2c4', '#d3e29a', '#b2cd74', '#8eb354', '#6c963f', '#4f7a32', '#365a26', '#22401c', '#f6c860', '#dc9a3c', '#9a5a28', '#6a3a1a', '#c4e4f0', '#86bfdc', '#4c92c0', '#2a628e', '#fbd0c0', '#f07a5c', '#e2432e', '#c22420', '#93161a', '#5e0c14'],
  edges: { 1: { with: [2, 3, 4], color: ['#7a6a44', '#8c7a50', '#5e5a34'], w: 1.9, search: 0.35 }, 5: { with: [6], color: ['#7c1218', '#96201c', '#5e0c14'], w: 2.1 }, 6: { color: ['#8a2a22'], w: 1.6, search: 0, press: 0.6 } },
  ground: { cast: 0.34, reach: 0.5, tint: ['#8aa04c', '#b08a4a', '#7a9a5a'], tintShare: 0.2 },
}
