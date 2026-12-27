// LIGHT: marches rays through a small 3D scene on the GPU (WebGL2 in headless Chrome)
// and returns, per pixel, everything the pencil needs to know.
//   color  rgb = the colour an artist would aim for, a = how much of the pixel the object covers
//   guide  rg = stroke direction (cos2a, sin2a), b = stroke length hint, a = fine-detail hint
//   info   r = object id, g = tone (0 dark .. 1 light), b = facing (0 at the silhouette), a = depth
//   ground r = cast shadow, g = contact shadow, b = how much of the object's own colour, a = 1
//
// A SUBJECT FILE exports { aspect, seed, camera:{eye,at,fov}, light, shadowLight, step, shapes, pencils, edges, ground }.
// Sizes: about 1 unit = the radius of the main object; the ground is y = 0; +x right, +z toward the viewer.
// "shapes" is GLSL with three functions (everything in LIB below can be used):
//   vec2 map(vec3 p)                 distance to the nearest surface, and that part's id (1 to 31)
//   float bump(vec3 p, float id)     small height added to the surface: pores, veins, weave, grain
//   void surface(p, n, nb, id, u)    colours from shadow to light (deep, dark, mid, light, hi), refl = light thrown
//                                    back into the shadow side, gloss/gpow = shine, lift = lighter or darker here,
//                                    top = lightest step without shine, dir = way the strokes run, len = their length
// Give each flat face of a hard-edged thing its own id: a contour is drawn where ids meet (see "edges").
// Loops must start at O, not 0 (for(int i=O;i<3;i++)), or the shader takes minutes to compile. step below 0.8 for thin shapes.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const LIB = /* glsl */ `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec3 uEye, uU, uV, uW; uniform float uFov, uPix; uniform vec2 uShift;
uniform vec3 uL, uLs; uniform int uAA; uniform float uSeed,uReach; uniform int O; // O is always 0: loops that start at O are not unrolled, which keeps the shader quick to compile
layout(location=0) out highp uvec4 oAll; // four pictures packed in one (color, guide, info, ground): one output compiles twice as fast as four
uint pack8(vec4 v){uvec4 b=uvec4(clamp(v,0.,1.)*255.+.5);return b.x|(b.y<<8)|(b.z<<16)|(b.w<<24);}
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
// ---- numbers from nowhere
float h11(float p){p=fract(p*.1031+uSeed*.017);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031+uSeed*.013);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+uSeed*.013);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)+uSeed*.011);p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h31(vec3 p){p=fract(p*.1031+uSeed*.011);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vnoise2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec3 p){return .53*vnoise(p)+.27*vnoise(p*2.03+7.1)+.13*vnoise(p*4.1+3.3)+.07*vnoise(p*8.2+1.7);}
// nearest cell in space: x = distance to the nearest point, y = to the second, z = random of the cell
vec3 cell3(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.,r=0.;
 for(int z=O-1;z<=1;z++)for(int y=O-1;y<=1;y++)for(int x=O-1;x<=1;x++){vec3 g=vec3(x,y,z),o=h33(i+g);vec3 d=g+o-f;float q=dot(d,d);if(q<a){b=a;a=q;r=h31(i+g+.5);}else if(q<b)b=q;}
 return vec3(sqrt(a),sqrt(b),r);}
// the same on a sheet; w = offset along y inside the cell (which end of the cell we are at)
vec4 cell2(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,r=0.,e=0.;
 for(int y=O-1;y<=1;y++)for(int x=O-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g)*.86+.07;vec2 d=g+o-f;float q=dot(d,d);if(q<a){b=a;a=q;r=h21(i+g+3.7);e=-d.y;}else if(q<b)b=q;}
 return vec4(sqrt(a),sqrt(b),r,e);}
