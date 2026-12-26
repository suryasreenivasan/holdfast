// Things that move through the air: rain, snow, storm debris, splashes, lightning and the lines that show the wind.
import { THREE, U, NOISE, AIR, airUniforms, V3, random, clamp, smooth } from './kit.js';
import { PLAIN, SHINE } from './lens.js';

const quadGeo = (n, seed, extra) => { const g = new THREE.InstancedBufferGeometry(), r = random(seed); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = r(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0; g.max = n; return g; };
const fall = { value: V3() }, fallSnow = { value: V3() }, blow = { value: V3() }, vel = { value: V3(0, -9, 0) }, box = { value: V3(26, 18, 26) }, alpha = { value: 0 }, near = { value: 1 };
const WRAP = `attribute vec4 seed; uniform vec3 uFall,uBox,uVel; uniform float uNear,uAlpha; varying float vA; varying vec2 vQ;
vec3 place(vec3 s){ vec3 c=cameraPosition/uBox; return (fract(s-c+uFall/uBox)-.5)*uBox; }`;
const shade = (vertexShader, fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader, fragmentShader, uniforms: { ...airUniforms(), uBox: box, uVel: vel, uNear: near, uAlpha: alpha, tTop: U.tTop, uTop: U.uTop, uTopH: U.uTopH, ...uniforms }, ...extra });
const TOP = `uniform sampler2D tTop; uniform vec4 uTop; uniform vec2 uTopH; float topH(vec2 xz){ vec2 q=(xz-uTop.xy)*uTop.zw+.5; if(any(greaterThan(abs(q-.5),vec2(.495)))) return -1e4; return uTopH.y+uTopH.x*(1.-textureLod(tTop,q,0.).r); }`;

