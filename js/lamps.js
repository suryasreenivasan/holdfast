// Points of light: street lamps, warning lights and lanterns. They come on when it gets dark or foggy, shine through the haze, and tell lens.js what may glow (its note jumps from 0 to .32: what lies between belongs to the explanations).
import { THREE, U, NOISE, AIR, airUniforms } from './kit.js';
import { SHINE } from './lens.js';
export const SODIUM = [1, .62, .26], WHITE = [1, .88, .70], RED = [1, .16, .08], GOLDEN = [1, .70, .32];
/** list: { at: [x, y, z], r: size of the light itself in metres, col, beat: true for a slowly breathing warning light, far: how far it lights the air (0: not at all), loose: function that says it is gone, the same one for all lights of a list that have it }.
 *  `move` is the same GLSL that moves the thing the lamps stand on. Returns the mesh; mesh.air is what a place gives to world.js as `lamps`. */
export function lights(list, { move = '', head = '', uniforms = {}, day = 0 } = {}) {
  const gone = list.find(l => l.loose)?.loose, g = new THREE.InstancedBufferGeometry(), n = list.length, a = new Float32Array(n * 4), c = new Float32Array(n * 4); list.forEach((l, i) => { a.set([...l.at, l.r], i * 4); c.set([...(l.col || WHITE), (l.beat ? 1 : 0) + (l.loose ? 2 : 0)], i * 4); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('lA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('lC', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...SHINE, uniforms: { ...airUniforms(), uSway: U.uSway, uSway2: U.uSway2, uGust: U.uGust, uLamp: U.uLamp, uDay: { value: day }, uCalm: { value: 0 }, uGone: { value: 0 }, ...uniforms }, vertexShader: `${NOISE}${AIR} attribute vec4 lA,lC; uniform vec4 uSway,uSway2; uniform float uGust,uLamp,uPx,uDay,uCalm,uGone; uniform vec3 uWind; varying vec2 vQ; varying vec4 vC; ${head}
    void main(){ vec3 r=lA.xyz,w=r; ${move} float d=distance(w,cameraPosition),s=max(lA.w*3.,d*uPx*2.6); vec3 t=murk(vec3(1.),cameraPosition,w)-murk(vec3(0.),cameraPosition,w); float k=max(uLamp,uDay)*min(1.,.25+lA.w*3./s)*(mod(lC.w,2.)>.5?mix(.35+.65*pow(.5+.5*sin(uTime*2.1+r.x*.01),2.),.8,uCalm):1.)*(lC.w>1.5?1.-uGone:1.);
      vQ=position.xy; vC=vec4(lC.rgb,k*smoothstep(0.,.5,dot(t,vec3(.333))+.12)); vec4 v=viewMatrix*vec4(w,1.); v.xyz+=normalize(-v.xyz)*lA.w*1.5; v.xy+=position.xy*s; gl_Position=vC.a>.004?projectionMatrix*v:vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ float r=length(vQ); if(r>1.) discard; float core=smoothstep(.42,.22,r),halo=pow(1.-r,3.)*.55,a=(core+halo)*vC.a; gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.97,.9),core*.55)*a,core>.03?.32+.68*core*vC.a:0.); }' }));
  m.frustumCulled = false; m.renderOrder = 26; m.onBeforeRender = () => { m.material.uniforms.uCalm.value = U.calm ? 1 : 0; m.material.uniforms.uGone.value = gone?.() ? 1 : 0; };
  m.air = list.filter(l => l.far).map(l => ({ at: l.at, r: l.far, down: l.down, col: (l.col || WHITE).map(q => q * (l.power ?? 1)), on: () => m.visible && !l.loose?.() })); return m;
}
