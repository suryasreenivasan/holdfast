// Breaking things: cuts a model into boards, wall sections and roof sections, and plays back how they move.
// The movement was worked out by Blender's rigid body simulation (see dev/blender) and is stored in data/*.bin.
import { THREE, NOISE, AIR, airUniforms, mix, random, pieceTexture, follow } from './kit.js';

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Cut a convex face by a line: keep where f(p) >= 0. A corner is [x, y, z, u, v]. */
const clip = (P, f) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = f(a), y = f(b); if (x >= 0) o.push(a); if (x >= 0 !== y >= 0) { const t = x / (x - y); o.push(a.map((q, j) => q + (b[j] - q) * t)); } } return o; };

/**
 * Give every corner of a geometry the number of the piece it belongs to.
 *  who(x, y, z): the piece at a point. row: cut flat sheets into rows this high whose ends don't line up, like boards; 0 keeps every part whole.
 */
export function cut(g, who, row = 0, edge = .16) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array, c = g.attributes.tint?.array, ix = g.index.array, parts = g.userData.parts || [0], P = [], N = [], T = [], C = [], A = [], I = []; let k = 0;
  const start = new Uint32Array(p.length / 3); { let q = 0; for (let i = 0; i < start.length; i++) { while (q + 1 < parts.length && parts[q + 1] <= i) q++; start[i] = q; } }
  if (!row) { // whole parts
    const id = parts.map((s, q) => { const e = parts[q + 1] ?? start.length; let x = 0, y = 0, z = 0; for (let i = s; i < e; i++) { x += p[i * 3]; y += p[i * 3 + 1]; z += p[i * 3 + 2]; } const m = e - s || 1; return who(x / m, y / m, z / m); }), a = new Float32Array(start.length); for (let i = 0; i < a.length; i++) a[i] = id[start[i]]; g.setAttribute('aP', new THREE.BufferAttribute(a, 1)); return g;
  }
  const add = (poly, nr, tint, id) => { for (const q of poly) { P.push(q[0], q[1], q[2]); N.push(...nr); T.push(q[3], q[4]); if (c) C.push(...tint); A.push(id); } for (let i = 1; i + 1 < poly.length; i++) I.push(k, k + i, k + i + 1); k += poly.length; };
  const seen = new Set();
  for (let t = 0; t < ix.length; t += 3) { if (seen.has(t)) continue; let v = [ix[t], ix[t + 1], ix[t + 2]]; if (t + 3 < ix.length && ix[t + 3] === v[0] && ix[t + 4] === v[2] && n[ix[t + 5] * 3] === n[v[0] * 3]) { v.push(ix[t + 5]); seen.add(t + 3); } // two triangles made by Geo.quad
    const poly = v.map(i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2], u[i * 2], u[i * 2 + 1]]), nr = [n[v[0] * 3], n[v[0] * 3 + 1], n[v[0] * 3 + 2]], tint = c && [c[v[0] * 4], c[v[0] * 4 + 1], c[v[0] * 4 + 2], c[v[0] * 4 + 3]], flat = Math.abs(nr[1]) > .97, V = flat ? [0, 0, 1] : (() => { const y = nr[1], a = [-nr[0] * y, 1 - y * y, -nr[2] * y], l = Math.hypot(...a); return a.map(q => q / l); })(), H = flat ? [1, 0, 0] : (() => { const l = Math.hypot(nr[0], nr[2]); return [nr[2] / l, 0, -nr[0] / l]; })();
    const dv = Math.abs(nr[1]) > .3 && !flat ? poly[0][4] - (V[0] * poly[0][0] + V[1] * poly[0][1] + V[2] * poly[0][2]) : 0, fv = q => V[0] * q[0] + V[1] * q[1] + V[2] * q[2] + dv, fh = q => H[0] * q[0] + H[1] * q[1] + H[2] * q[2], vs = poly.map(fv), r0 = Math.floor(Math.min(...vs) / row + 1e-4), r1 = Math.ceil(Math.max(...vs) / row - 1e-4);
    for (let r = r0; r < r1; r++) { let band = clip(clip(poly, q => fv(q) - r * row), q => (r + 1) * row - fv(q)); if (band.length < 3) continue; const hs = band.map(fh), h0 = Math.min(...hs), h1 = Math.max(...hs), o = band[0], ov = fv(o), oh = fh(o), vm = (r + .5) * row, at = h => { const a = h - oh, b = vm - ov; return who(o[0] + H[0] * a + V[0] * b, o[1] + H[1] * a + V[1] * b, o[2] + H[2] * a + V[2] * b); }, shift = (hash(r, Math.round(nr[0] * 3 + nr[2] * 7)) - .5) * 2 * edge, dh = .08; let a = h0, id = at(h0 + 1e-3 + shift);
      for (let h = h0 + dh; h < h1 + dh; h += dh) { const e = Math.min(h, h1), j = e >= h1 ? -1 : at(e + shift); if (j === id || (e < h1 && e - a < .1)) continue; if (e >= h1 || j !== id) { const cell = clip(clip(band, q => fh(q) - a), q => e - fh(q)); if (cell.length > 2) add(cell, nr, tint, id); a = e; id = j; if (e >= h1) break; } } }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); if (c) o.setAttribute('tint', new THREE.Float32BufferAttribute(C, 4)); o.setAttribute('aP', new THREE.Float32BufferAttribute(A, 1)); o.setIndex(k > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.dispose(); return o;
}

