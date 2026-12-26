// The fine surface of every material, worked out here by the graphics chip when the page starts: no picture is downloaded.
// Each layer tiles. Red and green hold the slope (the normal), blue how light the spot is, alpha how rough it is.
import { THREE } from './kit.js';

/** Layer numbers, and how many metres one tile covers in the real world. */
export const SKIN = { concrete: [0, 3.2], steel: [1, 2.4], wood: [2, 1.6], shingle: [3, 1], marble: [4, 3.6], limestone: [5, 4.5], asphalt: [6, 1.8], soil: [7, 3], sand: [8, 5], glass: [9, 4], metal: [10, 1.4], brick: [11, 1.2] };
const N = 512, COUNT = 12;

const HEIGHT = /* glsl */`precision highp float; varying vec2 q; uniform int uL;
float h(vec2 p,float k){ p=mod(p,k); vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
vec2 h2(vec2 p,float k){ p=mod(p,k); vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float n(vec2 p,float k){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i,k),h(i+vec2(1.,0.),k),f.x),mix(h(i+vec2(0.,1.),k),h(i+1.,k),f.x),f.y); }
float n2(vec2 p,vec2 k){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 a=mod(i,k),b=mod(i+1.,k); return mix(mix(h(a,1e4),h(vec2(b.x,a.y),1e4),f.x),mix(h(vec2(a.x,b.y),1e4),h(b,1e4),f.x),f.y); }
float fbm(vec2 p,float k){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p*k+float(i)*17.,k); k*=2.; a*=.5; } return s; }
vec3 cell(vec2 p,float k){ p*=k; vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)),r=g+h2(i+g,k)*.9-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h(i+g+7.,k); } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
void main(){ float e=.5,c=.5,r=.5; vec2 p=q;                                        // e: height, c: lightness, r: roughness; .5 changes nothing
  if(uL==0){ float a=fbm(p,4.),b=fbm(p+.37,24.); vec3 v=cell(p,22.),w=cell(p+.3,64.); float hole=smoothstep(.16,.05,v.x)*step(.62,v.z)+smoothstep(.2,.08,w.x)*step(.72,w.z)*.5; vec2 s=abs(fract(p*vec2(1.,2.)+.5)-.5); float seam=smoothstep(.006,.0015,min(s.x,s.y*.5)); e=.5+(a-.5)*.30+(b-.5)*.25-hole*.5-seam*.35; c=.5+(a-.5)*.34+(b-.5)*.22-hole*.22-seam*.14; r=.5+(b-.5)*.5; }
  else if(uL==1){ float a=fbm(p,5.),b=n(p*96.,96.)*.6+n(p*192.,192.)*.4; vec2 g=p*vec2(16.,2.),f=vec2(fract(g.x)-.5,(fract(g.y)-.5)*8.); float edge=min(abs(f.y-3.2),abs(f.y+3.2)); float d=length(vec2(f.x,edge)); float riv=smoothstep(.25,.12,d)*sqrt(max(0.,1.-d*d*14.)); float lap=smoothstep(.010,.002,abs(fract(p.y*2.)-.5+.5-step(.5,fract(p.y*2.)))); float run=n2(vec2(p.x*48.,p.y*3.),vec2(48.,3.)); e=.5+(b-.5)*.10+(a-.5)*.08+riv*.9-lap*.3; c=.5+(a-.5)*.22+(run-.5)*.14+riv*.05-lap*.12; r=.5+(a-.5)*.5+(b-.5)*.2-riv*.06; }
  else if(uL==2){ float w=n2(vec2(p.x*3.,p.y*8.),vec2(3.,8.)); float g=n2(vec2(p.x*7.,p.y*96.+w*5.),vec2(7.,96.)),f=n2(vec2(p.x*14.,p.y*230.),vec2(14.,230.)); vec3 v=cell(p*vec2(1.,1.),5.); float k=smoothstep(.20,.03,v.x)*step(.7,v.z),ring=.5+.5*sin(v.x*90.); e=.5+(g-.5)*.55+(f-.5)*.35-k*.2*ring; c=.5+(g-.5)*.34+(f-.5)*.22+(w-.5)*.2-k*(.22+.12*ring); r=.5+(g-.5)*.3+(f-.5)*.2; }
  else if(uL==3){ vec3 v=cell(p,70.),w=cell(p+.4,128.); float a=fbm(p,5.); e=.5+(.45-v.x)*.8+(.4-w.x)*.35; c=.5+(v.z-.5)*.62+(w.z-.5)*.24+(a-.5)*.22; r=.5+(v.z-.5)*.2; }
  else if(uL==4){ float a=fbm(p,3.),b=fbm(p+.5,7.),t=abs(fract(a*2.6+b*.9)-.5)*2.; float vein=smoothstep(.14,.0,t)*smoothstep(.3,.6,b); vec3 v=cell(p,46.); float pit=smoothstep(.22,.08,v.x)*step(.80,v.z); e=.5+(b-.5)*.10-vein*.06-pit*.45; c=.5+(a-.5)*.16+(b-.5)*.10-vein*.17-pit*.12; r=.5+(b-.5)*.35+pit*.3+vein*.1; }
  else if(uL==5){ float a=fbm(p,4.),b=fbm(p+.21,14.),s=n2(vec2(p.x*4.,p.y*26.+a*5.),vec2(4.,26.)); vec3 v=cell(p,17.),w=cell(p+.6,52.); float pit=smoothstep(.34,.10,v.x)*step(.5,v.z)+smoothstep(.26,.1,w.x)*step(.55,w.z)*.6; e=.5+(a-.5)*.7+(b-.5)*.6+(s-.5)*.22-pit*.5; c=.5+(a-.5)*.42+(b-.5)*.26+(s-.5)*.16-pit*.18; r=.5+(b-.5)*.3; }
  else if(uL==6){ vec3 v=cell(p,44.),w=cell(p+.3,88.); float a=fbm(p,4.),c1=cell(p+(vec2(fbm(p,9.),fbm(p+.4,9.))-.5)*.10,3.).y; float stone=smoothstep(.0,.35,v.y),crack=smoothstep(.022,.004,c1)*smoothstep(.45,.6,a); e=.5+(stone-.6)*.42*(.4+v.z)+(.4-w.x)*.24-crack*.6; c=.5+(v.z-.5)*.40*stone+(w.z-.5)*.18+(a-.5)*.24-crack*.32; r=.5-(stone-.5)*.24+(v.z-.5)*.2; }
  else if(uL==7){ float a=fbm(p,6.),b=fbm(p+.3,30.); vec3 v=cell(p,20.),w=cell(p+.2,56.); float blade=n2(vec2(p.x*120.+a*14.,p.y*34.),vec2(120.,34.)),cross_=n2(vec2(p.x*36.,p.y*110.+b*9.),vec2(36.,110.)); e=.5+(a-.5)*.6+(b-.5)*.5+(max(blade,cross_)-.6)*.55-smoothstep(.3,.7,v.x)*.2; c=.5+(a-.5)*.3+(max(blade,cross_)-.62)*.62+(w.z-.5)*.16-smoothstep(.35,.75,v.x)*.16; r=.5+(b-.5)*.2; }
  else if(uL==8){ float a=fbm(p,3.),b=fbm(p+.7,60.),t=p.y*22.+(fbm(p+.2,4.)-.5)*7.; float rip=.5+.5*sin(t*6.2832/1.); rip=rip*rip*.7+rip*.3; vec3 v=cell(p,40.); float st=smoothstep(.22,.10,v.x)*step(.90,v.z); e=.5+(rip-.4)*.26*smoothstep(.3,.6,a)+(b-.5)*.30+(a-.5)*.3+st*.5; c=.5+(rip-.45)*.12*smoothstep(.3,.6,a)+(b-.5)*.26+(a-.5)*.2-st*.2; r=.5+(b-.5)*.2-st*.2; }
  else if(uL==9){ float a=fbm(p,2.),b=fbm(p+.4,9.),d=n2(vec2(p.x*60.,p.y*2.),vec2(60.,2.)); e=.5+(a-.5)*.10; c=.5+(b-.5)*.10+(d-.5)*.05; r=.5+(b-.5)*.6+(d-.5)*.3; }
  else if(uL==10){ vec3 v=cell(p,11.),w=cell(p+.4,26.); float s=n2(vec2(p.x*4.,p.y*200.),vec2(4.,200.)); e=.5+(s-.5)*.14; c=.5+(v.z-.5)*.20+(w.z-.5)*.12+(s-.5)*.1; r=.5+(v.z-.5)*.5+(w.z-.5)*.3; }
  else { float a=fbm(p,6.),b=fbm(p+.2,34.); vec3 v=cell(p,34.); float pit=smoothstep(.28,.08,v.x)*step(.6,v.z); e=.5+(a-.5)*.3+(b-.5)*.55-pit*.4; c=.5+(a-.5)*.36+(b-.5)*.26-pit*.2; r=.5+(b-.5)*.3; }
  gl_FragColor=vec4(clamp(e,0.,1.),clamp(c,0.,1.),clamp(r,0.,1.),1.); }`;