// ---- shapes
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 rx(vec3 p,float a){p.yz=rot(a)*p.yz;return p;} vec3 ry(vec3 p,float a){p.xz=rot(a)*p.xz;return p;} vec3 rz(vec3 p,float a){p.xy=rot(a)*p.xy;return p;}
float sdCaps(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*sat(dot(q,d)/dot(d,d)))-r;}
float sdCone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=sat(dot(q,d)/dot(d,d));return length(q-d*h)-mix(r1,r2,h);}
float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdEll(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdCyl(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xz)-r,abs(p.y)-h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec3 rgb(int h){return vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;}
// ---- what a subject says about a surface: five colours from deepest shadow to light, and how it shines
struct Surf{vec3 deep,dark,mid,light,hi,refl;float gloss,gpow,reflA,detail,lift,contrast,len,fine,top;vec3 dir;}; // top = lightest step reached without a shine (1 = paper)
`
const MAIN = /* glsl */ `
vec3 ramp(Surf s,float t){t=sat(t)*4.;return t<1.?mix(s.deep,s.dark,t):t<2.?mix(s.dark,s.mid,t-1.):t<3.?mix(s.mid,s.light,t-2.):mix(s.light,s.hi,t-3.);}
vec2 march(vec3 ro,vec3 rd,float tmax){float t=NEAR;vec2 r=vec2(-1);for(int i=O;i<150;i++){vec2 h=map(ro+rd*t);if(h.x<.0004*t*.2){r=vec2(t,h.y);break;}t+=h.x*STEP;if(t>tmax)break;}return r;}
// The scene is looked up in only three places (march, normals, shade): every extra place makes the shader slower to compile.
void normals(vec3 p,float e0,float e1,float id,out vec3 n,out vec3 nb){n=nb=vec3(0);
 for(int i=O;i<8;i++){vec3 k=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); vec3 q=p+k*(i<4?e0:e1); float d=map(q).x; if(i<4)n+=k*d; else nb+=k*(d-bump(q,id));}
 n=normalize(n);nb=normalize(nb);}
// x = light that reaches p from direction L (soft-edged, k = hardness), y = open sky within reach s, z = distance from p to the nearest thing
vec3 shade(vec3 p,vec3 n,vec3 L,float k,float s){float r=1.,t=.03,o=0.,w=1.,d0=0.; vec3 a=p+n*.01;
 for(int i=O;i<36;i++){bool sky=i<6; float d=s*float(i)*.2; if(!sky&&(r<.005||t>5.))break; float h=map(sky?p+n*d:a+L*t).x;
  if(i==0)d0=h; else if(sky){o+=(d-h)*w;w*=.78;} else{r=min(r,k*h/t);t+=clamp(h,.03,.25);}}
 r=sat(r);return vec3(r*r*(3.-2.*r),sat(1.-o*(1.1/s)),d0);}