/** Named groups of pieces, each with a middle. `near` finds the closest piece of a group. */
export class Pieces {
  constructor() { this.list = [{ g: '', c: [0, 0, 0] }]; this.groups = {}; }
  add(g, x, y, z) { (this.groups[g] ||= []).push(this.list.length); this.list.push({ g, c: [x, y, z] }); return this.list.length - 1; }
  near(g, x, y, z) { let b = 0, d = 1e9; for (const i of this.groups[g] || []) { const c = this.list[i].c, q = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (q < d) { d = q; b = i; } } return b; }
}

const shadow = follow(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }));
/** One building that can break. Every piece has a strength at which it lets go, and a recorded path from then on. */
export class Wreck {
  constructor(pieces, name, floor = -1e9) { this.floor = floor; this.down = new Uint8Array(pieces.list.length); this.p = pieces.list; this.n = this.p.length; this.name = name; this.tex = pieceTexture(this.n); this.d = this.tex.image.data; this.t = new Float32Array(this.n).fill(-1); this.mode = new Array(this.n).fill(null); this.modes = {}; this.back = false; this.moving = false; this.loose = 0; this.level = 0; this.p.forEach((q, i) => this.d.set(q.c, i * 12 + 8)); }
  /** Let these meshes follow the pieces, in their shadows as well. */
  dress(...meshes) { for (const m of meshes) { m.customDepthMaterial = shadow; m.frustumCulled = false; } }
  async load(modes) { await Promise.all(modes.map(async m => { if (this.modes[m]) return; const r = await fetch(new URL(`../data/${this.name}-${m}.bin`, import.meta.url)); if (!r.ok) throw new Error('fetch ' + m); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new Uint32Array(b, 0, 4), [n, F, fps, unit] = h; if (n !== this.n) throw new Error(`${this.name}-${m}: made for ${n} pieces, not ${this.n}`);
    const thr = new Float32Array(b, 16, n), del = new Float32Array(b, 16 + n * 4, n), raw = new Int16Array(b, 16 + n * 8, n * F * 7), pos = new Int16Array(raw.length); for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { let s = 0; for (let f = 0; f < F; f++) { s += raw[(i * 7 + j) * F + f]; pos[(i * F + f) * 7 + j] = s; } } const u = unit / 1e5, M = this.modes[m] = { F, fps, unit: u, thr, del, pos }; if (this.name === 'house' && m === 'water') { M.water = 3; M.float = this.p.map((q, i) => i > 0 && pos[(i * F + F - 1) * 7 + 1] * u + q.c[1] > 1.2); } })); } // the house was worked out in water 3 m deep: what floats there follows the water shown
  /** Let go of everything weaker than `s` (0 to 1). `extra(i, piece)` can make some pieces weaker, or return -1 to hold them. */
  strike(mode, s, extra) { s = Math.min(s, 1.02); const M = this.modes[mode]; if (!M || this.back) return; for (let i = 1; i < this.n; i++) { if (this.t[i] >= 0 || this.mode[i]) continue; const e = extra ? extra(this.p[i], i) : 0; if (e < 0) continue; if (M.thr[i] <= s + e && M.thr[i] < 2) { this.mode[i] = M; this.t[i] = -M.del[i] - 1e-3; this.loose++; this.moving = true; } } }
  restore() { if (this.loose) { this.back = true; this.moving = true; } }
  /** Put everything back at once. */
  reset() { this.back = this.moving = false; this.loose = 0; this.t.fill(-1); this.down.fill(0); this.mode.fill(null); for (let i = 0; i < this.n; i++) this.write(i, null); this.tex.needsUpdate = true; }
  write(i, M, t = 0) {
    const d = this.d, o = i * 12; if (!M || t <= 0) { d[o] = d[o + 1] = d[o + 2] = d[o + 3] = d[o + 4] = d[o + 5] = d[o + 6] = 0; d[o + 7] = 1; return false; }
    const x = Math.min(t * M.fps, M.F - 1.001), f = Math.floor(x), k = x - f, a = (i * M.F + f) * 7, b = a + 7, p = M.pos; for (let j = 0; j < 3; j++) d[o + j] = mix(p[a + j], p[b + j], k) * M.unit; if (M.float?.[i]) d[o + 1] = Math.max(Math.min(.12 - d[o + 9], d[o + 1]), d[o + 1] + (this.level - M.water) * Math.min(1, t * .7)); let w = 0; const s = p[a + 3] * p[b + 3] + p[a + 4] * p[b + 4] + p[a + 5] * p[b + 5] + p[a + 6] * p[b + 6] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) { const q = d[o + 4 + j] = mix(p[a + 3 + j], p[b + 3 + j] * s, k); w += q * q; } w = 1 / Math.sqrt(w || 1); for (let j = 4; j < 8; j++) d[o + j] *= w; return t * M.fps < M.F - 1;
  }
  update(dt) {
    if (this.loose && Math.abs(this.level - (this.lev0 ?? 0)) > .01) this.moving = true; this.lev0 = this.level; if (!this.moving) return false; let live = false; const back = this.back;
    for (let i = 1; i < this.n; i++) { const M = this.mode[i]; if (!M) continue; const end = (M.F - 1) / M.fps; if (back) { const t = Math.min(this.t[i], end); this.t[i] = t - dt * Math.max(2.5, t * 3.2); if (this.t[i] <= 0) { this.t[i] = -1; this.mode[i] = null; this.down[i] = 0; this.loose--; this.write(i, null); } else { this.write(i, M, this.t[i]); live = true; } } else { const was = this.t[i]; this.t[i] += dt; if (was <= 0 && this.t[i] > 0) this.onfree?.(this.p[i], i); if (M.water || this.t[i] < end + .2 || was < end + .2) { this.write(i, M, this.t[i]); if (this.t[i] < end) live = true; if (!this.down[i] && this.d[i * 12 + 1] + this.p[i].c[1] < this.floor) { this.down[i] = 1; this.onland?.(this.p[i], i, this.d[i * 12] + this.p[i].c[0], this.d[i * 12 + 2] + this.p[i].c[2]); } } } }
    if (back && !live) { this.back = false; this.loose = 0; } this.moving = live; this.tex.needsUpdate = true; return true;
  }
  /** How much is loose, from 0 to 1 (or of one group). */
  share(g) { let a = 0, b = 0; for (let i = 1; i < this.n; i++) if (!g || this.p[i].g === g) { b++; if (this.mode[i] && this.t[i] > 0) a++; } return b ? a / b : 0; }
  at(i, v, q) { const d = this.d, o = i * 12; v.set(d[o], d[o + 1], d[o + 2]); q.set(d[o + 4], d[o + 5], d[o + 6], d[o + 7]); }
}