/** How steep each layer looks: the height of its bumps against the size of its tile. */
const STEEP = [3.2, 3.0, 3.4, 3.6, 2.2, 4.6, 3.6, 4.2, 3.4, 1.0, 1.4, 3.4];

export function skins(renderer) {
  const r = renderer, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vertexShader = 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const first = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const out = new THREE.WebGLArrayRenderTarget(N, N, COUNT, { depthBuffer: false }), t = out.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.NoColorSpace;
  const a = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uL: { value: 0 } }, vertexShader, fragmentShader: HEIGHT });
  const b = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: first.texture }, uS: { value: 1 } }, vertexShader, fragmentShader: `uniform sampler2D t; uniform float uS; varying vec2 q; float at(float x,float y){ return texture2D(t,q+vec2(x,y)/${N}.).r; }
    void main(){ vec4 c=texture2D(t,q); vec3 n=normalize(vec3((at(-1.,0.)-at(1.,0.))*uS,(at(0.,-1.)-at(0.,1.))*uS,1.)); gl_FragColor=vec4(n.xy*.5+.5,c.g,c.b); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), a); quad.frustumCulled = false; scene.add(quad); const was = r.getRenderTarget();
  for (let i = 0; i < COUNT; i++) { a.uniforms.uL.value = i; quad.material = a; r.setRenderTarget(first); r.render(scene, cam); b.uniforms.uS.value = STEEP[i]; quad.material = b; r.setRenderTarget(out, i); r.render(scene, cam); }
  r.setRenderTarget(was); first.dispose(); a.dispose(); b.dispose(); quad.geometry.dispose(); return t;
}
/** For the checks: one layer's texels, to see that it really holds a surface. */
export function skinStats(renderer, texture, layer) {
  const s = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false }), m = new THREE.ShaderMaterial({ uniforms: { t: { value: texture } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray t; varying vec2 q; void main(){ gl_FragColor=textureLod(t,vec3(q,${layer}.),0.); }` }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), px = new Uint8Array(64 * 64 * 4); o.frustumCulled = false; s.add(o);
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.readRenderTargetPixels(rt, 0, 0, 64, 64, px); renderer.setRenderTarget(was); rt.dispose(); m.dispose(); o.geometry.dispose();
  return [0, 1, 2, 3].map(c => { let a = 0, b = 0; for (let i = c; i < px.length; i += 4) { a += px[i]; b += px[i] * px[i]; } a /= 4096; return [+a.toFixed(1), +Math.sqrt(b / 4096 - a * a).toFixed(1)]; });
}