export class Weather {
  constructor(scene) {
    this.scene = scene; this.clock = 0; const add = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; scene.add(o); return o; };
    this.rain = add(quadGeo(9000, 5), shade(`${WRAP}${TOP}
      void main(){ vec3 p=place(seed.xyz); vec3 dir=normalize(uVel); float len=(.32+.5*seed.w)*clamp(length(uVel)*.045,.5,1.5); vec3 w=cameraPosition+p; vec3 side=normalize(cross(dir,p)); float d=length(p); float wid=max(.0035,d*.00085); 
      w+=side*position.x*wid-dir*position.y*len; vA=uAlpha*smoothstep(.6,2.2,d)*(1.-smoothstep(uBox.x*.32,uBox.x*.5,d))*(.45+.55*seed.w)*min(1.,.0035/wid+.35); if(topH(cameraPosition.xz+p.xz)>cameraPosition.y+p.y+.1) vA=0.; vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      `${NOISE}${AIR} varying float vA; varying vec2 vQ; void main(){ float a=vA*(1.-vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.5,vQ.y); gl_FragColor=vec4(uHor*1.25+vec3(.8)*uFlash+.05,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, { uFall: fall }), 20);
    this.snow = add(quadGeo(9000, 6), shade(`${WRAP}${TOP} uniform float uTime;
      void main(){ vec3 p=place(seed.xyz); p.x+=sin(uTime*1.3+seed.w*40.)*.22; p.z+=cos(uTime*1.1+seed.w*57.)*.22; float d=length(p); vec4 v=viewMatrix*vec4(cameraPosition+p,1.); float s=max(.010+.014*seed.w,d*.0011); v.xy+=(position.xy-vec2(0.,.5))*vec2(1.,2.)*s; vA=uAlpha*smoothstep(.5,1.6,d)*(1.-smoothstep(uBox.x*.32,uBox.x*.5,d)); if(topH(cameraPosition.xz+p.xz)>cameraPosition.y+p.y+.1) vA=0.; vQ=vec2(position.x,position.y*2.-1.); gl_Position=projectionMatrix*v; }`,
      `${NOISE}${AIR} varying float vA; varying vec2 vQ; void main(){ float a=vA*(1.-smoothstep(.25,1.,dot(vQ,vQ))); gl_FragColor=vec4(mix(uHor,vec3(1.),.5)*1.05,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, { uFall: fallSnow }), 20);
    this.debris = add(quadGeo(260, 7), shade(`${WRAP} uniform float uTime; varying vec3 vC;
      void main(){ vec3 B=uBox*vec3(2.4,.9,2.4); vec3 p=(fract(seed.xyz-cameraPosition/B+uFall/B*(.8+.4*seed.w))-.5)*B; float t=uTime*(5.+9.*seed.w)+seed.x*50.; mat2 r=mat2(cos(t),-sin(t),sin(t),cos(t)); vec2 q=r*((position.xy-vec2(0.,.5))*vec2(1.,1.7)); vec3 o=vec3(q.x,q.y*cos(t*.7),q.y*sin(t*.7))*(.03+.09*seed.w*seed.w)*uNear; float d=length(p); vA=uAlpha*smoothstep(1.,3.,d)*(1.-smoothstep(B.x*.35,B.x*.5,d)); vQ=position.xy; vC=mix(vec3(.05,.07,.02),vec3(.16,.11,.05),seed.y); gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p+o,1.); }`,
      `${NOISE}${AIR} varying float vA; varying vec2 vQ; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*(uHor*1.6+.1),vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, { uFall: blow }, { side: THREE.DoubleSide }), 19);
    this.splash = add(quadGeo(2600, 8), shade(`${WRAP}${TOP} uniform float uTime; uniform vec3 uAt;
      void main(){ float t=uTime*2.6+seed.w*7.,k=floor(t),f=fract(t); vec2 r=fract(seed.xy+k*vec2(.754,.569)); vec2 xz=uAt.xz+(r-.5)*uAt.y; float y=max(topH(xz),0.); vec3 w=vec3(xz.x,y,xz.y); float d=distance(w,cameraPosition); vec4 v=viewMatrix*vec4(w,1.); float s=(.008+.026*f)*(.6+seed.z); v.xy+=vec2(position.x*s,position.y*s*1.1); vA=uAlpha*(1.-f)*(1.-smoothstep(18.,42.,d)); vQ=position.xy; gl_Position=projectionMatrix*v; }`,
      `${NOISE}${AIR} varying float vA; varying vec2 vQ; void main(){ float r=length(vQ); float a=smoothstep(.55,.85,r)*(1.-smoothstep(.85,1.,r)); gl_FragColor=vec4(uHor*1.1+.04,a*vA*.75);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, { uFall: fall, uAt: this.at = { value: V3(0, 30, 0) } }), 18);
    this.amount = 1;
  }
  /** `s` is the current weather; `near` says how big the surroundings are (1 for a house, larger for a tower). */
  update(dt, s, cam, place) {
    this.clock += dt; const w = U.uWind.value, k = this.amount; vel.value.set(w.x * .92, -8.5, w.z * .92);
    const wrap = (v, x, y, z, b) => { v.x = (v.x + x * dt) % (b.x * 12); v.y = (v.y + y * dt) % (b.y * 12); v.z = (v.z + z * dt) % (b.z * 12); };
    wrap(fall.value, vel.value.x, vel.value.y, vel.value.z, box.value); wrap(fallSnow.value, w.x * .6, -1.25, w.z * .6, box.value); wrap(blow.value, w.x * .8, -.6, w.z * .8, { x: box.value.x * 24, y: box.value.y * 9, z: box.value.z * 24 });
    const set = (o, n, on) => { o.geometry.instanceCount = Math.round(o.geometry.max * clamp(n) * k); o.visible = on && o.geometry.instanceCount > 0; };
    alpha.value = 1; this.rain.material.uniforms.uAlpha = this.ra ??= { value: 0 }; this.snow.material.uniforms.uAlpha = this.sa ??= { value: 0 }; this.debris.material.uniforms.uAlpha = this.da ??= { value: 0 }; this.splash.material.uniforms.uAlpha = this.pa ??= { value: 0 };
    this.ra.value = .15 + .22 * s.rain; set(this.rain, s.rain, s.rain > .02); this.sa.value = .85; set(this.snow, s.snowfall, s.snowfall > .02);
    const d = smooth(24, 50, s.wind); this.da.value = .9; near.value = 1; set(this.debris, d, d > .02 && place.litter !== false); this.pa.value = s.rain; this.at.value.set(place.splash ? place.splash[0] : 0, place.splash ? place.splash[2] : 0, place.splash ? place.splash[1] : 0); set(this.splash, s.rain, !!place.splash && s.rain > .05);
  }
}

/** A lightning bolt: one soft flash, never a flicker, and never two within `gap` seconds. */
export class Bolt {
  constructor(scene) {
    this.age = 99; this.wait = 3; this.gap = 6; this.n = 1400; this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 3); this.sid = new Float32Array(this.n * 4); const idx = []; for (let i = 0; i < this.n / 4; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('sid', new THREE.BufferAttribute(this.sid, 4)); this.g.setIndex(idx); this.a = { value: 0 }; this.w = { value: 1 };
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...SHINE, side: THREE.DoubleSide, uniforms: { uA: this.a, uW: this.w }, vertexShader: 'attribute vec4 sid; uniform float uW; varying float vS,vK; void main(){ vS=sign(sid.w); vK=abs(sid.w); vec3 s=normalize(cross(sid.xyz,position-cameraPosition)); float d=distance(position,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(position+s*vS*max(uW,d*.0065)*vK,1.); }',
      fragmentShader: 'uniform float uA; varying float vS,vK; void main(){ float r=abs(vS); float c=smoothstep(.16,.05,r)*1.6+exp(-r*5.)*.5*(1.-r); c*=uA*min(1.,vK*1.3); gl_FragColor=vec4(vec3(.80,.87,1.)*c,c>.06?.32+.68*min(c,1.):0.); }' }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 30; scene.add(this.m); this.rnd = random(3);
  }
  strike(from, to, size, calm) {
    let k = 0; const { pos, sid, rnd } = this, seg = (a, b, w) => { if (k + 4 > this.n) return; const d = b.clone().sub(a).normalize(); [[a, -w], [a, w], [b, w], [b, -w]].forEach(([p, s], j) => { pos.set([p.x, p.y, p.z], (k + j) * 3); sid.set([d.x, d.y, d.z, s], (k + j) * 4); }); k += 4; };
    const path = (a, b, w, depth) => { let pts = [a, b], amp = a.distanceTo(b) * .13; for (let i = 0; i < (depth ? 4 : 6); i++) { const q = [pts[0]]; for (let j = 1; j < pts.length; j++) { q.push(pts[j - 1].clone().lerp(pts[j], rnd(.4, .6)).add(V3(rnd(-1, 1), rnd(-.4, .4), rnd(-1, 1)).multiplyScalar(amp)), pts[j]); } pts = q; amp *= .52; }
      for (let j = 1; j < pts.length; j++) seg(pts[j - 1], pts[j], w); if (depth < 2) for (let j = 4; j < pts.length * .8; j += Math.round(rnd(5, 13))) { const p = pts[j], e = p.clone().add(V3(rnd(-1, 1), rnd(-1.1, -.3), rnd(-1, 1)).multiplyScalar(a.distanceTo(b) * rnd(.08, .24))); path(p, e, w * .45, depth + 1); } };
    path(from, to, 1, 0); sid.fill(0, k * 4); for (let i = k; i < this.n; i++) pos.set([0, -1e5, 0], i * 3); this.g.attributes.position.needsUpdate = this.g.attributes.sid.needsUpdate = true; this.w.value = size; this.age = 0; this.calm = calm; const c = to.clone().normalize(); U.uFlashDir.value.set(from.x, Math.max(from.y * .5, 1), from.z).normalize(); this.m.visible = true; this.onstrike?.();
  }
  update(dt) { this.age += dt; const t = this.age; if (t > 2.2) { if (this.m.visible) { this.m.visible = false; U.uFlash.value = 0; } return; } this.a.value = (this.calm ? smooth(0, .4, t) : smooth(0, .07, t)) * (1 - smooth(.35, this.calm ? 2.2 : 1.1, t)); U.uFlash.value = this.calm ? 0 : .85 * smooth(0, .09, t) * (1 - smooth(.12, 1.25, t)); }
}

/** Ribbons carried along by the wind. `flow(p, v, t)` writes the air's velocity at p into v. */
export class Flow {
  constructor(scene, n = 80, len = 26) {
    this.n = n; this.len = len; const N = n * len; this.p = new Float32Array(N * 2 * 3); this.d = new Float32Array(N * 2 * 3); this.k = new Float32Array(N * 2 * 2); const idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < len; j++) { const a = (i * len + j) * 2; this.k.set([-1, j / (len - 1), 1, j / (len - 1)], a * 2); if (j) idx.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); }
    this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('dir', new THREE.BufferAttribute(this.d, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('k', new THREE.BufferAttribute(this.k, 2)); this.g.setIndex(idx);
    this.a = { value: 0 }; this.w = { value: .03 }; this.col = { value: new THREE.Color(1, 1, 1) };
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...PLAIN, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: this.a, uW: this.w, uC: this.col }, vertexShader: 'attribute vec3 dir; attribute vec2 k; uniform float uW; varying float vS,vT,vN; void main(){ vS=k.x; vT=k.y; vec3 e=position-cameraPosition; float d=length(e); vN=smoothstep(uW*150.,uW*420.,d); vec3 s=normalize(cross(dir,e)+1e-6); float w=max(uW,d*.0009)*(.25+.75*(1.-vT)); gl_Position=projectionMatrix*viewMatrix*vec4(position+s*k.x*w,1.); }',
      fragmentShader: 'uniform float uA; uniform vec3 uC; varying float vS,vT,vN; void main(){ float a=uA*vN*pow(1.-vT,1.3)*smoothstep(0.,.06,vT)*(1.-vS*vS); gl_FragColor=vec4(uC,a);\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 22; this.m.visible = false; scene.add(this.m); this.head = Array.from({ length: n }, () => V3()); this.life = new Float32Array(n); this.age = new Float32Array(n); this.hist = Array.from({ length: n }, () => []); this.rnd = random(9); this.on = false; this.v = V3(); this.t = 0; this.hide = 0; // hide: how much is broken; the lines give way to the real thing
  }
  /** `def`: { seed(rnd) -> point, flow, step (seconds between trail points), speed, width, color } */
  start(def) { this.def = def; this.on = !!def; if (!def) return; this.w.value = def.width || .03; this.col.value.set(def.color || '#ffffff'); for (let i = 0; i < this.n; i++) { this.head[i].copy(def.seed(this.rnd)); this.age[i] = this.rnd(def.life || 4); this.hist[i] = []; } if (this.a.value < .01) for (let q = 0; q < 60; q++) this.advance(.05); }
  advance(dt) { const f = this.def; this.t += dt; this.tick = (this.tick || 0) + dt; const mark = this.tick > (f.step || .05); if (mark) this.tick = 0; for (let i = 0; i < this.n; i++) { const h = this.head[i]; this.age[i] += dt; if (this.age[i] > (f.life || 4)) { h.copy(f.seed(this.rnd)); this.age[i] = this.rnd(.6); this.hist[i].length = 0; } f.flow(h, this.v, this.t); h.addScaledVector(this.v, dt); if (mark || !this.hist[i].length) { this.hist[i].unshift([h.x, h.y, h.z]); if (this.hist[i].length > this.len) this.hist[i].pop(); } else this.hist[i][0] = [h.x, h.y, h.z]; } }
  update(dt) {
    const go = this.on ? (this.def.alpha ?? .7) * Math.max(0, 1 - this.hide * 4) : 0; this.a.value += (go - this.a.value) * Math.min(1, dt * 3); this.m.visible = this.a.value > .01; if (!this.m.visible || !this.def) return; this.advance(Math.min(dt, .05)); const { p, d, len } = this;
    for (let i = 0; i < this.n; i++) { const H = this.hist[i], L = H.length; for (let j = 0; j < len; j++) { const q = H[Math.min(j, L - 1)], a = H[Math.max(0, Math.min(j, L - 1) - 1)], b = H[Math.min(j + 1, L - 1)], o = (i * len + j) * 6; for (let s = 0; s < 2; s++) { p[o + s * 3] = q[0]; p[o + s * 3 + 1] = q[1]; p[o + s * 3 + 2] = q[2]; d[o + s * 3] = a[0] - b[0]; d[o + s * 3 + 1] = a[1] - b[1]; d[o + s * 3 + 2] = a[2] - b[2]; } } }
    this.g.attributes.position.needsUpdate = this.g.attributes.dir.needsUpdate = true;
  }
}