void main(){
 vec2 px=gl_FragCoord.xy; vec4 C=vec4(0),G=vec4(0),I=vec4(0),S=vec4(0);float miss=0.;float N=float(uAA*uAA);
 for(int ay=O;ay<uAA;ay++)for(int ax=O;ax<uAA;ax++){
  vec2 q=px-.5+(vec2(ax,ay)+.5)/float(uAA); vec2 s=(q-.5*uRes)*uPix+uShift; s.y=-s.y;
  vec3 rd=normalize(uW+s.x*uU+s.y*uV);
  vec2 h=march(uEye,rd,FAR);
  bool hit=h.x>0.; float tg=-uEye.y/min(rd.y,-1e-4); bool floorHit=!hit&&rd.y<0.;
  vec3 p=uEye+rd*(hit?h.x:min(tg,FAR*2.)),n=vec3(0,1,0),nb=n;
  if(hit){float e=max(uPix*h.x*.75,.0006); normals(p,max(e,.003),e,h.y,n,nb); if(dot(n,rd)>0.)n=normalize(n-1.02*dot(n,rd)*rd);}
  vec3 sa=vec3(1); if(hit||floorHit)sa=shade(p,n,hit?uL:uLs,hit?7.:2.6,hit?.45:.62); float sh=sa.x,ao=sa.y;
  if(hit){
   Surf u; u.gloss=.5;u.gpow=20.;u.reflA=.6;u.detail=1.;u.lift=0.;u.contrast=1.;u.len=.5;u.fine=.5;u.top=1.;u.dir=cross(n,normalize(uL+vec3(.25,0,.6)));
   u.deep=vec3(.2);u.dark=vec3(.35);u.mid=vec3(.55);u.light=vec3(.8);u.hi=vec3(.97);u.refl=vec3(.7);
   surface(p,n,nb,h.y,u);
   float f0=dot(n,uL),f1=dot(nb,uL),ndv=sat(-dot(n,rd));
   float hl=sat(f0*.5+.5); float t=.05+.95*pow(hl,1.55);
   t*=mix(mix(1.,.5,smoothstep(-.1,.4,f0)),1.,sh); t*=mix(.42,1.,ao);
   t=(t-.5)*u.contrast+.5+u.lift; t+=(f1-f0)*.62*u.detail*mix(.55,1.,sh);
   t*=.94; float over=t-u.top+.12; if(over>0.)t=u.top-.12+.24*(1.-exp(-over/.24)); vec3 col=ramp(u,t);
   vec3 hv=normalize(uL-rd); float sp=pow(sat(dot(nb,hv)),u.gpow)*u.gloss*sh;
   col=mix(col,u.hi,sat(sp));
   float bounce=sat(-n.y*.8+.15)*exp(-max(p.y,0.)*1.3)*.75+pow(1.-ndv,2.2)*sat(1.15-f0*1.3);
   col=mix(col,u.refl,sat(bounce*u.reflA)*mix(.45,1.,ao));
   vec3 T=u.dir-n*dot(u.dir,n); vec3 v=p-uEye; float z=dot(v,uW);
   vec2 sd=vec2(dot(T,uU)-dot(v,uU)/z*dot(T,uW),-(dot(T,uV)-dot(v,uV)/z*dot(T,uW))); sd/=max(length(sd),1e-5);
   C+=vec4(sat(col),1.); G+=vec4(sd.x*sd.x-sd.y*sd.y,2.*sd.x*sd.y,u.len,u.fine); I+=vec4(0,sat(t),ndv,sat((h.x-NEAR)/(FAR-NEAR))); I.x=max(I.x,h.y);
  } else { miss+=1.;
   if(floorHit){float d=sa.z,c=exp(-d*4.6/uReach)*mix(.12,1.,sat((1.-ao)*1.25))+.35*exp(-d*22./uReach); S+=vec4(sat(1.-sh)*exp(-d*1.4/uReach),sat(c),exp(-d*2.2),1.);}
  }}
 float k=max(C.a,1e-4); oAll.x=pack8(vec4(C.rgb/k,C.a/N)); vec2 g=G.xy/k; g/=max(length(g),1e-4);
 oAll.y=pack8(vec4(g*.5+.5,G.zw/k)); oAll.z=pack8(vec4(I.x/32.,I.yzw/k)); oAll.w=pack8(S/max(miss,1.));
}`

// Small helpers for the subjects too: vectors, their text for a shader, and repeatable chance.
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
export const f = (x) => x.toFixed(4), v3 = (a) => `vec3(${a.map(f).join(',')})`, m3 = (x, y, z) => `mat3(${v3(x)},${v3(y)},${v3(z)})`
export const D = Math.PI / 180, ball = (az, el) => [Math.cos(el * D) * Math.cos(az * D), Math.sin(el * D), Math.cos(el * D) * Math.sin(az * D)]
export const rnd = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s) }, r2 = (n) => rnd(n) * 2 - 1
export const bez = ([a, b, c, d], t) => a.map((_, i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function openChrome(limit) {
  const program = [process.env.CHROME, ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].map((p) => p && join(p, 'Google/Chrome/Application/chrome.exe'))].find((p) => p && existsSync(p))
  if (!program) { console.error('Google Chrome was not found. The drawings need it. If it is somewhere unusual, put its full path in CHROME.'); process.exit(1) }
  const dir = mkdtempSync(join(tmpdir(), 'pencil-')), sweep = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) } catch {} }
  process.once('exit', sweep)
  const chrome = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--use-angle=${process.env.ANGLE ?? 'd3d11'}`, '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--disable-gpu-watchdog', '--disable-extensions', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  const timer = setTimeout(() => { console.error('Chrome took too long'); chrome.kill(); process.exit(1) }, limit)
  let page; for (let i = 0; i < 200 && !page; i++) { await sleep(150); const at = join(dir, 'DevToolsActivePort'), port = existsSync(at) ? readFileSync(at, 'utf8').split('\n')[0] : 0; if (port) page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null) }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r })
  let id = 0; const wait = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id) } }
  const raw = (method, params = {}) => new Promise((r) => { const k = ++id; wait.set(k, r); ws.send(JSON.stringify({ id: k, method, params })) })
  const js = async (expression) => { const { result: r } = await raw('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error'); return r.result.value }
  const close = async () => { clearTimeout(timer); const gone = new Promise((r) => chrome.once('exit', r)); raw('Browser.close'); await Promise.race([gone, sleep(3000)]); chrome.kill(); await sleep(200); sweep(); process.off('exit', sweep) }
  return { js, close }
}

