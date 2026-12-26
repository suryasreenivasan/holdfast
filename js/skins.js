// The fine surface of every material, worked out here by the graphics chip when the page starts: no picture is downloaded.
// Each layer tiles. Red and green hold the slope (the normal), blue how light the spot is, alpha how rough it is.
import { THREE } from './kit.js';

/** Layer numbers, and how many metres one tile covers in the real world. */
export const SKIN = { concrete: [0, 3.2], steel: [1, 2.4], wood: [2, 1.6], shingle: [3, 1], marble: [4, 3.6], limestone: [5, 4.5], asphalt: [6, 1.8], soil: [7, 3], sand: [8, 5], glass: [9, 4], metal: [10, 1.4], brick: [11, 1.2] };
const N = 512, COUNT = 12;

// Three small programs draw the patterns everything is mixed from. (One big program for all surfaces took a new visitor's browser 17 seconds to prepare; these take a moment.)
const HASH = /* glsl */`precision highp float; varying vec2 q; uniform vec2 uK,uO,uW; uniform sampler2D tW;
float h(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float n(vec2 p,vec2 k){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,k),b=mod(i+1.,k); return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y); }`;
const MAPS = {
  /** Clouds: five sizes of noise. Two different ones, in red and green. */
  F: `${HASH} void main(){ vec2 s=vec2(0.),k=uK; float a=.5; for(int i=0;i<5;i++){ s+=a*vec2(n((q+uO)*k+float(i)*17.,k),n((q+uO+.4)*k+float(i)*17.,k)); k*=2.; a*=.5; } gl_FragColor=vec4(s,0.,1.); }`,
  /** Cells: distance to the nearest point, how much further the next one is, and a number for the cell. */
  C: `${HASH} void main(){ vec2 p=(q+uO+(texture2D(tW,q).rg-.5)*uW)*uK,i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)),c=mod(i+g,uK),r=g+vec2(h(c),h(c+57.3))*.9-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h(c+7.7); } else b=min(b,d); } gl_FragColor=vec4(sqrt(a),sqrt(b)-sqrt(a),id,1.); }`,
  /** Streaks: noise stretched along one side, bent by another pattern. */
  N: `${HASH} void main(){ gl_FragColor=vec4(n((q+uO)*uK+texture2D(tW,q).r*uW,uK),0.,0.,1.); }`,
};
/** What each surface is mixed from: [pattern, how many per tile (x, y), offset, bent by which earlier one, how much (x, y)]. */
const MIX = [
  [['F', 4], ['F', 24, 24, .37], ['C', 22], ['C', 64, 64, .3]], [['F', 5], ['F', 96], ['N', 48, 3]], [['N', 3, 8], ['N', 7, 96, 0, 0, 0, 5], ['N', 14, 230], ['C', 5]], [['C', 70], ['C', 128, 128, .4], ['F', 5]],
  [['F', 3], ['F', 7, 7, .5], ['C', 46]], [['F', 4], ['F', 14, 14, .21], ['N', 4, 26, 0, 0, 0, 5], ['C', 17], ['C', 52, 52, .6]], [['F', 9], ['C', 3, 3, 0, 0, .1, .1], ['C', 44], ['C', 88, 88, .3], ['F', 4]],
  [['F', 6], ['F', 30, 30, .3], ['C', 20], ['C', 56, 56, .2], ['N', 120, 34, 0, 0, 14, 0], ['N', 36, 110, 0, 1, 0, 9]], [['F', 3], ['F', 60, 60, .7], ['F', 4, 4, .2], ['C', 40]],
  [['F', 2], ['F', 9, 9, .4], ['N', 60, 2]], [['C', 11], ['C', 26, 26, .4], ['N', 4, 200]], [['F', 6], ['F', 34, 34, .2], ['C', 34]],
];
const HEIGHT = /* glsl */`precision highp float; varying vec2 q; uniform int uL; uniform sampler2D m0,m1,m2,m3,m4,m5;
void main(){ float e=.5,c=.5,r=.5; vec2 p=q; vec4 A=texture2D(m0,q),B=texture2D(m1,q),C=texture2D(m2,q),D=texture2D(m3,q),E=texture2D(m4,q),F=texture2D(m5,q);                 // e: height, c: lightness, r: roughness; .5 changes nothing
  if(uL==0){ float a=A.r,b=B.r,hole=smoothstep(.16,.05,C.x)*step(.62,C.z)+smoothstep(.2,.08,D.x)*step(.72,D.z)*.5; vec2 s=abs(fract(p*vec2(1.,2.)+.5)-.5); float seam=smoothstep(.006,.0015,min(s.x,s.y*.5)); e=.5+(a-.5)*.30+(b-.5)*.25-hole*.5-seam*.35; c=.5+(a-.5)*.34+(b-.5)*.22-hole*.22-seam*.14; r=.5+(b-.5)*.5; }
  else if(uL==1){ float a=A.r,b=B.r,run=C.r; vec2 g=p*vec2(16.,2.),f=vec2(fract(g.x)-.5,(fract(g.y)-.5)*8.); float edge=min(abs(f.y-3.2),abs(f.y+3.2)),d=length(vec2(f.x,edge)),riv=smoothstep(.25,.12,d)*sqrt(max(0.,1.-d*d*14.)),lap=smoothstep(.010,.002,abs(fract(p.y*2.)-step(.5,fract(p.y*2.)))); e=.5+(b-.5)*.12+(a-.5)*.08+riv*.9-lap*.3; c=.5+(a-.5)*.22+(run-.5)*.14+riv*.05-lap*.12; r=.5+(a-.5)*.5+(b-.5)*.25-riv*.06; }
  else if(uL==2){ float w=A.r,g=B.r,f=C.r,k=smoothstep(.20,.03,D.x)*step(.7,D.z),ring=.5+.5*sin(D.x*90.); e=.5+(g-.5)*.55+(f-.5)*.35-k*.2*ring; c=.5+(g-.5)*.34+(f-.5)*.22+(w-.5)*.2-k*(.22+.12*ring); r=.5+(g-.5)*.3+(f-.5)*.2; }
  else if(uL==3){ float a=C.r; e=.5+(.45-A.x)*.8+(.4-B.x)*.35; c=.5+(A.z-.5)*.62+(B.z-.5)*.24+(a-.5)*.22; r=.5+(A.z-.5)*.2; }
  else if(uL==4){ float a=A.r,b=B.r,t=abs(fract(a*2.6+b*.9)-.5)*2.,vein=smoothstep(.14,.0,t)*smoothstep(.3,.6,b),pit=smoothstep(.22,.08,C.x)*step(.80,C.z); e=.5+(b-.5)*.10-vein*.06-pit*.45; c=.5+(a-.5)*.16+(b-.5)*.10-vein*.17-pit*.12; r=.5+(b-.5)*.35+pit*.3+vein*.1; }
  else if(uL==5){ float a=A.r,b=B.r,s=C.r,pit=smoothstep(.34,.10,D.x)*step(.5,D.z)+smoothstep(.26,.1,E.x)*step(.55,E.z)*.6; e=.5+(a-.5)*.7+(b-.5)*.6+(s-.5)*.22-pit*.5; c=.5+(a-.5)*.42+(b-.5)*.26+(s-.5)*.16-pit*.18; r=.5+(b-.5)*.3; }
  else if(uL==6){ float a=E.r,stone=smoothstep(.0,.35,C.y),crack=smoothstep(.022,.004,B.y)*smoothstep(.45,.6,a); e=.5+(stone-.6)*.42*(.4+C.z)+(.4-D.x)*.24-crack*.6; c=.5+(C.z-.5)*.40*stone+(D.z-.5)*.18+(a-.5)*.24-crack*.32; r=.5-(stone-.5)*.24+(C.z-.5)*.2; }
  else if(uL==7){ float a=A.r,b=B.r,l=max(E.r,F.r); e=.5+(a-.5)*.6+(b-.5)*.5+(l-.6)*.55-smoothstep(.3,.7,C.x)*.2; c=.5+(a-.5)*.3+(l-.62)*.62+(D.z-.5)*.16-smoothstep(.35,.75,C.x)*.16; r=.5+(b-.5)*.2; }
  else if(uL==8){ float a=A.r,b=B.r,t=p.y*22.+(C.r-.5)*7.,rip=.5+.5*sin(t*6.2832); rip=rip*rip*.7+rip*.3; float st=smoothstep(.22,.10,D.x)*step(.90,D.z); e=.5+(rip-.4)*.26*smoothstep(.3,.6,a)+(b-.5)*.30+(a-.5)*.3+st*.5; c=.5+(rip-.45)*.12*smoothstep(.3,.6,a)+(b-.5)*.26+(a-.5)*.2-st*.2; r=.5+(b-.5)*.2-st*.2; }
  else if(uL==9){ float a=A.r,b=B.r,d=C.r; e=.5+(a-.5)*.10; c=.5+(b-.5)*.10+(d-.5)*.05; r=.5+(b-.5)*.6+(d-.5)*.3; }
  else if(uL==10){ float s=C.r; e=.5+(s-.5)*.14; c=.5+(A.z-.5)*.20+(B.z-.5)*.12+(s-.5)*.1; r=.5+(A.z-.5)*.5+(B.z-.5)*.3; }
  else { float a=A.r,b=B.r,pit=smoothstep(.28,.08,C.x)*step(.6,C.z); e=.5+(a-.5)*.3+(b-.5)*.55-pit*.4; c=.5+(a-.5)*.36+(b-.5)*.26-pit*.2; r=.5+(b-.5)*.3; }
  gl_FragColor=vec4(clamp(e,0.,1.),clamp(c,0.,1.),clamp(r,0.,1.),1.); }`;
