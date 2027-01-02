// HONEY: an open glass jar full of amber honey, a wooden dipper above it with a thread of honey, and a piece of honeycomb.
import { add, cross, f, m3, norm, v3 } from '../engine/light.mjs'
// dip: tip = lower end, axis = way the stick runs, len = whole length, head = length of the grooved head, r = its radius, n = number of discs
// comb: at = middle, turn and slope of the slab, half = half width and depth, thick, cell = width of one cell
const shapes = ({ jar, dip, comb }) => { const X = norm(dip.axis), Y = norm(cross(cross(X, [0, 1, 0]), X)), foot = add(add(dip.tip, X, dip.head * 0.16), Y, -dip.r * 0.72); return /* glsl */ `
const vec3 JC=${v3(jar.at)},DT=${v3(dip.tip)},DF=${v3(foot)};const mat3 DM=${m3(X, Y, cross(X, Y))};
const float HL=1.60,TOP=1.92,DH=${f(dip.head)},DR=${f(dip.r)},DN=${f(dip.n)},DL=${f(dip.len)},TR=${f(dip.thread)};
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
// outline of the glass: round body, shoulder, neck with a thread ring, rolled lip
float glass(vec2 q){float d=rect(vec2(q.x,q.y-.77),vec2(1.06,.77),.30);float heel=rect(vec2(q.x,q.y-.5),vec2(1.0,.5),.15);d=min(d,heel);d=smin(d,rect(vec2(q.x,q.y-1.5),vec2(.76,.36),.03),.16);
 d=smin(d,length(vec2(q.x-.77,q.y-1.70))-.026,.025);return min(d,length(vec2(q.x-.745,q.y-TOP+.045))-.062);}
float inner(float y){return mix(.95,.67,smoothstep(1.30,1.58,y));}
// the stick: x = along it from the tip. returns wood, and the radius of the head there
float headR(float s){float x=sat(s/DH);return DR*pow(sin(PI*pow(x*.90+.06,.80)),.55);}
float wood(vec3 q,float r){float s=q.x,x=s/DH;float g=pow(.5+.5*cos(x*DN*2.*PI),1.6);float hd=max(r-headR(s)*(1.-.34*g)+.004,max(-s,s-DH))*.55;
 float w=.062+.012*sin(s*2.2);float st=length(vec3(max(abs(s-DL*.5)-DL*.5+.06,0.),q.yz))-w;st=min(st,length((q-vec3(DL-.06,0,0))*vec3(.8,1,1))-.095);st=min(st,length(vec2(r-.075,s-DH-.05))-.035);return min(hd,st);}
float coat(vec3 p,vec3 q,float r){float a=atan(q.z,q.y),s=q.x,ed=DH*(.50+.07*sin(a*2.+.6)+.06*sin(a*3.+2.)-.17*cos(a));
 float d=max(r-headR(s)-.030*smoothstep(ed,ed-.16,s)+.006*cos(s/DH*DN*2.*PI),max(s-ed,-s-.03))*.7;
 vec2 e=p.xz-DF.xz;float h=DF.y+.05-p.y,wb=.010*sin(h*9.);float t=length(e-vec2(wb,0.))-TR*(1.+5.2*exp(-h*7.)+1.3*smoothstep(HL+.16,HL-.02,p.y));t=max(t,max(-h-.02,HL-.03-p.y))*.7;return smin(d,t,.09);}
${comb ? `const vec3 KC=${v3(comb.at)};const vec2 KH=vec2(${comb.half.map(f).join(',')});const float KT=${f(comb.thick)},KW=${f(comb.cell)};
vec3 inComb(vec3 p){vec3 q=ry(p-KC,${f(comb.turn)});return rx(q,${f(comb.slope)});}
// six-sided cells: place inside the cell, and its number
vec4 hex6(vec2 p){p/=KW;const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,.8660254))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);}
float hexR(vec2 h){h=abs(h);return max(dot(h,vec2(.5,.8660254)),h.x);}
float rimK(vec2 q){float a=atan(q.y,q.x);return rect(q,KH,.16)+.045*sin(a*3.+1.)+.030*sin(a*7.+2.)+.020*sin(a*13.);}
vec2 combD(vec3 p){vec3 q=inComb(p);vec4 h=hex6(q.xz);float hr=hexR(h.xy),o=rimK(q.xz),z=h11(dot(h.zw,vec2(3.1,7.7))+2.);
 float fill=z>.80?.085:.028+.022*z;float cup=smoothstep(.425,.37,hr);float top=-.006*sin(q.x*5.)-fill*KW*4.*cup;
 o+=.030*pow(.5+.5*cos(q.x*6.2832/KW+1.),2.)*step(q.y,KT*.9);float d=smax(o,q.y-KT*.5-top,.02);d=max(d,-p.y);
 return vec2(d*.55,q.y-KT*.5-top>o-.012?(cup>.5?9.:8.):10.);}
