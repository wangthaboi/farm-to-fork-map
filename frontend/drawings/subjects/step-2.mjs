// STEP 2, ASK: ruled paper on a small wooden clipboard, pencilled lines, one green tick, a yellow pencil across the corner.
export default {
  aspect: 0.573, trim: false, seed: 9,
  camera: { eye: [0, 8.6, 13.8], at: [0, 0.72, 0], fov: 21 },
  light: [-0.5, 1, 0.42], shadowLight: [-0.3, 1, -0.05],
  step: 0.62,
  shapes: /* glsl */ `
const vec3 C0=vec3(-.22,0.,-1.36); const float ROT=.33;
const vec3 T0=vec3(.10,.235,.62), T1=vec3(1.42,.25,2.52); // pencil: tip and end, on the page
vec3 loc(vec3 p){return ry(p-C0,ROT);}
float rect(vec2 q,vec2 h,float r){vec2 e=abs(q)-h+r;return length(max(e,0.))+min(max(e.x,e.y),0.)-r;}
float curl(vec2 q){vec2 c=q-vec2(-1.30,2.0);float k=smoothstep(1.05,0.,length(c*vec2(1.,.8)));vec2 e=q-vec2(1.3,-.2);return .42*k*k*k+.02*exp(-dot(e,e)*5.)+.008*sin(q.y*4.+q.x*2.)+.008;}
mat3 PM(){vec3 x=normalize(T1-T0),z=normalize(cross(x,vec3(0,1,0)));return mat3(x,cross(z,x),z);}
vec3 pen(vec3 l){vec3 q=(l-T0)*PM();q.yz=rot(.22)*q.yz;return q;}
vec2 map(vec3 p){
 vec3 l=loc(p); float bd=rect(l.xz,vec2(1.52,2.24),.17); vec2 r;
 if(max(bd,l.y-.5)>.5&&length(l-vec3(1.4,.2,2.3))>1.1)return vec2(max(bd,l.y-.5)-.1,1.);
 float f=abs(l.y-.045)-.045; r=vec2(smax(bd,f,.03),f>bd?1.:2.);
 // two sheets
 vec2 a=rot(-.035)*(l.xz-vec2(.03,.12)); float s=rect(a,vec2(1.31,1.88),.02); r=U(r,vec2(max(abs(l.y-.097-.012*sin(a.y*3.))-.006,s),4.));
 a=l.xz-vec2(-.01,.10); s=rect(a,vec2(1.30,1.86),.025); r=U(r,vec2(smax((abs(l.y-.113-curl(l.xz))-.007)*.85,s,.006),3.));
 // steel clip
 vec3 c=l-vec3(0.,.155,-1.86); float pl=rect(c.xz,vec2(.66,.24),.09); float hy=c.y-.05*smoothstep(.05,-.2,c.z)+.02*smoothstep(.17,.24,c.z); pl=smax(pl,abs(hy)-.018,.012); 
 vec3 t=l-vec3(0.,.25,-2.09); float tb=max(length(t.yz)-.115,abs(t.x)-.54); tb=max(tb,-(length(t.yz)-.075));
 vec3 v=t-vec3(0.,.09,-.04); v=rx(v,.62); float lv=rect(v.xy-vec2(0.,.15),vec2(.50-.10*smoothstep(.0,.3,v.y),.21),.10); lv=max(lv,-(length(v.xy-vec2(0.,.19))-.075)); lv=smax(lv,abs(v.z)-.018,.01);
 float roll=sdCaps(v,vec3(-.34,.36,0.),vec3(.34,.36,0.),.042); float cl=min(tb,min(lv,roll)); r=U(r,vec2(pl,5.)); r=U(r,vec2(cl,tb<min(lv,roll)?6.:7.));
 // the pencil
 vec3 q=pen(l); float L=length(T1-T0); vec2 h=abs(q.yz); float hx=max(h.x,h.x*.5+h.y*.866)-.128; hx=mix(length(q.yz)-.138,hx,.88);
 float rr=length(q.yz),cone=(rr-.012-q.x*.262)*.966; float body=smax(hx,q.x-(L-.52),.01); float wood=smax(body,cone,.004);
 r=U(r,vec2(wood,cone>hx-.002?(q.x<.155+.012*sin(atan(q.z,q.y)*3.)?9.:8.):q.x>L-.525?8.:7.5));
 float fe=max(rr-.134-.006*sin(q.x*95.)*step(q.x,L-.12)*step(L-.45,q.x),abs(q.x-(L-.32))-.21); float er=max(rr-.122,q.x-L-.10); er=smax(er,rr-.122+(q.x-L-.02)*.6,.05); er=max(er,L-.2-q.x);
 r=U(r,vec2(fe,10.)); return U(r,vec2(er,11.));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*sat(dot(q,d)/dot(d,d)));}
// a line of scribble: soft waves that change size, broken into pieces like words
float scrib(vec2 q,float row){float x=q.x*1.+row*3.1; float f=x*31.+2.2*sin(x*3.7+row)+1.4*sin(x*8.3); float A=.026+.062*vnoise2(vec2(x*6.,row*5.)); float w=A*sin(f)+.018*sin(x*5.+row); float dw=A*cos(f)*(31.+2.2*3.7*cos(x*3.7+row)+1.4*8.3*cos(x*8.3));
 float d=abs(q.y-w)/sqrt(1.+dw*dw); float gap=vnoise2(vec2(x*2.9+.3,row*9.+.5)); return gap<.27?9.:d;}
float grain(vec3 l){float w=l.x*3.2+.35*sin(l.z*1.3+l.x)+.6*vnoise2(vec2(l.x*2.,l.z*.7));return vnoise2(vec2(w*7.,l.z*1.1))*.55+.45*vnoise2(vec2(w*22.,l.z*2.6));}
float bump(vec3 p,float id){vec3 l=loc(p); if(id<2.5)return .010*grain(l); if(id<4.5)return .0025*vnoise(p*40.); if(id>7.7&&id<8.5)return .003*vnoise(pen(l)*vec3(8.,60.,60.)); return id>10.5?.004*vnoise(p*40.):0.;}
void surface(vec3 p,vec3 n,vec3 nb,float id,inout Surf u){
 vec3 l=loc(p); vec3 ax=ry(vec3(1,0,0),-ROT),az=ry(vec3(0,0,1),-ROT);
 if(id<2.5){float g=grain(l),big=vnoise2(vec2(l.x*2.+4.,l.z*.5));
  u.deep=rgb(0x3e1d0c);u.dark=rgb(0x7c4520);u.mid=rgb(0xb4763c);u.light=rgb(0xdca560);u.hi=rgb(0xfde8c2);u.refl=rgb(0xc8844a);u.mid=mix(u.mid,rgb(0xa8602e),big);u.light=mix(u.light,rgb(0xd0904c),big);
  float worn=smoothstep(.16,.0,min(1.52-abs(l.x),2.24-abs(l.z)))*vnoise2(l.xz*7.); u.light=mix(u.light,rgb(0xf0cf96),worn*.8); vec2 kn=(l.xz-vec2(1.05,-1.95))*vec2(1.6,1.);float kd=length(kn); float ring=smoothstep(.16,.02,kd)*.4;
  u.lift=-.10+(g-.5)*.62+worn*.2-ring; u.gloss=.25;u.gpow=14.;u.contrast=1.1;u.detail=1.1;u.dir=az+ax*.12*sin(l.z*2.);u.len=.8;u.fine=.7; if(id>1.5){u.lift-=.06;u.dir=l.x>1.4||l.x<-1.4?az:ax;} return;}
 if(id<4.5){ // paper
  float t=vnoise2(l.xz*1.6)*.6+.4*vnoise2(l.xz*6.);
  u.deep=rgb(0x847a66);u.dark=rgb(0xbfb49a);u.mid=rgb(0xe8e0ca);u.light=rgb(0xfaf6ea);u.hi=rgb(0xfffefa);u.refl=rgb(0xecd6b0);u.gloss=.03;u.contrast=1.2;u.lift=.06+(t-.5)*.09;u.detail=.7;u.len=.75;u.fine=.6;u.dir=ax*.8+az*.6;u.reflA=.3;
  if(id<3.5){ vec2 q=l.xz+vec2(0.,.012*sin(l.x*2.)); 
   float k=(q.y+1.42)/.262; float rl=smoothstep(.013,.006,abs(fract(k)-.5)*.262)*step(-.2,k)*step(k,12.6)*(.55+.45*vnoise2(q*vec2(9.,30.))); 
   u.dark=mix(u.dark,rgb(0x5a88b0),rl*.9);u.mid=mix(u.mid,rgb(0x84b0d0),rl*.9);u.light=mix(u.light,rgb(0x9cc4de),rl*.9);u.hi=mix(u.hi,rgb(0xbad8ea),rl*.8);
   float mg=smoothstep(.014,.006,abs(q.x+.93+.004*sin(q.y*5.))); u.mid=mix(u.mid,rgb(0xe08878),mg*.85);u.light=mix(u.light,rgb(0xec9c8a),mg*.85);u.hi=mix(u.hi,rgb(0xf2b0a0),mg*.8);
   // graphite scribbles
   float row=floor(k+.02),v=(fract(k+.02)-.42)*.262; float len=row<1.?.25:row<2.?.98:row<3.?.70:row<4.?1.02:row<5.?.35:-9.; float sc=(row>-.5&&row<5.&&q.x>-.80&&q.x<len)?scrib(vec2(q.x,v),row):9.; float ink=smoothstep(.0175,.008,sc)*(.72+.28*vnoise2(q*31.));
   vec3 gr=rgb(0x3c3a40); u.deep=mix(u.deep,gr*.6,ink);u.dark=mix(u.dark,gr*.8,ink);u.mid=mix(u.mid,gr,ink);u.light=mix(u.light,gr*1.15,ink);u.hi=mix(u.hi,rgb(0x6a666c),ink);
   // the green tick, rubbed over twice
   vec2 g=q-vec2(-.50,.86); float a=seg(g,vec2(-.30,-.02),vec2(-.06,.26)),b=seg(g+vec2(0.,.02*sin(g.x*5.)),vec2(-.06,.26),vec2(.52,-.46)); float w1=.050+.018*g.y,tk=min(a,b)-(a<b?.058:.066-.034*sat((g.x+.06)/.58)); float cv=smoothstep(.012,-.010,tk+.018*(vnoise2(g*38.)-.5));
   u.deep=mix(u.deep,rgb(0x123f1e),cv);u.dark=mix(u.dark,rgb(0x1c6a30),cv);u.mid=mix(u.mid,rgb(0x2f9142),cv);u.light=mix(u.light,rgb(0x4fae52),cv);u.hi=mix(u.hi,rgb(0x8ccf78),cv); if(cv>.5){u.lift=.0+(vnoise2(vec2(dot(g,vec2(.8,.62))*44.,dot(g,vec2(-.62,.8))*6.))-.5)*.5;u.dir=ax*.62-az*.78;if(a<b)u.dir=ax*.65+az*.75;u.len=.35;u.fine=1.;}
  } else u.lift-=.06; return;}
 if(id>10.5){u.deep=rgb(0x6e2a26);u.dark=rgb(0xb05a4e);u.mid=rgb(0xdc8878);u.light=rgb(0xf2b4a2);u.hi=rgb(0xffece2);u.refl=rgb(0xe8a07c);u.gloss=.12;u.lift=(vnoise(p*9.)-.5)*.2;u.len=.25;return;}
 if(id>9.5||(id>4.5&&id<7.2)){ // steel
  u.deep=rgb(0x262c34);u.dark=rgb(0x56616c);u.mid=rgb(0x93a0a8);u.light=rgb(0xccd6da);u.hi=rgb(0xffffff);u.refl=rgb(0xc8a884);u.gloss=1.5;u.gpow=22.;u.contrast=1.45;u.reflA=.7;u.dir=ax;u.len=.55;
  float st=vnoise2(vec2(l.x*3.,l.z*30.+l.y*30.)); u.lift=-.10+(st-.5)*.28; float rs=smoothstep(.60,.78,vnoise(l*7.)); u.mid=mix(u.mid,rgb(0xa8805c),rs*.6);u.dark=mix(u.dark,rgb(0x6e4a34),rs*.6);
  if(id>9.5){vec3 q=pen(l);u.dir=cross(n,PM()[0]);vec3 a=normalize(T1-T0);a=ry(a,-ROT);u.dir=cross(n,a);u.mid=rgb(0xb8b49c);u.light=rgb(0xe2ddc6);u.dark=rgb(0x6c6a5a);u.lift+=.18*sin(q.x*95.);u.len=.2;} return;}
 vec3 q=pen(l),pa=ry(normalize(T1-T0),-ROT);
 if(id<7.7){u.deep=rgb(0x8a4205);u.dark=rgb(0xcc7a0a);u.mid=rgb(0xf3ac14);u.light=rgb(0xfdd23e);u.hi=rgb(0xfff8de);u.refl=rgb(0xf0b050);u.gloss=.75;u.gpow=40.;u.contrast=1.45;u.top=.80;u.lift=-.10+(vnoise(vec3(q.x*2.,q.y*14.,q.z*14.))-.5)*.22;u.dir=pa;u.len=.8;return;}
 if(id<8.5){float g=vnoise(vec3(q.x*4.,q.y*34.,q.z*34.));u.deep=rgb(0x8a5226);u.dark=rgb(0xc4884c);u.mid=rgb(0xe9bc80);u.light=rgb(0xf9dfb0);u.hi=rgb(0xfff6e2);u.refl=rgb(0xf0c48c);u.gloss=.1;u.contrast=1.1;u.lift=(g-.5)*.35;u.dir=pa;u.len=.4;u.fine=.9;return;}
 u.deep=rgb(0x17161a);u.dark=rgb(0x2e2c32);u.mid=rgb(0x4a484e);u.light=rgb(0x7c7a80);u.hi=rgb(0xdcdce0);u.refl=rgb(0x6a6058);u.gloss=.8;u.gpow=20.;u.dir=pa;u.len=.2;
}`,
  pencils: ['#fffdf6', '#f7f1e0', '#e8dfc8', '#cdc2a8', '#a69a82', '#7c715e', '#fdf2d0', '#fcd84c', '#f6b41c', '#dc8c10', '#a85c0c', '#f0cc90', '#d8a060', '#b87a40', '#8e5428', '#64361a', '#3e1f0f', '#bcd8ea', '#88b4d2', '#5486ae', '#8cce7c', '#4aaa50', '#2c8840', '#1a5e2c', '#103c1c', '#eeb0a0', '#cc6c5e', '#d6dee2', '#a2aeb6', '#6c7882', '#3e4650', '#24262c'],
  edges: { 1: { with: [2], color: ['#5a2e14', '#74401e', '#46220e'], w: 2 }, 3: { color: ['#8a7e68', '#a0927a'], w: 1.6, search: 0.1, press: 0.6 }, 4: { color: ['#8a7e68', '#74684e'], w: 1.4, search: 0, press: 0.5 }, 5: { color: ['#3a424c', '#565e68'], w: 1.7, search: 0 }, 6: { with: [7], color: ['#3a424c', '#565e68'], w: 1.7, search: 0.1 },
    8: { color: ['#a8602a', '#8a4a1c'], w: 1.5, search: 0 }, 9: { color: ['#26242a'], w: 1.4, search: 0 }, 10: { color: ['#4e4c44'], w: 1.4, search: 0 }, 11: { color: ['#8e3e36'], w: 1.5, search: 0 } },
  ground: { cast: 0.34, reach: 0.4, amount: 0.78, tint: ['#c07a3c', '#b08a4a', '#8a9ab0'], tintShare: 0.2 },
}