/** What every breaking place does each step: move the water, let go of what is too weak, and redraw the shadows.
 *  water: [metres a second for a tsunami, for a flood]; full: how deep the water is at strength 1; at: where it is measured */
export function ruin(S, world, wreck, sea, dust, { speed, full, at = 0, weak, wind0 = 33, wind1 = 52 }) {
  let dirty = 0, tick = 0; return dt => {
    const kind = world.kind, wet = kind === 'tsunami' || kind === 'flood'; let mode = null, s = 0; const lev = sea.run(world.calm ? 1 : dt, wet ? world.depth : 0, kind === 'tsunami' ? speed[0] : speed[1], kind === 'tsunami');
    if (lev > 0) { if (wet) { mode = 'water'; s = sea.depth(at) / full; } } else if (kind === 'hurricane') { mode = 'wind'; s = (world.now.wind - wind0) / wind1; } else if (kind === 'quake') { mode = 'quake'; s = world.quake; }
    if (mode && s > .02) { const n = wreck.loose; wreck.strike(mode, s, weak); if (wreck.loose > n) S.hurtBy = mode === 'wind' ? 'hurricane' : mode; }
    if (wreck.update(world.calm ? 20 : dt)) { dirty += dt; tick += dt; if (dirty > .1 || !wreck.moving) { dirty = 0; world.shade(); } if (tick > 1.4 || !wreck.moving) { tick = 0; world.heights(); } } dust.update(dt); return mode;
  };
}

