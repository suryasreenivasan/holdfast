// The world upside down: the scene drawn once more from below the water, small, so that water, floods and wet ground can show what stands beside them.
import { THREE, U, blank } from './kit.js';
import { shown } from './lens.js';
/** Things on this layer are left out of the reflection: the water itself, rain, grass and explanations. */
export const UNMIRRORED = 1;
export const unmirror = o => { o.traverse(q => q.layers.set(UNMIRRORED)); return o; };
const UP = new THREE.Vector3(0, 1, 0), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), HALF = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
export class Mirror {
  constructor(r) { this.r = r; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; this.R = new THREE.Matrix4(); this.plane = new THREE.Plane(); this.n = 0; this.count = 0; this.q = new THREE.Vector4(); this.y = NaN; this.black = new THREE.Color(0); this.was = new THREE.Color(); }
  resize(w, h) { w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (this.rt?.width === w && this.rt.height === h) return; this.rt?.dispose(); this.rt = shown(new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); this.y = NaN; }
  off() { U.uMirY.value.y = 0; U.tMirror.value = blank; this.y = NaN; }
  /** Draw what a still surface at height `y` would show. `every`: 2 draws it in every second picture only; the spot each point looks up stays right in between. */
  draw(scene, cam, y, power, every = 1, near = .2) {
    if (cam.matrixWorld.elements[13] < y + .05) return this.off(); U.uMirY.value.set(y, power, near); if (this.n++ % every && Math.abs(this.y - y) < .2) return; this.y = y; this.count++;
    const c = this.cam, R = this.R.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), P = c.projectionMatrix, e = P.elements, q = this.q;
    c.matrixWorld.multiplyMatrices(R, cam.matrixWorld); c.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, R); P.copy(cam.projectionMatrix); c.near = cam.near; c.far = cam.far;
    // tilt the near side of the view so that it lies on the water: nothing below the surface may show
    const p = this.plane.set(UP, -(y - .02)).applyMatrix4(c.matrixWorldInverse, N3.getNormalMatrix(c.matrixWorldInverse)); q.set((Math.sign(p.normal.x) + e[8]) / e[0], (Math.sign(p.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const k = 2 / (p.normal.x * q.x + p.normal.y * q.y + p.normal.z * q.z + p.constant * q.w); e[2] = p.normal.x * k; e[6] = p.normal.y * k; e[10] = p.normal.z * k + 1; e[14] = p.constant * k; P.premultiply(FLIP); c.projectionMatrixInverse.copy(P).invert();
    const r = this.r, a = r.getClearAlpha(); r.getClearColor(this.was); r.setClearColor(this.black, 0); U.tMirror.value = blank; U.uMirPass.value = 1; r.setRenderTarget(this.rt); r.render(scene, c); r.setRenderTarget(null); U.uMirPass.value = 0; r.setClearColor(this.was, a);
    U.uMirror.value.copy(HALF).multiply(P).multiply(c.matrixWorldInverse); U.tMirror.value = this.rt.texture;
  }
}
const N3 = new THREE.Matrix3();
