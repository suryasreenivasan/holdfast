// What happens between the drawn scene and the screen: glow around things that shine, sunbeams and lamplight in the air, and the colours of each kind of weather.
// The scene is drawn into a picture of its own first. Its fourth channel is a note about each point: 1 is ordinary, .85 means it belongs to an explanation (an arrow, a wind line)
// and keeps its exact colour, and below .7 it gives off light, more the lower it is. Only that part may glow, so a white wall or the sky never does.
import { THREE, U, V3, NOISE, clamp, mix } from './kit.js';

const FULL = 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', half = { type: THREE.HalfFloatType, depthBuffer: false };
export const LAMPS = 8;                                                                      // how many lamps light the air at once: the nearest ones
/** The grade of each kind of weather: contrast, saturation, tint of the shadows and of the highlights (added), and how much the corners darken. */
const G = (con, sat, lo, hi, vig = .08) => ({ con, sat, lo: V3(...lo), hi: V3(...hi), vig });
export const GRADES = {
  clear: G(1.08, 1.20, [-.004, .000, .012], [.026, .016, .002]), wind: G(1.09, 1.12, [-.004, .003, .014], [.018, .014, .006]), rain: G(1.05, .86, [-.012, .002, .020], [-.004, .006, .014], .14),
  hurricane: G(1.12, .74, [-.014, .008, .014], [-.012, .010, -.004], .32), storm: G(1.14, .82, [-.016, -.004, .034], [-.012, .002, .026], .32), heat: G(1.06, 1.14, [.018, .006, -.012], [.044, .024, -.020], .10),
  snow: G(1.05, .92, [-.008, .004, .026], [.004, .012, .022], .06), fog: G(1.00, .96, [.004, .008, .018], [.026, .018, .006], .07), quake: G(1.10, .98, [.008, .003, -.004], [.030, .018, -.010], .12),
  tsunami: G(1.09, .88, [-.014, .008, .018], [-.002, .012, .010], .16), flood: G(1.06, .84, [-.004, .008, .008], [.008, .014, .000], .16),
};
const blend = (a, b, t) => { for (const k of ['con', 'sat', 'vig']) a[k] = mix(a[k], b[k], t); a.lo.lerp(b.lo, t); a.hi.lerp(b.hi, t); };

const LIGHT = steps => /* glsl */`${NOISE} precision highp sampler2DShadow; varying vec2 q; uniform highp sampler2D tDepth; uniform sampler2DShadow tSh; uniform mat4 mSh,uInv; uniform vec3 uEye,uSunDir,uSunCol,uBank; uniform float uHazeH,uCover,uFar,uSun,uWide,uAirK; uniform vec2 uDrift;
uniform vec4 uLp[${LAMPS}]; uniform vec3 uLc[${LAMPS}]; uniform int uLn; uniform float uLamp,uThick;
float dens(float y){ return uThick*exp(-max(y,0.)/uHazeH)+uBank.z/(1.+exp(clamp((y-uBank.x)/uBank.y,-20.,20.))); }
float gap(vec3 p){ vec2 c=(p.xz+uSunDir.xz/max(uSunDir.y,.2)*(uWide-p.y))/uWide*.21+uDrift*.9; float n=texture2D(tNoise,c).r*.7+texture2D(tNoise,c*3.1+.4).r*.3; float th=mix(.80,.30,uCover); return 1.-smoothstep(th-.05,th+.13,n); }
void main(){
  float z=texture2D(tDepth,q).r; vec4 w=uInv*vec4(q*2.-1.,z*2.-1.,1.); vec3 p=w.xyz/w.w,e=p-uEye; float far=length(e); vec3 d=e/far; vec3 sum=vec3(0.); float lit=0.;
  if(uSun>.01){ float L=min(far,uFar),dt=L/${steps}.,t=dt*ign(gl_FragCoord.xy),tr=1.,c=dot(d,uSunDir),ph=.26+.55*pow(max(c*.5+.5,0.),5.)+1.1*pow(max(c,0.),18.),s=0.;
    for(int i=0;i<${steps};i++){ vec3 a=uEye+d*t; float k=dens(a.y); vec4 h=mSh*vec4(a,1.); float v=1.; if(all(lessThan(abs(h.xyz-.5),vec3(.5)))) v=texture(tSh,vec3(h.xy,h.z-.0006)); v*=gap(a); s+=k*tr*(v-.42)*dt; tr*=exp(-k*dt); t+=dt; } sum+=uSunCol*uSun*s*ph; }
  if(uLamp>.01){ float k=uAirK*uLamp; for(int i=0;i<${LAMPS};i++){ if(i>=uLn) break; vec4 o=uLp[i]; vec3 m=uEye-o.xyz; float b=dot(d,m),h=sqrt(max(dot(m,m)-b*b,o.w*o.w*.02)); sum+=uLc[i]*k*o.w*(atan((far+b)/h)-atan(b/h))/h*.5; vec3 g=p-o.xyz; float r2=dot(g,g)/(o.w*o.w); lit+=dot(uLc[i],vec3(.33))*max(0.,1.-r2*.06)/(1.+r2*2.2); } }
  gl_FragColor=vec4(sum,lit*uLamp); }`;

