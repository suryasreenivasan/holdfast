// Hills from a height function, and thin ropes that stay visible at any distance.
import { THREE, U, NOISE, AIR, airUniforms, random, mix } from './kit.js';
const L = (() => { const r = random(5); return Array.from({ length: 4096 }, () => r()); })();
const at = (i, j) => L[((i * 374761393 + j * 668265263) >>> 7 ^ (i * 73 + j * 179)) & 4095];
export const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); };
export const fbm = (x, y, o = 5) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= .5; } return s; };
export const ridged = (x, y, o = 5) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise2(x, y) * 2 - 1); s += a * n * n; x = x * 2.07 + 3.1; y = y * 2.07 + 9.7; a *= .5; } return s; };
/** A grid of ground over [x0, x1] x [z0, z1]; `bend` > 1 packs points toward (fx, fz). Triangles wholly under `sea` are left out. */
export function hills(h, [x0, x1, z0, z1], nx, nz, sea = -6, focus) {
  const pos = [], uv = [], idx = [], pack = (a, b, f, t) => { if (f === undefined) return mix(a, b, t); const c = (f - a) / (b - a), s = t < c ? -Math.pow((c - t) / c, 1.7) * c : Math.pow((t - c) / (1 - c), 1.7) * (1 - c); return a + (c + s) * (b - a); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = pack(x0, x1, focus?.[0], i / nx), z = pack(z0, z1, focus?.[1], j / nz); pos.push(x, h(x, z), z); uv.push(x, z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < sea) continue; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Ropes: list of [ax, ay, az, bx, by, bz, radius]. Never thinner than a pixel: they fade instead, so they don't flicker. */
export function ropes(list, color, move = '') {
  const g = new THREE.InstancedBufferGeometry(), n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 3); list.forEach((q, i) => { a.set([q[0], q[1], q[2], q[6]], i * 4); b.set(q.slice(3, 6), i * 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('ra', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('rb', new THREE.InstancedBufferAttribute(b, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...airUniforms(), uC: { value: new THREE.Color(color) }, uSway: U.uSway, uSway2: U.uSway2, uGust: U.uGust, uPxr: { value: 1 } },
    vertexShader: `attribute vec4 ra; attribute vec3 rb; uniform vec4 uSway,uSway2; uniform float uTime,uGust,uPx; varying float vA,vS; varying vec3 vP; vec3 go(vec3 w){ vec3 r=w; ${move} return w; }
    void main(){ vec3 A=go(ra.xyz),B=go(rb),p=mix(A,B,position.y); vec3 e=p-cameraPosition; float d=length(e),w=max(ra.w,d*uPx*.62); vA=min(1.,ra.w/w*1.15); vS=position.x; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p+normalize(cross(B-A,e))*position.x*w,1.); }`,
    fragmentShader: `${NOISE}${AIR} uniform vec3 uC; uniform float uWet; varying float vA,vS; varying vec3 vP; void main(){ float l=.55+.45*sqrt(max(0.,1.-vS*vS)); vec3 c=uC*(1.-.3*uWet)*(uSunCol*.62+uHor*.42+uZen*.25)*l; gl_FragColor=vec4(murk(c,cameraPosition,vP),vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.renderOrder = 7; return m;
}