export async function light(subject, width, { aa = 3, limit = 90000 } = {}) {
  const W = width, H = Math.round(width * subject.aspect), cam = subject.camera
  const w = norm(cam.at.map((x, i) => x - cam.eye[i])), u = norm(cross(w, [0, 1, 0])), v = cross(u, w)
  const dist = Math.hypot(...cam.at.map((x, i) => x - cam.eye[i]))
  const defs = `#define NEAR ${(cam.near ?? dist - 4).toFixed(2)}\n#define FAR ${(cam.far ?? dist + 5).toFixed(2)}\n#define STEP ${(subject.step ?? 0.9).toFixed(2)}\n`
  const src = LIB + defs + subject.shapes + MAIN
  const pix = (2 * Math.tan((cam.fov * Math.PI) / 360)) / W
  const page = await openChrome(limit), t0 = Date.now()
  try {
    const setup = await page.js(`(()=>{
      const c=new OffscreenCanvas(4,4),gl=c.getContext('webgl2',{powerPreference:'high-performance'});window.gl=gl
      const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
      const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'#version 300 es\\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}'))
      gl.attachShader(p,sh(gl.FRAGMENT_SHADER,${JSON.stringify(src)}));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));gl.useProgram(p)
      const W=${W},H=${H},f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f)
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32UI,W,H);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
      gl.viewport(0,0,W,H)
      const U=(n,...a)=>gl['uniform'+a.length+'f'](gl.getUniformLocation(p,n),...a)
      U('uRes',W,H);U('uEye',...${JSON.stringify(cam.eye)});U('uU',...${JSON.stringify(u)});U('uV',...${JSON.stringify(v)});U('uW',...${JSON.stringify(w)});U('uPix',${pix});U('uShift',...${JSON.stringify(cam.shift ?? [0, 0])})
      U('uL',...${JSON.stringify(norm(subject.light ?? [-0.55, 0.85, 0.6]))});U('uLs',...${JSON.stringify(norm(subject.shadowLight ?? [-0.55, 1, 0.05]))});U('uReach',${subject.ground?.reach ?? 1});U('uSeed',${subject.seed ?? 1});gl.uniform1i(gl.getUniformLocation(p,'uAA'),${aa})
      const d=gl.getExtension('WEBGL_debug_renderer_info');return d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):'?'})()`)
    const compile = Date.now() - t0
    const err = await page.js(`(async()=>{gl.enable(gl.SCISSOR_TEST);const T=192,b=new Uint32Array(4);for(let y=0;y<${H};y+=T)for(let x=0;x<${W};x+=T){gl.scissor(x,y,T,T);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(x,y,1,1,gl.RGBA_INTEGER,gl.UNSIGNED_INT,b)}
      gl.disable(gl.SCISSOR_TEST);const all=new Uint32Array(${W * H * 4});gl.readPixels(0,0,${W},${H},gl.RGBA_INTEGER,gl.UNSIGNED_INT,all)
      window.take=(i)=>{const p=new Uint32Array(${W * H});for(let k=0;k<p.length;k++)p[k]=all[k*4+i];const a=new Uint8Array(p.buffer);let s='';for(let k=0;k<a.length;k+=24576)s+=btoa(String.fromCharCode.apply(null,a.subarray(k,k+24576)));return s};return gl.getError()})()`)
    const out = { W, H }
    for (const [i, name] of ['color', 'guide', 'info', 'ground'].entries()) out[name] = new Uint8Array(Buffer.from(await page.js(`take(${i})`), 'base64'))
    if (err) console.log('GL error', err)
    console.log(`light: ${W}x${H} on ${setup.slice(0, 60)}, shader ${compile} ms, total ${Date.now() - t0} ms`)
    return out
  } finally { await page.close() }
}