const FINAL = /* glsl */`varying vec2 q; uniform sampler2D tPic,tLight,tBloom; uniform vec2 uPix,uPl; uniform float uExp,uSharp,uBloomK,uLightK,uCon,uSat,uVig,uGrade; uniform vec3 uLo,uHi,uWarm;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec4 h=texture2D(tPic,q); float m=1.-smoothstep(.02,.13,abs(h.a-.85)); vec3 c=h.rgb;
  if(uSharp>0.){ vec3 a=texture2D(tPic,q+vec2(uPix.x,0.)).rgb,b=texture2D(tPic,q-vec2(uPix.x,0.)).rgb,d=texture2D(tPic,q+vec2(0.,uPix.y)).rgb,e=texture2D(tPic,q-vec2(0.,uPix.y)).rgb; vec3 lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e)); c=clamp(c+(c*4.-a-b-d-e)*uSharp,min(lo,c),max(hi,c)); }
  vec3 k=c;
  if(uLightK+uBloomK>0.){ vec3 l=c*c;                                                    // from what the screen shows to roughly the light it stands for, and back
    if(uLightK>0.){ vec4 v=(texture2D(tLight,q+uPl)+texture2D(tLight,q-uPl)+texture2D(tLight,q+vec2(uPl.x,-uPl.y))+texture2D(tLight,q+vec2(-uPl.x,uPl.y)))*.25; l=min(l*(1.+v.a*uWarm),vec3(1.)); v.rgb*=uExp*1.5; l=mix(l*exp(min(v.rgb,vec3(0.))*2.2),1.-(1.-l)*exp(-max(v.rgb,vec3(0.))),step(vec3(0.),v.rgb)); }
    if(uBloomK>0.) l=1.-(1.-l)*exp(-texture2D(tBloom,q).rgb*uBloomK);
    c=sqrt(max(l,vec3(0.))); }
  if(uGrade>0.){ vec3 g=(c-.46)*uCon+.46; float l=dot(g,vec3(.2126,.7152,.0722)); g=mix(vec3(l),g,uSat); l=clamp(l,0.,1.); g+=uLo*(1.-l)*(1.-l)+uHi*l*(1.-l*.45); vec2 v=q-.5; g*=1.-uVig*smoothstep(.10,.62,dot(v,v)*1.25); c=mix(c,g,uGrade); }
  gl_FragColor=vec4(mix(c,k,m)+(ign(gl_FragCoord.xy)-.5)/255.,1.); }`;
/** A picture that is stored the way the screen shows it (tone mapped, sRGB), as the canvas itself would be. The library does this for the pictures it makes for a headset, so we borrow its switch. */
export const shown = rt => { rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.internalFormat = 'RGBA8'; return rt; };

