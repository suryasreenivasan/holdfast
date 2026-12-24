// The stage: renderer, camera, sun, weather that changes smoothly, and quality levels.
import { THREE, U, V3, clamp, follow, mix, smooth } from './kit.js';
import { Sky } from './sky.js';
import { Weather, Bolt, Flow } from './precip.js';
import { ground, magnitude, size } from './quake.js';

// Quality levels, best first: pixels per point, shadow size, how much falls from the sky, contact shade.
export const LEVELS = [[1.5, 2048, 1, 1], [1.25, 2048, 1, 1], [1, 2048, 1, 1], [.85, 2048, .8, 1], [.72, 1024, .6, 1], [.6, 1024, .45, 0], [.5, 1024, .3, 0]];
const lin = (r, g, b) => V3(r, g, b);
/** The look of each kind of weather. k is the strength from 0 to 1. */
const LOOKS = {
  clear: () => ({}),
  wind: k => ({ cover: .30 + .2 * k, haze: 1.2 }),
  rain: k => ({ cover: .93, dark: .45 + .25 * k, sun: .10, glow: 0, haze: 3.2 + 5 * k, rain: .3 + .7 * k, wet: 1, zen: lin(.17, .21, .26), hor: lin(.42, .46, .50), exp: 1.2 }),
  hurricane: k => ({ cover: 1, dark: .82 + .16 * k, sun: 0, glow: 0, haze: 6 + 7 * k, rain: .8 + .2 * k, wet: 1, zen: lin(.10, .125, .14), hor: lin(.27, .305, .31), exp: 1.95 }),
  storm: k => ({ cover: 1, dark: .95, sun: 0, glow: 0, haze: 2.6 + 3 * k, rain: .35 + .5 * k, wet: 1, zen: lin(.055, .07, .105), hor: lin(.20, .235, .29), exp: 1.9 }),
  heat: k => ({ cover: .06, sun: 1.18, glow: 1.5, haze: 2.4 + 1.6 * k, heat: k, zen: lin(.13, .27, .54), hor: lin(.80, .78, .70), sunCol: lin(1, .93, .80), exp: .90 }),
  snow: k => ({ cover: .96, dark: .12, sun: .14, glow: .1, haze: 4 + 6 * k, snowfall: .35 + .65 * k, snow: .45 + .55 * k, frost: 1, zen: lin(.42, .47, .54), hor: lin(.66, .70, .75), exp: 1.08 }),
  fog: k => ({ cover: .22, haze: 1.6, sun: .85, bank: .25 + .75 * k, wet: .35 }),
  quake: () => ({}),
  tsunami: () => ({ cover: .62, dark: .10, sun: .72, glow: .5, haze: 2.0, wet: 1, zen: lin(.15, .22, .32), hor: lin(.50, .56, .62), exp: 1.06 }),
  flood: k => ({ cover: .96, dark: .50 + .2 * k, sun: .07, glow: 0, haze: 3 + 4 * k, rain: .45 + .45 * k, wet: 1, zen: lin(.15, .18, .21), hor: lin(.38, .41, .43), exp: 1.35 }),
};
export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }), antialias: true, stencil: false }); // without alpha: otherwise the page shines through the edges of leaves if (!r.capabilities.isWebGL2) throw new Error('WebGL 2');
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .1, 30000); this.sky = new Sky(r); this.scene.add(this.sky.mesh);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target); this.flash = new THREE.HemisphereLight(0xcfdcff, 0x8090a0, 0); this.scene.add(this.flash);
    this.air = new Weather(this.scene); this.bolt = new Bolt(this.scene); this.flow = new Flow(this.scene);
    this.now = null; this.kind = 'clear'; this.k = .5; this.level = 2; this.sinceBake = 9; this.gust = 0; this.t = 0; this.calm = false; this.wetness = 0; this.snowing = 0; this.quake = 0; this.depth = 0; this.ground = [0, 0, 0]; this.shook = 0;
    this.topCam = new THREE.OrthographicCamera(); this.topMat = follow(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    this.copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 q; void main(){ gl_FragColor=vec4(texture2D(t,q).r,0.,0.,1.); }' })); this.copy.frustumCulled = false;
  }
  /** Where we are: `place` gives the base sky, sun, shadows and the height map area. */
  setPlace(p) {
    this.place = p; U.uSunDir.value.copy(p.sunDir).normalize(); this.focus(); this.cam.near = p.near; this.cam.far = p.far; this.now = null; }
  /** Put the sharp shadows around one spot: [x, y, z] and half the width of the area, or nothing for the whole place. */
  focus(at, box) {
    const p = this.place, s = this.sun, [cx, cy, cz, half, hy, tall] = box ? [...at, box / 2, Math.max(box, p.shadow[4] * .25)] : p.shadow; s.target.position.set(cx, cy, cz); s.position.copy(U.uSunDir.value).multiplyScalar(hy).add(s.target.position); const c = s.shadow.camera; c.left = -half; c.right = half; c.top = tall || half; c.bottom = -(tall || half); c.near = 1; c.far = hy * 2.2; c.updateProjectionMatrix(); s.shadow.bias = box ? -.0004 : p.bias?.[0] ?? -.0003; s.shadow.normalBias = box ? box * .0012 : p.bias?.[1] ?? .03; s.shadow.radius = 1.6;
    this.shade();
  }
  /** Draw the shadows again (only when something moved). */
  shade() { this.r.shadowMap.needsUpdate = true; }
  /** How high things reach, seen from straight above: tells rain, snow and contact shade what is under cover. */
  heights(objects) {
    const [cx, cz, w, d, lo, hi, px, py] = this.place.top, c = this.topCam; c.left = -w / 2; c.right = w / 2; c.top = d / 2; c.bottom = -d / 2; c.near = 0; c.far = hi - lo; c.position.set(cx, hi, cz); c.up.set(0, 0, -1); c.lookAt(cx, lo, cz); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(px, py, { depthTexture: new THREE.DepthTexture(px, py, THREE.UnsignedIntType) });
    const hid = []; this.scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && !o.userData.top) { o.visible = false; hid.push(o); } }); const auto = this.r.shadowMap.enabled; this.r.shadowMap.enabled = false; this.scene.overrideMaterial = this.topMat; this.r.setRenderTarget(rt); this.r.clear(); this.r.render(this.scene, c); this.r.setRenderTarget(null); this.scene.overrideMaterial = null; this.r.shadowMap.enabled = auto; hid.forEach(o => { o.visible = true; });
    if (this.top?.width !== px || this.top?.height !== py) { this.top?.dispose(); this.top = new THREE.WebGLRenderTarget(px, py, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); }
    this.copy.material.uniforms.t.value = rt.depthTexture; this.r.setRenderTarget(this.top); this.r.render(this.copy, c); this.r.setRenderTarget(null); rt.depthTexture.dispose(); rt.dispose(); // a soft copy, so shade and shelter have smooth edges
    U.tTop.value = this.top.texture; U.uTop.value.set(cx, cz, 1 / w, -1 / d); U.uTopH.value.set(hi - lo, lo); U.uTopL.value = Math.max(0, Math.log2(((hi - lo) * .05 + .3) / w * px * .9));
  }
  setWeather(kind, k) { this.kind = kind; this.k = k; this.bolt.wait = Math.min(this.bolt.wait, 1.6); }
  target() {
    const p = this.place, k = this.k, L = LOOKS[this.kind](k), b = p.base, s = { sun: 1, glow: 1, cover: b.cover, dark: 0, haze: 1, rain: 0, wet: 0, snowfall: 0, snow: 0, frost: 0, heat: 0, bank: 0, exp: 1, zen: b.zen, hor: b.hor, sunCol: b.sunCol, gnd: b.gnd, ...L, ...(p.look?.[this.kind]?.(k) || {}) };
    s.wind = p.wind(this.kind, k); s.haze *= b.haze; s.gnd = this.kind === 'snow' ? lin(.6, .64, .68) : s.gnd; return s;
  }
  weather(dt) {
    const to = this.target(); if (!this.now) { this.now = { ...to }; for (const q of ['zen', 'hor', 'sunCol', 'gnd']) this.now[q] = to[q].clone(); this.jump = true; }
    const n = this.now, e = 1 - Math.exp(-dt * 1.5); let moved = this.jump ? 1 : 0;
    for (const q in to) if (typeof to[q] === 'number') { const slow = q === 'snow' ? .35 : q === 'wet' ? (to.wet > n.wet ? .8 : .3) : 1; const d = to[q] - n[q]; n[q] += d * (1 - Math.exp(-dt * 1.5 * slow)); if (q !== 'wind' && q !== 'haze') moved = Math.max(moved, Math.abs(d)); } else { n[q].lerp(to[q], e); moved = Math.max(moved, n[q].distanceTo(to[q]) * 4); }
    if (n.snowfall < .05 && to.snow === 0 && n.snow < .02) n.snow = 0;
    this.gust = .5 + .5 * Math.sin(this.t * .61) * Math.sin(this.t * .37 + 1.3) + .22 * Math.sin(this.t * 1.7); const gust = this.calm ? 1 : .82 + .26 * this.gust, w = n.wind * gust; U.uGust.value = this.calm ? .5 : this.gust; U.uWind.value.copy(this.place.windDir).multiplyScalar(w); this.windNow = w;
    U.uSunCol.value.copy(n.sunCol).multiplyScalar(n.sun); U.uZen.value.copy(n.zen); U.uHor.value.copy(n.hor); U.uGnd.value.copy(n.gnd); U.uGlow.value = n.glow; U.uCover.value = n.cover; U.uDark.value = n.dark; U.uHaze.value = n.haze; U.uHazeH.value = this.place.base.hazeH;
    this.thin = mix(this.thin ?? 1, this.close ? .1 : 1, 1 - Math.exp(-dt * 1.6)); U.uBank.value.set(this.place.fog[0] + (this.place.fog[4] || 0) * clamp((n.bank - .55) / .45), this.place.fog[1], n.bank * this.place.fog[2] * this.thin); U.uBankCol.value.copy(n.hor).lerp(V3(.92, .93, .95), .6).multiplyScalar(.72 + .35 * n.sun); U.uWet.value = n.wet; U.uSnow.value = n.snow; U.uFrost.value = n.frost; U.uHeat.value = n.heat;
    U.uDrift.value.addScaledVector({ x: this.place.windDir.x, y: this.place.windDir.z }, -dt * (this.calm ? 0 : .006 + n.wind * .0013)); this.sun.color.setRGB(n.sunCol.x, n.sunCol.y, n.sunCol.z); this.sun.intensity = 7.2 * n.sun * (1 - .7 * clamp(n.bank) * this.place.fog[3]); this.flash.intensity = U.uFlash.value * 1.6; this.r.toneMappingExposure = n.exp * this.place.exposure;
    this.sinceBake += dt; if (this.jump || (moved > .012 && this.sinceBake > .28)) { this.sky.bake(this.scene); this.sinceBake = 0; this.dirtySky = moved > .012; } else if (this.dirtySky && this.sinceBake > .28) { this.sky.bake(this.scene); this.dirtySky = false; } this.jump = false;
  }
  lightning(dt) { if (this.kind !== 'storm') return; const b = this.bolt; b.wait -= dt; if (b.wait > 0) return; b.wait = (this.calm ? 9 : 6) + Math.random() * 5 * (1.4 - this.k); const s = this.place.strike(b.rnd); b.strike(s.from, s.to, s.size, this.calm); }
  /** The recorded earthquake, made larger or smaller for the chosen magnitude, and the depth of the water. */
  shakeIt(dt) { this.quake = mix(this.quake, this.kind === 'quake' ? this.k : 0, 1 - Math.exp(-dt * 2)); if (this.kind !== 'quake') this.shook = 0; else this.shook += dt; const s = this.quake < .004 ? 0 : size(magnitude(this.quake)); this.ground = s ? ground(this.shook).map(q => q * s) : [0, 0, 0]; this.depth = this.place.water?.(this.kind, this.k) || 0; }
  update(dt) { this.t += dt; U.uTime.value = this.calm ? 0 : this.t; this.weather(dt); this.bolt.update(dt); this.lightning(dt); this.air.update(this.calm ? dt * .0 : dt, this.now, this.cam, this.place); this.flow.update(this.calm ? dt * .35 : dt); }
  setLevel(l) { this.level = clamp(l, 0, LEVELS.length - 1); const [px, sh, amt, ao] = LEVELS[this.level]; if (this.sun.shadow.mapSize.x !== sh) { this.sun.shadow.mapSize.setScalar(sh); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.shade(); } this.air.amount = amt; U.uAO.value = ao; this.ratio = px >= 1 ? Math.min(devicePixelRatio || 1, px) : px; this.resize(); }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.ratio || 1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.frame(); }
  /** Keep the subject in the part of the screen that the panels leave free. */
  frame(ox = this.ox || 0, oy = this.oy || 0) { this.ox = ox; this.oy = oy; this.cam.setViewOffset(innerWidth, innerHeight, ox, oy, innerWidth, innerHeight); this.cam.updateProjectionMatrix(); U.uPx.value = 2 * Math.tan(this.cam.fov * Math.PI / 360) / innerHeight; }
  render() { this.r.info.reset(); this.r.render(this.scene, this.cam); }
}