/** Dust, spray and splinters thrown up when something breaks. */
export class Puffs {
  constructor(scale = 1, max = 90) {
    this.max = max; this.i = 0; this.scale = scale; this.r = random(33); this.clock = { value: 0 }; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(-99), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('pA', this.a); g.setAttribute('pB', this.b); g.setAttribute('pC', this.c); g.instanceCount = max;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...airUniforms(), uNow: this.clock }, vertexShader: `attribute vec4 pA,pB,pC; uniform float uNow; uniform vec3 uWind; varying vec2 vQ; varying float vA,vS; varying vec3 vC; void main(){ float t=uNow-pB.w,life=2.2+pC.w*2.6,k=t/life; vQ=position.xy; vS=pC.w*17.; vC=pC.rgb; vA=(k<0.||k>1.)?0.:smoothstep(0.,.07,k)*pow(1.-k,1.6); vec3 w=pA.xyz+pB.xyz*(1.-exp(-t*1.5))/1.5+uWind*.45*max(0.,t-.35)*step(0.,t); float s=pA.w*(.35+1.3*sqrt(max(k,0.))); float a=vS+t*.35; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec4 v=viewMatrix*vec4(w,1.); v.xy+=m*position.xy*s; gl_Position=vA>0.?projectionMatrix*v:vec4(2.,2.,2.,1.); }`,
      fragmentShader: `${NOISE}${AIR} varying vec2 vQ; varying float vA,vS; varying vec3 vC; void main(){ float r=length(vQ); vec2 q=vQ*.16+vS*.13; float n=texture2D(tNoise,q).r*.6+texture2D(tNoise,q*3.1).g*.4; float a=smoothstep(1.,.15,r+(n-.5)*1.1)*vA*.62; if(a<.004) discard; vec3 l=uHor*.62+uZen*.2+uSunCol*.34*(.6+.4*vQ.y); gl_FragColor=vec4(vC*l*(.75+.5*n),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 16; this.m.visible = false; this.last = -99;
  }
  add(x, y, z, colour = [.72, .66, .58], big = 1, up = 1) { const r = this.r, i = this.i++ % this.max, s = this.scale; this.a.setXYZW(i, x, y, z, s * big * r(.7, 1.5)); this.b.setXYZW(i, r(-1.2, 1.2) * s, r(.2, 1.4) * up * s, r(-1.2, 1.2) * s, this.clock.value); this.c.setXYZW(i, ...colour, r()); this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.last = this.clock.value; this.m.visible = true; }
  update(dt) { this.clock.value += dt; if (this.m.visible && this.clock.value - this.last > 5) this.m.visible = false; }
}
