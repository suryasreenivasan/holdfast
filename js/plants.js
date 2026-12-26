// Trees, shrubs and grass that bend with the wind, drop their leaves in the cold and carry snow.
import { THREE, U, V3, Geo, NOISE, AIR, airUniforms, material, random, mix } from './kit.js';
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
let leafTex, needleTex;
const leaves = () => leafTex ??= canvas(512, 512, (g, w) => { const r = random(4); for (let i = 0; i < 950; i++) { const a = r(6.283), d = Math.sqrt(r()) * w * .43, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, s = r(7.5, 13), l = r(.62, 1.15) * (1 - .25 * (y / w)); g.save(); g.translate(x, y); g.rotate(r(6.283)); g.fillStyle = rgb(96 * l, 128 * l, 52 * l); g.beginPath(); g.ellipse(0, 0, s, s * .48, 0, 0, 7); g.fill(); g.strokeStyle = rgb(130 * l, 156 * l, 84 * l); g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); } });
const needles = () => needleTex ??= canvas(512, 512, (g, w) => { const r = random(8), c = w / 2; g.lineCap = 'round'; // tufts of thin needles that point outwards, with a ragged edge
  for (let i = 0; i < 520; i++) { const an = r(6.283), d = Math.sqrt(r()) * w * .37, x = c + Math.cos(an) * d, y = c + Math.sin(an) * d, a = an + r(-.75, .75), l = r(34, 72), q = r(.42, 1.35); g.strokeStyle = rgb(66 * q, 94 * q, 52 * q); g.lineWidth = r(4.5, 8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
/** Bending: grows with height above the root. aRoot = where the plant stands, and its height. */
const BEND = (k, flutter) => `{ float h=max(r.y-aRoot.y,0.)/aRoot.w; vec3 W=uWind; float s=length(W); float ph=aRoot.x*.7+aRoot.z*.9; float g=.72+.28*sin(uTime*1.7+ph)+.16*sin(uTime*4.1+ph*2.3); float b=min(s*s*${k.toFixed(6)},.62)*g*h*h*aRoot.w; w+=(W/max(s,.1))*b; w.y-=b*b*.42/aRoot.w; ${flutter ? `float f=min(.02+s*.0042,.2); w+=vec3(sin(uTime*9.+r.x*7.+r.y*3.),sin(uTime*11.+r.z*6.),cos(uTime*8.+r.z*7.))*f*.5*h;` : ''} }`;
const leafMat = (tex, evergreen) => material({ map: tex(), alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, cut: 0, roughness: .75, snow: evergreen ? 1 : .9, porous: .4, wet: .3, ao: false, tint: true, vhead: 'attribute vec4 aRoot; attribute vec3 aMid; uniform float uFrost;', move: `${evergreen ? '' : 'w=mix(w,aMid,smoothstep(.15,.7,uFrost));'} ${BEND(.00052, true)}`,
  surf: 'wn=normalize(mix(wn*(gl_FrontFacing?1.:-1.),normalize(vTint.rgb*2.-1.),.86)); gn=wn; diffuseColor.rgb=diffuseColor.rgb*(.55+.8*vTint.a)/max(vTint.rgb,.02); diffuseColor.rgb*=.8+.4*texture2D(tNoise,vRp.xz*.21).r; totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*.35*pow(max(dot(normalize(vRp-cameraPosition),uSunDir),0.),3.);' });
const barkMat = () => material({ skin: 'wood', turn: true, along: true, grain: 1.1, bump: 1.4, color: '#6d5e4d', cut: 0, roughness: .95, snow: .7, ao: false, vhead: 'attribute vec4 aRoot;', move: BEND(.00052, false), surf: 'float bk=texture2D(tNoise,vec2(vUvM.x*1.6,vUvM.y*.22)).r; diffuseColor.rgb*=.55+.9*bk;' });
let mats; const M = () => mats ??= { leaf: leafMat(leaves, false), needle: leafMat(needles, true), bark: barkMat() };

/** Many trees in as few meshes as possible. list: [{x, y, z, h, kind: 'oak'|'pine'|'shrub', seed, dense}] */
export function trees(list) {
  const out = new THREE.Group(), wood = new Geo(), roots = [], cards = { leaf: [], needle: [] };
  const mark = (k0, t) => { for (let i = k0; i < wood.k; i++) roots.push(t.x, t.y, t.z, t.h); };
  for (const t of list) {
    const r = random(t.seed || t.x * 131 + t.z * 17 + 9), base = V3(t.x, t.y || 0, t.z); t.y ||= 0; let k0 = wood.k; const H = t.h, dense = t.dense ?? 1, fat = 1 / Math.pow(dense, .42);
    const leaf = (p, size, c, kind, light) => { cards[kind].push({ p, size: size * fat, c, t, light, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r(-.9, .9), r(6.283), r(6.283))) }); };
    if (t.kind === 'pine') {
      const lean = r(-.02, .02), P = []; for (let i = 0; i <= 6; i++) P.push([base.x + lean * H * i / 6 + r(-.05, .05), base.y + H * i / 6 - .1, base.z + r(-.05, .05)]); wood.tube(P, q => H * .017 * (1 - q * .85), 7);
      const nb = Math.round(16 + 20 * dense); for (let i = 0; i < nb; i++) { const f = .30 + .68 * Math.pow(i / nb, .9), a = i * 2.4 + r(.6), L = H * (.23 * (1 - f) + .035) * r(.75, 1.25), y = base.y + H * f, A = [base.x + lean * H * f, y, base.z], B = [A[0] + Math.cos(a) * L, y + L * r(-.05, .3), A[2] + Math.sin(a) * L]; wood.tube([A, B], H * .0035, 4); const n = Math.max(3, Math.round((3 + L * 1.3) * Math.max(.6, dense))); for (let j = 0; j < n; j++) { const q = mix(.35, 1.05, j / (n - 1)); leaf(V3(mix(A[0], B[0], q) + r(-.3, .3), mix(A[1], B[1], q) + r(-.1, .35), mix(A[2], B[2], q) + r(-.3, .3)), H * .062 * r(.8, 1.3), V3(base.x, y - H * .05, base.z), 'needle', .3 + .5 * q); } }
    } else if (t.kind === 'shrub') { const n = 26 * dense; for (let i = 0; i < n; i++) { const d = V3(r(-1, 1), r(.05, 1), r(-1, 1)).normalize(); leaf(base.clone().add(V3(d.x * H * .62, d.y * H * .78, d.z * H * .62).multiplyScalar(r(.62, 1))), H * .36, base.clone().add(V3(0, H * .15, 0)), t.leaf || 'leaf', .25 + .6 * d.y); } }
    else {
      const crown = base.clone().add(V3(0, H * .64, 0)), R = V3(H * .36, H * .34, H * .36), grow = (a, dir, L, rad, depth) => { const b = a.clone().addScaledVector(dir, L); wood.tube([a.toArray(), a.clone().lerp(b, .5).add(V3(r(-1, 1), r(-.3, .3), r(-1, 1)).multiplyScalar(L * .06)).toArray(), b.toArray()], q => rad * (1 - q * .38), depth ? 5 : 9); if (depth < 3) { const n = depth ? 3 : 5; for (let i = 0; i < n; i++) { const an = i / n * 6.283 + r(1.2), s = depth ? r(.5, .8) : r(.55, .95), d = dir.clone().addScaledVector(V3(Math.cos(an), r(-.1, .35), Math.sin(an)), s).normalize(); grow(b, d, L * r(.58, .78), rad * .55, depth + 1); } } };
      grow(base.clone().add(V3(0, -.1, 0)), V3(r(-.05, .05), 1, r(-.05, .05)).normalize(), H * .26, H * .024, 0);
      const n = Math.round(330 * dense), blobs = Array.from({ length: 11 }, () => V3(r(-1, 1), r(-.75, 1), r(-1, 1)).normalize().multiplyScalar(r(.45, .72)));
      for (let i = 0; i < n; i++) { const b = blobs[i % blobs.length], d = V3(r(-1, 1), r(-1, 1), r(-1, 1)).normalize(), p = b.clone().add(d.multiplyScalar(r(.26, .44))); leaf(crown.clone().add(p.clone().multiply(R)), H * .088 * r(.8, 1.3), crown.clone().add(b.clone().multiply(R).multiplyScalar(.7)).add(V3(0, -H * .06, 0)), 'leaf', .22 + .5 * Math.max(0, p.length() - .3) + .22 * p.y); }
    }
    mark(k0, t);
  }
  if (wood.k) { const g = wood.build(); g.setAttribute('aRoot', new THREE.Float32BufferAttribute(roots, 4)); const m = new THREE.Mesh(g, M().bark); m.castShadow = m.receiveShadow = true; out.add(m); }
  for (const kind of ['leaf', 'needle']) { const L = cards[kind]; if (!L.length) continue; const n = L.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), tint = new Float32Array(n * 16), root = new Float32Array(n * 16), mid = new Float32Array(n * 12), nor = new Float32Array(n * 12), idx = new Uint32Array(n * 6), v = V3(), nn = V3();
    L.forEach((c, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => { const k = i * 4 + j; v.set(a * c.size, b * c.size, 0).applyQuaternion(c.q).add(c.p); pos.set([v.x, v.y, v.z], k * 3); uv.set([(a + 1) / 2, (b + 1) / 2], k * 2); nn.copy(v).sub(c.c).normalize(); tint.set([nn.x * .5 + .5, nn.y * .5 + .5, nn.z * .5 + .5, c.light], k * 4); nor.set([nn.x, nn.y, nn.z], k * 3); root.set([c.t.x, c.t.y, c.t.z, c.t.h], k * 4); mid.set([c.p.x, c.p.y, c.p.z], k * 3); }); idx.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); });
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['tint', tint, 4], ['aRoot', root, 4], ['aMid', mid, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, M()[kind]); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ map: M()[kind].map, alphaTest: .42, side: THREE.DoubleSide }); if (kind === 'leaf') m.userData.leafy = true; out.add(m); }
  return out;
}

