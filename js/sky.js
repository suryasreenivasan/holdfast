// The sky dome with drifting clouds, and the light it throws on everything (a small baked copy of the same sky).
import { THREE, U, NOISE, AIR, airUniforms } from './kit.js';

const FRAG = /* glsl */`${NOISE}${AIR}
uniform float uCover,uFine,uBake; uniform vec2 uDrift; varying vec3 vD;
float lay(vec2 p){ float b=texture2D(tNoise,p*.043).r*.55+texture2D(tNoise,p*.13+.37).r*.27+texture2D(tNoise,p*.034+.7).b*.18; if(uFine>0.) b+=(texture2D(tNoise,p*.47).r-.5)*.13+(texture2D(tNoise,p*1.31).g-.5)*.07; return b; }
void main(){
  vec3 d=normalize(vD); if(uBake>0.&&d.y<0.){ gl_FragColor=vec4(mix(uHor*.55,uGnd,smoothstep(0.,-.18,d.y)),1.); return; }
  vec3 c=air(d); float s=max(dot(d,uSunDir),0.);
  if(d.y>.004){
    vec2 p=d.xz/(d.y+.10)*3.+uDrift; float th=mix(.74,.24,uCover),n=lay(p); float k=smoothstep(th,th+mix(.20,.30,uCover),n);
    if(k>.002){
      vec2 l=uSunDir.xz/(uSunDir.y+.35)*.55; float n1=lay(p+l*.5),n2=uFine>0.?lay(p+l*1.2):n1; float shade=clamp((n1-th)*2.2+(n2-th)*1.4,0.,1.6);
      float lit=exp(-shade*1.55),thick=smoothstep(th,th+.55,n);
      vec3 hi=uSunCol*(.62+.7*pow(s,5.)*(1.-k*.7))+uZen*.35+uHor*.28; vec3 lo=mix(uHor*.62+uZen*.22,uHor*.34+uZen*.10,uDark);
      vec3 cc=mix(lo,hi,lit*(1.-uDark*.82)); cc*=1.-uDark*.42*thick; cc*=1.+uDark*2.6*(n-.52);
      cc+=vec3(.8,.86,1.)*uFlash*(.25+1.5*pow(max(dot(d,uFlashDir),0.),14.))*(.5+n);
      float far=smoothstep(.0,.16,d.y); c=mix(c,mix(uHor,cc,far*.92+.08*uDark),k*mix(.25,1.,far)*.97);
    }
    float disc=smoothstep(.99990,.99996,dot(d,uSunDir)); c+=uSunCol*disc*30.*(1.-k)*uGlow*(1.-uBake);
  }
  c=murk(c,cameraPosition,cameraPosition+d*(uBake>0.?2500.:9000.)*mix(1.,.010,smoothstep(-.02,.22,d.y)));
  gl_FragColor=vec4(c,1.);
  if(uBake<.5){
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(ign(gl_FragCoord.xy)-.5)/255.;
  }
}`;
export class Sky {
  constructor(renderer) {
    this.r = renderer; const make = bake => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !bake, uniforms: { ...airUniforms(), uFine: { value: bake ? 0 : 1 }, uBake: { value: bake ? 1 : 0 } }, vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=${bake ? 'p' : 'p.xyww'}; }`, fragmentShader: FRAG, toneMapped: !bake });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), make(false)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; // drawn after solid things, so hidden sky costs nothing
    this.scene = new THREE.Scene(); const b = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), make(true)); b.frustumCulled = false; this.scene.add(b);
    this.cube = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType }); this.cam = new THREE.CubeCamera(.1, 10, this.cube); this.pm = new THREE.PMREMGenerator(renderer);
  }
  /** Re-bake the light of the sky. Reuses its textures. */
  bake(scene) { const f = U.uFlash.value; U.uFlash.value = 0; this.cam.update(this.r, this.scene); this.env = this.pm.fromCubemap(this.cube.texture, this.env); U.uFlash.value = f; scene.environment = this.env.texture; }
}