export class Lens {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.now = null; this.steps = 14; this.warm = V3(1, .80, .52); this.inv = new THREE.Matrix4(); this.drew = {};
    const mat = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o }), v = value => ({ value });
    this.lp = Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 1)); this.lc = Array.from({ length: LAMPS }, () => V3());
    this.lightU = { tDepth: v(null), tSh: v(null), mSh: v(null), uInv: v(this.inv), uEye: v(V3()), uSun: v(0), uAirK: v(0), uFar: v(1000), uWide: v(1000), uThick: v(1), uLp: v(this.lp), uLc: v(this.lc), uLn: v(0), uLamp: v(0), ...Object.fromEntries(['tNoise', 'uTime', 'uSunDir', 'uSunCol', 'uBank', 'uHazeH', 'uCover', 'uDrift'].map(k => [k, U[k]])) };
    this.beams = {}; this.beam = n => this.beams[n] ??= mat(LIGHT(n), this.lightU);
    this.first = mat('varying vec2 q; uniform sampler2D t; uniform vec2 uP; vec3 g(vec2 o){ vec4 c=texture2D(t,q+o*uP); float e=clamp((.7-c.a)/.7,0.,1.); return c.rgb*c.rgb*e*(1.+3.*e); } void main(){ gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.); }', { t: v(null), uP: v(new THREE.Vector2()) });
    this.down = mat('varying vec2 q; uniform sampler2D t; uniform vec2 uP; void main(){ vec3 c=texture2D(t,q).rgb*4.; c+=texture2D(t,q+uP).rgb+texture2D(t,q-uP).rgb+texture2D(t,q+vec2(uP.x,-uP.y)).rgb+texture2D(t,q-vec2(uP.x,-uP.y)).rgb; gl_FragColor=vec4(c*.125,1.); }', { t: v(null), uP: v(new THREE.Vector2()) });
    this.up = mat('varying vec2 q; uniform sampler2D t; uniform vec2 uP; uniform float uK; void main(){ vec3 c=texture2D(t,q+vec2(uP.x*2.,0.)).rgb+texture2D(t,q-vec2(uP.x*2.,0.)).rgb+texture2D(t,q+vec2(0.,uP.y*2.)).rgb+texture2D(t,q-vec2(0.,uP.y*2.)).rgb; c+=2.*(texture2D(t,q+uP).rgb+texture2D(t,q-uP).rgb+texture2D(t,q+vec2(uP.x,-uP.y)).rgb+texture2D(t,q-vec2(uP.x,-uP.y)).rgb); gl_FragColor=vec4(c/12.*uK,1.); }', { t: v(null), uP: v(new THREE.Vector2()), uK: v(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.end = mat(FINAL, { tPic: v(null), tLight: v(null), tBloom: v(null), uPix: v(new THREE.Vector2()), uPl: v(new THREE.Vector2()), uExp: v(1), uSharp: v(0), uBloomK: v(0), uLightK: v(0), uCon: v(1), uSat: v(1), uVig: v(0), uGrade: v(1), uLo: v(V3()), uHi: v(V3()), uWarm: v(this.warm) });
  }
  /** The size of the canvas, how many points of it are really drawn (scale), and how smooth the edges are (samples). */
  resize(w, h, scale, samples) {
    const W = Math.max(8, Math.round(w * scale)), H = Math.max(8, Math.round(h * scale)), key = [W, H, samples].join(); this.end.uniforms.uSharp.value = scale > 1.1 ? 0 : scale > .97 ? .06 : .16; this.end.uniforms.uPix.value.set(1 / W, 1 / H); if (key === this.key) return; this.key = key; this.dispose();
    this.main = shown(new THREE.WebGLRenderTarget(W, H, { samples, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }));
    this.light = new THREE.WebGLRenderTarget(Math.ceil(W / 4), Math.ceil(H / 4), half); this.end.uniforms.uPl.value.set(1 / this.light.width, 1 / this.light.height); this.chain = []; for (let i = 0, a = W >> 1, b = H >> 1; i < 6 && Math.min(a, b) > 6; i++, a >>= 1, b >>= 1) this.chain.push(new THREE.WebGLRenderTarget(a, b, half));
  }
  dispose() { if (!this.main) return; this.main.depthTexture.dispose(); this.main.dispose(); this.light.dispose(); this.chain.forEach(t => t.dispose()); }
  /** Colours follow the weather without a jump. */
  grade(kind, dt) { const g = GRADES[kind] || GRADES.clear; this.fresh = !this.now; if (!this.now) this.now = { ...g, lo: g.lo.clone(), hi: g.hi.clone() }; else blend(this.now, g, 1 - Math.exp(-dt * 1.3)); }
  pass(m, to, keep) { this.quad.material = m; const r = this.r, a = r.autoClear; r.autoClear = !keep; r.setRenderTarget(to); r.render(this.scene, this.cam); r.autoClear = a; }
  /** `w` is the world, `on` says which effects are wanted now. */
  finish(w, on) {
    const E = this.end.uniforms, n = w.now, exp = w.r.toneMappingExposure, d = this.drew = { beams: false, lamps: false, bloom: 0, grade: on.grade }; E.tPic.value = this.main.texture;
    // light in the air: sunbeams where the sun shines through gaps, a halo around lamps
    const L = this.lightU, sun = on.beams && this.steps ? n.sun * clamp((n.cover - .12) * 3 + n.bank * 1.6 + n.rain) * (w.place.beam ?? 1) : 0, lamp = on.beams && L.uLn.value ? w.lamp : 0;
    if (sun > .01 || lamp > .01) {
      const s = w.sun.shadow; L.tDepth.value = this.main.depthTexture; L.tSh.value = s.map ? s.map.depthTexture : null; L.mSh.value = s.matrix; this.inv.multiplyMatrices(w.cam.matrixWorld, w.cam.projectionMatrixInverse); L.uEye.value.setFromMatrixPosition(w.cam.matrixWorld); L.uSun.value = L.tSh.value ? sun : 0; L.uLamp.value = lamp; const wide = w.place.shadow[3], broken = clamp(1 - Math.abs(n.cover - .5) * 2); L.uAirK.value = .012 + .05 * n.rain + .11 * clamp(n.bank) + .05 * n.snowfall; L.uFar.value = wide * 3.6; L.uWide.value = wide * 2.2; L.uThick.value = (.16 + .5 * broken + .25 * n.rain) / L.uFar.value;
      this.pass(this.beam(this.steps || 6), this.light); E.tLight.value = this.light.texture; E.uLightK.value = 1; d.beams = L.uSun.value > .01; d.lamps = lamp > .01;
    } else E.uLightK.value = 0;
    // glow: only what gives off light, spread by drawing it smaller and smaller and adding it up again
    if (on.bloom && w.shining > .01) {
      const C = this.chain, k = Math.min(C.length, on.bloom === true ? 6 : on.bloom), size = (m, t) => { m.uniforms.t.value = t.texture ?? t; m.uniforms.uP.value.set(1 / (t.width ?? 1), 1 / (t.height ?? 1)); };
      this.first.uniforms.t.value = this.main.texture; this.first.uniforms.uP.value.set(.75 / this.main.width, .75 / this.main.height); this.pass(this.first, C[0]); for (let i = 1; i < k; i++) { size(this.down, C[i - 1]); this.pass(this.down, C[i]); } for (let i = k - 1; i > 0; i--) { size(this.up, C[i]); this.up.uniforms.uK.value = i > 3 ? 1.0 : .92; this.pass(this.up, C[i - 1], true); }
      E.tBloom.value = C[0].texture; E.uBloomK.value = .5; d.bloom = k;
    } else E.uBloomK.value = 0;
    const g = this.now; E.uExp.value = exp; E.uGrade.value = on.grade ? 1 : 0; E.uCon.value = g.con; E.uSat.value = g.sat; E.uVig.value = g.vig; E.uLo.value.copy(g.lo); E.uHi.value.copy(g.hi);
    this.pass(this.end, null);
  }
}
/** How things that shine mix with the picture: their light is added, and the note says that it may glow. */
export const SHINE = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
/** How explanations mix with the picture: they cover it, and the note says to leave their colour alone. */
export const PLAIN = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendAlpha: .85, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