float poolD(vec3 p,out float e){vec2 d=(p.xz-KC.xz-vec2(-.10,.34));float a=atan(d.y,d.x);e=length(d*vec2(.92,1.35))-.74-.07*sin(a*3.+1.)-.05*sin(a*5.+.4);float h=.055*sqrt(sat(-e*5.));return max(max(e*.6,(p.y-h)*.7),-p.y);}` : ''}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);vec3 l=p-JC;float a=length(l.xz);
 if(a>1.6||l.y>2.4)r.x=max(a-1.2,l.y-2.1);
 else{float g=glass(vec2(a,l.y)),in0=max(a-inner(l.y),HL-l.y);float d=smax(g,-in0,.02);d=max(d,-l.y);r=vec2(d*.9,-in0>g-.004?(l.y<HL+.012&&a<inner(HL)-.02?2.:3.):l.y<HL?1.:12.);}
 vec3 q=(p-DT)*DM;float b=length(q-vec3(DL*.5,0,0))-DL*.5-.3,c=max(length(p.xz-DF.xz)-.5,abs(p.y-DF.y+.3)-.9);
 if(min(b,c)>.2)r=U(r,vec2(min(b,c),0.));else{float k=length(q.yz);r=U(r,vec2(wood(q,k),4.));r=U(r,vec2(coat(p,q,k),5.));}
 ${comb ? `b=length(p-KC)-1.35;if(b>.2)r=U(r,vec2(b,0.));else{r=U(r,combD(p));float e;r=U(r,vec2(poolD(p,e),11.));}` : ''}
 return r;}
float bump(vec3 p,float id){
 if(id>3.5&&id<4.5){vec3 q=(p-DT)*DM;return .004*vnoise(vec3(q.x*5.,q.yz*60.));}
 ${comb ? 'if(id>7.5&&id<8.5)return .008*vnoise(p*34.);if(id>9.5&&id<10.5)return .030*vnoise(p*12.)+.012*vnoise(p*34.);' : ''}
 return id>1.5&&id<2.5?.012*vnoise(p*5.):0.;}
void honey(inout Surf u){u.deep=rgb(0x5e2405);u.dark=rgb(0xa94e08);u.mid=rgb(0xe48e12);u.light=rgb(0xfcc53e);u.hi=rgb(0xfff6cf);u.refl=rgb(0xf6ab2c);u.gloss=1.6;u.gpow=40.;u.fine=.6;}
// what is seen through the clear glass: the surface of the honey, the falling thread, the far wall
void through(vec3 l,vec3 rd,inout Surf u){float t=(l.y-HL)/max(-rd.y,.02);vec3 h=l+rd*t;vec2 w=DF.xz-JC.xz-l.xz;float k=dot(w,rd.xz)/dot(rd.xz,rd.xz);float y=l.y+rd.y*k,dd=length(w-rd.xz*k);
 float a=length(h.xz);if(a<inner(HL)){honey(u);u.gloss=.9;u.lift=.08+.26*smoothstep(-.4,.7,h.x*.7-h.z*.5)-.25*smoothstep(.16,.04,length(h.xz-DF.xz+JC.xz))-.20*smoothstep(.10,.0,inner(HL)-a);u.contrast=.5;u.dir=vec3(1,0,0);u.mid=mix(u.mid,rgb(0xefb04a),.5);}
 else{u.lift-=.16*smoothstep(.10,.0,a-inner(HL));}
 if(y>HL&&dd<TR*1.5){honey(u);u.lift=.18-.3*smoothstep(.5,1.,dd/TR/1.5);u.contrast=.4;u.dir=vec3(0,1,0);}}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){vec3 l=p-JC,rd=normalize(p-uEye);float s1=vnoise(p*4.),s2=vnoise(p*13.);
 vec3 rad=normalize(vec3(l.x,0.,l.z)+1e-4),ring=vec3(-rad.z,0.,rad.x);float x=dot(rad,normalize(vec3(uU.x,0.,uU.z))); // x: -1 left edge, 1 right edge
 if(id<1.5){honey(u);u.gloss=.25;u.gpow=30.;u.contrast=.22;u.reflA=.0;u.len=.7;u.dir=vec3(0,1,0)+ring*.12*(s1-.5);float y=l.y/HL;
  float glow=exp(-pow((x-.30)/.46,2.))*smoothstep(-.02,.30,y)*(1.-.62*smoothstep(.25,1.02,y)),low=smoothstep(.36,.12,y);
  float sh=smoothstep(.80,.97,y); // the shoulder turns up to the light
  float t=-.09+.50*glow-.24*smoothstep(.1,-.80,x)*(1.-.5*low)-.16*smoothstep(.55,.93,abs(x))-.10*smoothstep(.62,.84,y)*(1.-sh);
  t+=.30*exp(-pow((x-.79)/.055,2.))*smoothstep(.12,.3,y)*smoothstep(.90,.7,y)+(s1-.5)*.10+(s2-.5)*.06;
  t+=sh*(.16-.25*x*x+.20*exp(-pow((x-.30)/.25,2.)));
  t+=.30*exp(-pow((y-.985)/.012,2.)); // light caught in the edge of the surface
  float fo=smoothstep(.125,.10,l.y+.03*x*x);t=mix(t,.22+.26*sin(l.y*60.+1.)+.16*sin(x*9.+1.)*(1.-abs(x)),fo); // thick glass foot
  float rim=smoothstep(.962,.985,abs(x));t=mix(t,.22,rim*.8);
  // the window mirrored: a long bright streak on the left, a faint one on the right, a soft patch on the shoulder
  float yy=(y-.50)/.30,wx=x+.66-.05*yy*yy;float wn=smoothstep(.05,-.015,abs(wx)-.050*sqrt(max(1.-yy*yy*.8,0.)))*smoothstep(1.02,.88,abs(yy))*smoothstep(.02,.05,abs(y-.66))*(.80+.25*s2);
  float w2=smoothstep(.03,-.02,rect(vec2(x-.915,y-.50),vec2(.012,.22),.012))*.55;wn=max(wn,w2);wn=max(wn,smoothstep(1.,.3,length(vec2((x+.42)/.20,(y-.915)/.045)))*.85);
  u.lift=t;u.mid=mix(u.mid,rgb(0xe9981c),s1);u.light=mix(u.light,rgb(0xffd65c),glow);u.mid=mix(u.mid,rgb(0xf2c068),fo*.7);u.light=mix(u.light,rgb(0xfff0c8),fo*.7);wn=sat(wn*1.25);u.lift+=.35*wn;vec3 wh=rgb(0xfffcf2);u.deep=mix(u.deep,wh,wn);u.dark=mix(u.dark,wh,wn);u.mid=mix(u.mid,wh,wn);u.light=mix(u.light,wh,wn);if(wn>.5)u.len=.3;return;}
 if(id>11.5||(id>2.5&&id<3.5)){ // clear glass
  u.deep=rgb(0x5d6a62);u.dark=rgb(0x95a397);u.mid=rgb(0xccd4c8);u.light=rgb(0xecf0e6);u.hi=rgb(0xffffff);u.refl=rgb(0xe4d2a4);u.gloss=1.5;u.gpow=26.;u.contrast=.7;u.reflA=.35;u.len=.35;u.fine=.8;u.dir=ring;
  float e=smoothstep(.62,.98,abs(x));u.lift=.08-.30*e+(s2-.5)*.14;if(id<3.5){u.lift=-.02+(s2-.5)*.2;u.mid=mix(u.mid,rgb(0xe6d6a6),smoothstep(.3,.0,l.y-HL)*.7);u.gloss=.5;return;}
  if(l.y<TOP-.12)through(l,rd,u);float th=smoothstep(.02,.0,abs(l.y-1.667));u.lift-=.24*th;u.lift+=.20*smoothstep(.02,.0,abs(l.y-1.71));
  float wn=smoothstep(.05,.0,abs(x+.52)-.05)*smoothstep(1.62,1.65,l.y)*smoothstep(1.86,1.80,l.y);vec3 wh=rgb(0xfffef8);u.mid=mix(u.mid,wh,wn);u.light=mix(u.light,wh,wn);u.dark=mix(u.dark,wh,wn*.8);u.lift+=.1*wn;return;}
 if(id<2.5){honey(u);float a=length(l.xz),c=length(l.xz-DF.xz+JC.xz);u.lift=.13+.18*smoothstep(-.5,.7,l.x*.7-l.z*.5)-.24*smoothstep(.10,.0,inner(HL)-a)-.16*smoothstep(.05,.0,abs(c-.15))+.12*smoothstep(.05,.0,abs(c-.09));u.contrast=.6;u.gloss=1.2;u.gpow=16.;u.len=.35;u.dir=ring;return;}
 if(id<4.5){vec3 q=(p-DT)*DM;float g=vnoise(vec3(q.x*3.,q.yz*40.)),g2=vnoise(vec3(q.x*7.,q.yz*90.)),gr=q.x<DH?pow(.5+.5*cos(q.x/DH*DN*2.*PI),1.6):0.;
  u.deep=rgb(0x5a3412);u.dark=rgb(0x9a6428);u.mid=rgb(0xd29c56);u.light=rgb(0xf0cc90);u.hi=rgb(0xfff4dc);u.refl=rgb(0xe0a452);u.mid=mix(u.mid,rgb(0xc08844),g);u.lift=.22+(g-.5)*.26+(g2-.5)*.16-.34*gr;u.gloss=.3;u.gpow=12.;u.contrast=1.3;u.reflA=.6;u.dir=q.x<DH?cross(n,DM[0]):DM[0];u.len=q.x<DH?.2:.5;u.fine=.8;return;}
 if(id<5.5){vec3 q=(p-DT)*DM;honey(u);u.contrast=.9;u.lift=.13+.10*step(p.y,DF.y-.05)+(s2-.5)*.10+.12*cos(q.x/DH*DN*2.*PI)*smoothstep(-.05,.1,q.x)*step(length(q.yz),DR*1.3)*step(0.,q.x)+.30*pow(1.-sat(-dot(n,rd)),1.5)*smoothstep(-.3,.6,n.x);u.reflA=.8;u.refl=rgb(0xffc648);u.dir=p.y<DF.y-.1?vec3(0,1,0):cross(n,DM[0]);u.len=.25;return;}
 ${comb ? `if(id>10.5){honey(u);float e;poolD(p,e);u.contrast=.6;u.lift=-.02+.30*smoothstep(-.20,-.02,e)*smoothstep(.0,-.03,e)+(s1-.5)*.16-.12*smoothstep(.02,-.3,e);u.gloss=1.8;u.gpow=24.;u.dir=vec3(1,0,.2);u.len=.4;return;}
 vec3 q=inComb(p);vec4 h=hex6(q.xz);float hr=hexR(h.xy),z=h11(dot(h.zw,vec2(3.1,7.7))+2.);
 if(id<8.5){u.deep=rgb(0x7c4410);u.dark=rgb(0xc4842c);u.mid=rgb(0xecbc5c);u.light=rgb(0xfbe2a0);u.hi=rgb(0xfffae4);u.refl=rgb(0xf0b048);u.lift=.16+(s2-.5)*.2;u.gloss=.3;u.contrast=1.;u.dir=vec3(1,0,.4);u.len=.1;u.fine=1.;return;}
 if(id<9.5){honey(u);bool open=z>.80;u.lift=.12+(z-.5)*.28-.34*smoothstep(.27,.40,hr)+.34*smoothstep(.30,.0,length(h.xy-vec2(.10,.12)));u.contrast=.7;u.gloss=1.9;u.gpow=22.;if(open){u.lift-=.30;u.mid=mix(u.mid,rgb(0xb86a18),.6);u.gloss=.3;}u.dir=vec3(1,0,.3);u.len=.1;u.fine=1.;return;}
 float c=pow(.5+.5*cos(q.x*6.2832/KW+1.),2.),yy=q.y/KT+.5;u.deep=rgb(0x6a3008);u.dark=rgb(0xb4640f);u.mid=rgb(0xe69c26);u.light=rgb(0xfacd62);u.hi=rgb(0xfff4cc);u.refl=rgb(0xffbe48);u.lift=.02-.20*c+(s2-.5)*.35+.14*smoothstep(.7,1.,yy)-.16*smoothstep(.06,.0,abs(yy-.5));u.gloss=1.2;u.gpow=20.;u.contrast=1.;u.reflA=.8;u.dir=vec3(0,1,0);u.len=.16;u.fine=.9;` : ''}
}` }
const pencils = ['#fffef6', '#fff6d2', '#ffe9a0', '#fdd667', '#fbc23c', '#f4a81e', '#e88f10', '#d4750a', '#b85c08', '#974508', '#743207', '#542206', '#381605', '#f2dcb0', '#dcb87c', '#bb8f52', '#946a34', '#6b4820', '#eef1ea', '#d3dacf', '#b0bcb0', '#86948a', '#5e6c64', '#3e4a44']
const amber = { color: ['#7a3c08', '#93500c', '#5e2c08'], w: 2, search: 0.3, press: 0.65 }, clear = { color: ['#6c7c78', '#84928e', '#5a6864'], w: 1.7, search: 0.2, press: 0.6 }, stick = { color: ['#6e4218', '#85542a', '#553010'], w: 1.8, search: 0.35, press: 0.65 }, wax = { color: ['#9a5a14', '#b06c1c'], w: 1.4, search: 0, press: 0.5 }
export default {
  aspect: 1.1, seed: 5,
  camera: { eye: [0, 9.0, 13.2], at: [0.28, 1.45, 0], fov: 17.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.8,
  shapes: shapes({ jar: { at: [-0.35, 0, -0.1] }, dip: { tip: [-0.52, 2.44, 0.02], axis: [0.82, 0.55, -0.12], len: 2.6, head: 0.98, r: 0.31, n: 7, thread: 0.036 },
    comb: { at: [1.2, 0.24, 0.72], turn: 0.3, slope: 0.16, half: [0.66, 0.5], thick: 0.36, cell: 0.2 } }),
  pencils, edges: { 1: amber, 2: { ...amber, search: 0, w: 1.5 }, 3: { ...clear, search: 0 }, 4: stick, 5: { ...amber, search: 0.1, w: 1.6 }, 8: wax, 9: { ...wax, color: ['#8a4a0c'] }, 10: { ...amber, search: 0.2 }, 11: { ...amber, search: 0.1, w: 1.6, press: 0.5 }, 12: clear },
  ground: { cast: 0.24, reach: 0.55, tint: ['#eaa028', '#d8861c', '#f2bc50'], tintShare: 0.34 },
}

// for buttons: the jar and a thick dipper with five discs
const heavy = { color: ['#6a3206', '#7f420a'], w: 2.8, search: 0, press: 0.85 }
export const small = {
  aspect: 1.1, seed: 5,
  camera: { eye: [0, 9.0, 13.2], at: [0.16, 1.46, 0], fov: 12.6 },
  light: [-0.5, 1, 0.5], shadowLight: [-0.3, 1, -0.08], step: 0.8,
  shapes: shapes({ jar: { at: [0, 0, 0] }, dip: { tip: [-0.5, 2.42, 0.05], axis: [0.92, 0.38, -0.12], len: 1.95, head: 1.0, r: 0.4, n: 5, thread: 0.07 } })
    .replace('1.+5.2*exp', '1.+2.0*exp').replace('float w=.062', 'float w=.095').replace('vec3(.8,1,1))-.095', 'vec3(.8,1,1))-.13').replace('length(vec2(r-.075,s-DH-.05))-.035', 'length(vec2(r-.10,s-DH-.05))-.045'),
  pencils, edges: { 1: heavy, 2: { ...heavy, w: 2 }, 3: { ...clear, search: 0, w: 2 }, 4: { color: ['#5e3814', '#734720'], w: 2.6, search: 0, press: 0.8 }, 5: { ...heavy, w: 2.4 }, 12: { color: ['#55635c', '#6a7a72'], w: 2.6, search: 0, press: 0.8 } },
  ground: { amount: 0 },
}
