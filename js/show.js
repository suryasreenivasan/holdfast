// Things that explain: force arrows, flowing paths and glows. They are drawn plainly, not lit, so they never look like part of the building.
import { THREE, V3, U } from './kit.js';
import { PLAIN } from './lens.js';
const FRAG = `uniform vec3 uC; uniform float uA,uTime,uFlow; varying vec2 vU; varying float vN; void main(){ float s=fract(vU.y*uFlow-uTime*1.4); float k=uFlow>0.?.55+.45*smoothstep(.0,.35,s)*smoothstep(1.,.65,s):1.; gl_FragColor=vec4(uC*(.72+.28*vN),uA*k);\n#include <colorspace_fragment>\n}`;
const VERT = `varying vec2 vU; varying float vN; void main(){ vU=uv; vec3 n=normalize(normalMatrix*normal); vN=clamp(n.z*.6+n.y*.4+.3,0.,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const ink = (color, { flow = 0, alpha = 1, through = false } = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, ...PLAIN, depthTest: !through, depthWrite: !through && alpha === 1, uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: alpha }, uTime: U.uTime, uFlow: { value: flow } } });
export const RED = '#d8401f', BLUE = '#1d7fd1', WARM = '#f08a1c', GOLD = '#ffd45e';
/** An arrow from a to b. */
export function arrow(a, b, r, mat) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.Group(), h = Math.min(l * .45, r * 5); const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l - h, 12).translate(0, (l - h) / 2, 0), mat), c = new THREE.Mesh(new THREE.ConeGeometry(r * 2.5, h, 16).translate(0, l - h / 2, 0), mat); g.add(s, c); g.position.copy(A); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.renderOrder = 25; s.renderOrder = c.renderOrder = 25; return g; }
/** A tube along points with dashes that run from the first to the last. */
export function path(pts, r, color, opt = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'catmullrom', opt.tension ?? .12), n = opt.n || pts.length * 10, g = new THREE.TubeGeometry(c, n, r, 8); const uv = g.attributes.uv, l = c.getLength(); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * l); const m = new THREE.Mesh(g, ink(color, { flow: opt.flow ?? 1 / (opt.dash || r * 26), through: opt.through, alpha: opt.alpha ?? 1 })); m.renderOrder = 24; return m; }
export const group = (...o) => { const g = new THREE.Group(); if (o.length) g.add(...o); return g; };