/** How steep each layer looks: the height of its bumps against the size of its tile. */
const STEEP = [3.2, 3.0, 3.4, 3.6, 2.2, 4.6, 3.6, 4.2, 3.4, 1.0, 1.4, 3.4];

export function skins(renderer) {
  const r = renderer, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vertexShader = 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', V2 = () => ({ value: new THREE.Vector2() });
  const pic = () => new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), first = pic(), map = Array.from({ length: 6 }, pic);
  const out = new THREE.WebGLArrayRenderTarget(N, N, COUNT, { depthBuffer: false }), t = out.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(2, r.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.NoColorSpace;
  const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader, fragmentShader }), kinds = Object.fromEntries(Object.entries(MAPS).map(([k, f]) => [k, mat(f, { uK: V2(), uO: V2(), uW: V2(), tW: { value: null } })]));
  const a = mat(HEIGHT, { uL: { value: 0 }, ...Object.fromEntries(map.map((m, i) => ['m' + i, { value: m.texture }])) });
  const b = mat(`uniform sampler2D t; uniform float uS; varying vec2 q; float at(float x,float y){ return texture2D(t,q+vec2(x,y)/${N}.).r; }
    void main(){ vec4 c=texture2D(t,q); vec3 n=normalize(vec3((at(-1.,0.)-at(1.,0.))*uS,(at(0.,-1.)-at(0.,1.))*uS,1.)); gl_FragColor=vec4(n.xy*.5+.5,c.g,c.b); }`, { t: { value: first.texture }, uS: { value: 1 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), a); quad.frustumCulled = false; scene.add(quad); const was = r.getRenderTarget(), draw = (m, to, layer) => { quad.material = m; r.setRenderTarget(to, layer); r.render(scene, cam); };
  t.generateMipmaps = false; for (let i = 0; i < COUNT; i++) {
    MIX[i].forEach(([kind, x, y = x, off = 0, by = 0, wx = 0, wy = 0], j) => { const u = kinds[kind].uniforms; u.uK.value.set(x, y); u.uO.value.set(off, off); u.uW.value.set(wx, wy); u.tW.value = j ? map[by].texture : first.texture; draw(kinds[kind], map[j]); });
    a.uniforms.uL.value = i; draw(a, first); if (i === COUNT - 1) t.generateMipmaps = true; b.uniforms.uS.value = STEEP[i]; draw(b, out, i);
  }
  r.setRenderTarget(was); [first, ...map, a, b, ...Object.values(kinds), quad.geometry].forEach(o => o.dispose()); return t;
}
/** For the checks: one layer's texels, to see that it really holds a surface. */
export function skinStats(renderer, texture, layer) {
  const s = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false }), m = new THREE.ShaderMaterial({ uniforms: { t: { value: texture } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray t; varying vec2 q; void main(){ gl_FragColor=textureLod(t,vec3(q,${layer}.),0.); }` }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), px = new Uint8Array(64 * 64 * 4); o.frustumCulled = false; s.add(o);
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.readRenderTargetPixels(rt, 0, 0, 64, 64, px); renderer.setRenderTarget(was); rt.dispose(); m.dispose(); o.geometry.dispose();
  return [0, 1, 2, 3].map(c => { let a = 0, b = 0; for (let i = c; i < px.length; i += 4) { a += px[i]; b += px[i] * px[i]; } a /= 4096; return [+a.toFixed(1), +Math.sqrt(b / 4096 - a * a).toFixed(1)]; });
}