/** Grass blades, lit once per corner because they are only a pixel or two wide. `where(x, z)` says whether grass grows there; `area` = [x0, x1, z0, z1]; `sun` is the light that casts the shadows. */
export function grass(n, area, where, sun, h = .11) {
  const one = new THREE.BufferGeometry(), p = [], r = random(31), uv = []; for (let i = 0; i < 4; i++) { const a = r(6.283), x = r(-.09, .09), z = r(-.09, .09), l = r(.6, 1.1), dx = Math.cos(a) * .0095, dz = Math.sin(a) * .0095, bx = r(-.35, .35) * l, bz = r(-.35, .35) * l; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + bx * .1, l, z + bz * .1); uv.push(0, 0, 0, 0, 0, 1); } one.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); one.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const uniforms = { ...airUniforms(), uHeat: U.uHeat, uCutA: U.uCutA, uCutB: U.uCutB, uCut: U.uCut, tSh: { get value() { return sun.shadow.map ? sun.shadow.map.depthTexture : null; } }, mSh: { get value() { return sun.shadow.matrix; } } };
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms, vertexShader: `precision highp sampler2DShadow; ${NOISE}${AIR} uniform sampler2DShadow tSh; uniform mat4 mSh; uniform vec3 uWind,uCutA,uCutB; uniform float uSnow,uWet,uHeat,uCut; varying vec3 vC;
    void main(){ vec3 r=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz,w=r; float gh=uv.y,s=length(uWind),gu=.6+.4*sin(uTime*3.1+r.x*.9+r.z*.7)+.25*sin(uTime*7.3+r.x*2.1); w+=uWind/max(s,.1)*min(s*.004,.12)*gu*gh; w.y-=min(s*.0016,.05)*gh*gu+uSnow*.10;
      vec3 c=pow(vec3(.408,.498,.227),vec3(2.2))*mix(.42,1.2,gh)*(.75+.6*textureLod(tNoise,r.xz*.07,0.).r); c=mix(c,vec3(.30,.27,.11),smoothstep(.55,.8,textureLod(tNoise,r.xz*.31+.3,0.).r)*.5+uHeat*.35); c*=1.-.2*uWet; c=mix(c,vec3(.86,.9,.95),uSnow*.8);
      vec4 q=mSh*vec4(w+vec3(0.,.03,0.),1.); float sh=1.; if(all(lessThan(abs(q.xyz-.5),vec3(.5)))) sh=texture(tSh,vec3(q.xy,q.z-.0004));
      vC=c*(uSunCol*2.3*max(uSunDir.y,0.)*sh+(uHor*.5+uZen*.5)*.95); vC=murk(vC,cameraPosition,w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      if(uCut>0.&&all(greaterThan(r,uCutA))&&all(lessThan(r,uCutB))) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new THREE.InstancedMesh(one, mat, n);
  const o = new THREE.Object3D(); let k = 0; for (let i = 0; i < n * 3 && k < n; i++) { const x = r(area[0], area[1]), z = r(area[2], area[3]); if (!where(x, z)) continue; o.position.set(x, 0, z); o.rotation.y = r(6.283); o.scale.set(1.3, h * r(.6, 1.25), 1.3); o.updateMatrix(); m.setMatrixAt(k++, o.matrix); } m.count = m.userData.full = k; m.frustumCulled = false; return m;
}
