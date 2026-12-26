// Shared pieces: the uniforms every shader reads, the air and fog, one weathered material, and a small geometry builder.
import * as THREE from '../vendor/three/three.module.js';
import { SKIN } from './skins.js';
export { THREE };

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed) { let s = seed >>> 0; return (a = 1, b) => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); }; }

/** Tiling noise. R: soft hills in many sizes, G: the same, finer, B: rounded lumps, A: one random number per texel. */
const noiseTexture = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), rnd = random(77);
  const lattice = Array.from({ length: 4096 }, () => rnd()), at = (x, y, p, k) => lattice[((((x % p) + p) % p) * 73 + (((y % p) + p) % p) * 179 + k * 911) & 4095];
  const val = (x, y, p, k) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(at(i, j, p, k), at(i + 1, j, p, k), u), mix(at(i, j + 1, p, k), at(i + 1, j + 1, p, k), u), v); };
  const fbm = (x, y, p, k) => { let s = 0, a = .5; for (let o = 0; o < 5; o++) { s += a * val(x * p, y * p, p, k + o); p *= 2; a *= .5; } return s; };
  const pts = Array.from({ length: 64 }, () => [rnd(), rnd()]);
  const lump = (x, y) => { let m = 9; const cx = Math.floor(x * 8), cy = Math.floor(y * 8); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = pts[((cx + i + 8) % 8) + ((cy + j + 8) % 8) * 8], dx = cx + i + q[0] - x * 8, dy = cy + j + q[1] - y * 8; m = Math.min(m, dx * dx + dy * dy); } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, i = (y * N + x) * 4;
    d[i] = 255 * clamp((fbm(u, v, 4, 0) - .5) * 1.5 + .5); d[i + 1] = 255 * clamp((fbm(u, v, 16, 9) - .5) * 1.5 + .5); d[i + 2] = 255 * clamp(lump(u, v)); d[i + 3] = 255 * rnd(); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
/** Where every loose piece is: one row per piece, holding its movement, its turn (a quaternion) and its middle. Row 0 never moves. */
export const pieceTexture = n => { const d = new Float32Array(n * 12); for (let i = 0; i < n; i++) d[i * 12 + 7] = 1; const t = new THREE.DataTexture(d, 3, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
export const NOPIECES = pieceTexture(1);
export const PIECE = /* glsl */`attribute float aP;
#ifdef USE_INSTANCING
#define FROM instanceMatrix[3].xyz
#else
#define FROM vec3(0.)
#endif
 uniform highp sampler2D tPc; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 loose(vec3 p){ int i=int(aP+.5); if(i==0) return p; vec4 d=texelFetch(tPc,ivec2(0,i),0),q=texelFetch(tPc,ivec2(1,i),0); vec3 c=texelFetch(tPc,ivec2(2,i),0).xyz; return qr(q,p-c)+c+d.xyz; }
`;
/** Plain materials (shadows, height map, glass) follow the pieces too. */
export const follow = m => { m.onBeforeCompile = s => { s.uniforms.tPc = U.tPc; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PIECE).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=loose(transformed+FROM)-FROM;'); }; m.customProgramCacheKey = () => 'follow'; return m; };

export const U = {
  tNoise: { value: noiseTexture }, uTime: { value: 0 }, uPx: { value: .001 },
  uSunDir: { value: V3(.4, .7, .5).normalize() }, uSunCol: { value: V3(1, 1, 1) }, uZen: { value: V3(.2, .4, .8) }, uHor: { value: V3(.7, .8, .9) }, uGnd: { value: V3(.3, .3, .28) },
  uGlow: { value: 1 }, uCover: { value: .3 }, uDark: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uFlash: { value: 0 }, uFlashDir: { value: V3(0, .3, -1) },
  uHaze: { value: .0001 }, uHazeH: { value: 900 }, uBank: { value: V3(-500, 30, 0) }, uBankCol: { value: V3(.85, .88, .9) },
  uWind: { value: V3() }, uGust: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uFrost: { value: 0 }, uHeat: { value: 0 },
  tTop: { value: blank }, uTop: { value: new THREE.Vector4(0, 0, 1, 1) }, uTopH: { value: new THREE.Vector2(1, 0) }, uTopL: { value: 0 }, uAO: { value: 1 },
  uCutA: { value: V3(1e6, 1e6, 1e6) }, uCutB: { value: V3(1e6, 1e6, 1e6) }, uCut: { value: 0 },
  tPc: { value: NOPIECES }, calm: false,
  tMirror: { value: blank }, uMirror: { value: new THREE.Matrix4() }, uMirY: { value: V3() }, uMirPass: { value: 0 }, uExp: { value: 1 }, // the reflection: the picture, where to look it up, its height and strength, and whether it is being drawn now
  tSkin: { value: null }, uSkin: { value: 1 }, uLamp: { value: 0 }, // surfaces made by skins.js; how bright lamps and windows are
  uSway: { value: new THREE.Vector4() }, uSway2: { value: new THREE.Vector4() }, uGlowPart: { value: 0 },
};

export const NOISE = /* glsl */`
uniform sampler2D tNoise; uniform float uTime;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
/** The air: clear-sky colour in any direction, and what haze and a bank of fog do to something seen through them. */
export const AIR = /* glsl */`
uniform vec3 uSunDir,uSunCol,uZen,uHor,uGnd,uBank,uBankCol,uFlashDir; uniform float uGlow,uHaze,uHazeH,uFlash,uDark;
vec3 air(vec3 d){
  float y=max(d.y,0.),s=max(dot(d,uSunDir),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*3.4)); c=mix(c,uHor*1.04,exp(-y*14.)*.6);
  c+=uSunCol*uGlow*(pow(s,6.)*.05+pow(s,40.)*.10+pow(s,300.)*.18);
  c+=vec3(.75,.82,1.)*uFlash*(.10+.35*pow(max(dot(d,uFlashDir)*.5+.5,0.),6.));
  return c;
}
float bankS(float y){ float q=(y-uBank.x)/uBank.y; return q<-18.?y-uBank.x:(q>18.?0.:-uBank.y*log(1.+exp(-q))); }
vec3 murk(vec3 c,vec3 ro,vec3 p){
  vec3 e=p-ro; float dist=length(e); vec3 d=e/max(dist,1e-4); float dy=e.y;
  float a=abs(dy)<1.?exp(-max(ro.y,0.)/uHazeH):(exp(-max(ro.y,0.)/uHazeH)-exp(-max(p.y,0.)/uHazeH))*uHazeH/dy;
  float k=1.-exp(-dist*uHaze*clamp(a,0.,1.));
  vec3 hz=air(normalize(vec3(d.x,max(d.y,0.)*.6+.03,d.z)));
  c=mix(c,hz,k);
  if(uBank.z>0.){
    vec2 at=p.xz; if(ro.y>uBank.x&&p.y<uBank.x) at=ro.xz+d.xz*((uBank.x-ro.y)/d.y);
    vec2 q=at*.0011+uTime*.0016; float n=texture2D(tNoise,q).r*.65+texture2D(tNoise,q*3.7+.3).r*.35;
    vec3 b=uBank; float lift=(n-.5)*b.y*3.;
    float y0=ro.y-lift,y1=p.y-lift; float m=abs(dy)<.5?1./(1.+exp(clamp((y0-b.x)/b.y,-20.,20.))):(bankS(y1)-bankS(y0))/dy;
    float t=1.-exp(-dist*b.z*clamp(m,0.,1.));
    float n2=texture2D(tNoise,q+uSunDir.xz*.03).r*.65+texture2D(tNoise,(q+uSunDir.xz*.03)*3.7+.3).r*.35;
    float top=step(b.x,ro.y); vec3 fc=uBankCol*(mix(1.,.86+(n-n2)*2.2+.24*n,top));
    fc=mix(fc,hz,(1.-exp(-dist*uHaze*.8))*.7);
    c=mix(c,fc,t);
  }
  return c;
}
`;
/** What a level surface shows of its surroundings. `s` is how its normal leans, `soft` how blurred it is. Red, green and blue are already multiplied by alpha: how much of the view something fills.
 *  Spray and other thin things add a little light without covering anything. The reflection is stored the way the screen shows it; `light` turns that back into the light it stands for (the reverse of the renderer's film curve). */
export const MIRROR = /* glsl */`uniform sampler2D tMirror; uniform mat4 uMirror; uniform vec3 uMirY; uniform float uMirPass,uExp;
vec3 light(vec3 c){ c=mat3(.64304,.05927,.00596,.31119,.93144,.06393,.04578,.00929,.93012)*pow(clamp(c,0.,.985),vec3(2.2)); c=min(c,.96); vec3 a=1.-.983729*c,b=.432951*c-.0245786,q=.238081*c+.000090537; return mat3(1.76474,-.14703,-.03634,-.67578,1.16025,-.16244,-.08896,-.01322,1.19877)*((b+sqrt(b*b+4.*a*q))/(2.*a))*(.6/uExp); }
vec4 mirrored(vec3 p,vec2 s,float soft){
  vec4 m=uMirror*vec4(p.x,uMirY.x,p.z,1.); vec2 u=m.xy/m.w,f=normalize(p.xz-cameraPosition.xz); vec2 o=vec2((s.x*f.y-s.y*f.x)*.30,dot(s,f)*1.15);
  vec2 e=smoothstep(vec2(-.02),vec2(.05),u)*smoothstep(vec2(1.02),vec2(.95),u); u+=o; u.y=clamp(u.y,.004,.996);
  vec4 c=textureLod(tMirror,u,soft)*.5+textureLod(tMirror,u+vec2(0.,o.y*.55+.006*soft),soft+.6)*.25+textureLod(tMirror,u-vec2(0.,o.y*.45+.006*soft),soft+.6)*.25; vec4 q=c.a<.004?vec4(0.):vec4(max(light(min(c.rgb/c.a,vec3(1.))),vec3(0.))*c.a,c.a); q.rgb+=pow(max(c.rgb-c.a,vec3(0.)),vec3(2.2))*(.6/uExp); return q*(e.x*e.y*uMirY.y);
}
`;
export const mirrorUniforms = () => ({ tMirror: U.tMirror, uMirror: U.uMirror, uMirY: U.uMirY, uMirPass: U.uMirPass, uExp: U.uExp });
export const airUniforms = () => Object.fromEntries(['tNoise', 'uTime', 'uSunDir', 'uSunCol', 'uZen', 'uHor', 'uGnd', 'uBank', 'uBankCol', 'uFlashDir', 'uGlow', 'uHaze', 'uHazeH', 'uFlash', 'uDark', 'uCover', 'uDrift', 'uWind', 'uPx', 'uWet', 'uSnow'].map(k => [k, U[k]]));

const COMMON = /* glsl */`
uniform float uWet,uSnow,uFrost,uAO,uCut,uGust,uHeat,uGlowPart,uSkin,uLamp; uniform sampler2DArray tSkin; uniform vec3 uCutA,uCutB,uWind; uniform sampler2D tTop; uniform vec4 uTop; uniform vec2 uTopH; uniform float uTopL;
varying vec3 vRp; varying vec2 vUvM;
#ifdef USE_TINT
varying vec4 vTint;
#endif
float topH(vec2 xz){ vec2 q=(xz-uTop.xy)*uTop.zw+.5; if(any(greaterThan(abs(q-.5),vec2(.495)))) return -1e4; return uTopH.y+uTopH.x*(1.-texture2D(tTop,q).r); }
float topL(vec2 xz,float y,float R){ vec2 q=(xz-uTop.xy)*uTop.zw+.5; vec2 e=step(abs(q-.5),vec2(.49)); return e.x*e.y*smoothstep(0.,R,uTopH.y+uTopH.x*(1.-textureLod(tTop,q,uTopL).r)-y); }
float tex(vec2 p){ return texture2D(tNoise,p).r; }
// Lit windows: q counts windows, w is where the glass is, share is how many have somebody at home. Far away it becomes single points of light, never smaller than the screen can show.
float lits(vec2 q,float w,float share){ vec2 f=fwidth(q); float l=max(0.,ceil(log2(max(max(f.x,f.y)*1.4,1e-3)))),s=exp2(l); vec2 c=q/s,e=abs(fract(c)-.5); float r=h21(floor(c)+l*17.+3.),o=step(.5,l); return step(1.-share*mix(1.,.5,o),r)*mix(w,1.-smoothstep(.12,.46,max(e.x,e.y)),o)*(.5+.6*fract(r*57.3)); }
float line(float x,float w,float fw){ float d=abs(fract(x-.5)-.5); return (1.-smoothstep(w,w+fw*1.2,d))*clamp(w*2.2/fw+.0,0.,1.); }
`;
const SWAY = /* glsl */`uniform vec4 uSway,uSway2; uniform float uTime,uGust; uniform vec3 uWind; varying vec3 vRp; varying vec2 vUvM;
#ifdef USE_TINT
attribute vec4 tint; varying vec4 vTint;
#endif
`;

/**
 * One physically based material that can get wet, collect snow, be cut open and stand in the fog.
 *  surf: GLSL that may change diffuseColor, roughnessFactor, metalnessFactor, wn (world normal), porous, holds (snow)
 *  move: GLSL that may move `w` (world position), given `r` (its resting place)
 *  skin: the name of a surface from skins.js; grain: metres per tile if not its own; bump, stain, gloss: how strongly its normal, colour and roughness show; along: follow the texture coordinates (in metres) instead of the walls and floors of the world; turn: the grain runs upwards. `surf` may set skL, the number of another surface
 *  lit:  the surface may give off light: `surf` sets glow; 'only': it is nothing but light, added to what is behind it (use with SHINE from lens.js)
 *  cut:  how far this layer keeps back from the cut (metres), or undefined to never be cut
 */
export function material(o = {}) {
  const { surf = '', move = '', cut, snow = 1, porous = .6, tint = false, head = '', vhead = '', ao = true, wet = 1, glowPart, pieces = false, uniforms = {}, skin, grain, bump = 1, stain = 1, gloss = 1, along = false, turn = false, lit = false, ...std } = o; const K = skin && SKIN[skin];
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, ...(std.alphaToCoverage ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor } : {}), ...std }); // soft edges must not look like light to lens.js
  m.defines = { ...m.defines, ...(tint ? { USE_TINT: '' } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY + (pieces ? PIECE + 'varying vec3 vRn,vWp; flat varying vec4 vQ; vec3 rest0;\n' : '') + vhead)
      .replace('#include <beginnormal_vertex>', pieces ? '#include <beginnormal_vertex>\n vRn=mat3(modelMatrix)*objectNormal; { int i=int(aP+.5); vQ=i==0?vec4(0.,0.,0.,1.):texelFetch(tPc,ivec2(1,i),0); } objectNormal=qr(vQ,objectNormal);' : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', pieces ? '#include <begin_vertex>\n rest0=transformed; transformed=loose(transformed+FROM);' : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `vec4 w4=vec4(${pieces ? 'rest0' : 'transformed'},1.);
      #ifdef USE_INSTANCING
      w4=instanceMatrix*w4;
      #endif
      w4=modelMatrix*w4; vec3 w=w4.xyz; vRp=w; vUvM=uv;
      #ifdef USE_TINT
      vTint=tint;
      #endif
      { vec3 r=w; ${pieces ? 'w=(modelMatrix*vec4(transformed,1.)).xyz;' : ''} ${move} } ${pieces ? 'vWp=w; transformed-=FROM;' : ''}
      vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + AIR + MIRROR + COMMON + (pieces ? 'varying vec3 vRn,vWp; flat varying vec4 vQ; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n#define AT vWp\n' : '#define AT vRp\n') + head)
      .replace('#include <clipping_planes_fragment>', cut === undefined ? '' : `if(uCut>0.){ vec3 a=uCutA+${cut.toFixed(3)}*vec3(1.,0.,1.),b=uCutB-${cut.toFixed(3)}*vec3(1.,0.,1.); if(all(greaterThan(vRp,a))&&all(lessThan(vRp,b))) discard; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${pieces ? 'vec3 wn=normalize(vRn)*(gl_FrontFacing?1.:-1.);' : 'vec3 wn=inverseTransformDirection(normal,viewMatrix);'} vec3 gn=wn; float porous=${porous.toFixed(2)},holds=${snow.toFixed(2)},occ=1.,dip=0.,mirK=0.; vec3 glow=vec3(0.); float dist0=length(vViewPosition);${K ? ` float skL=${K[0]}.;` : ''}
      ${tint ? 'diffuseColor.rgb*=vTint.rgb;' : ''}
      ${surf}
      ${K ? `if(uSkin>.5&&uMirPass<.5){ ${along ? `vec2 su=vUvM; vec3 a0=dFdx(vRp),a1=dFdy(vRp); vec2 b0=dFdx(su),b1=dFdy(su); vec3 c1=cross(a1,gn),c0=cross(gn,a0),tu=c1*b0.x+c0*b1.x,tv=c1*b0.y+c0*b1.y; float tm=inversesqrt(max(max(dot(tu,tu),dot(tv,tv)),1e-12)); tu*=tm; tv*=tm;` : 'vec3 an=abs(gn),tu=vec3(1.,0.,0.),tv=vec3(0.,1.,0.); vec2 su=vRp.xy; if(an.y>.7){ su=vRp.xz; tv=vec3(0.,0.,1.); } else if(an.x>an.z){ su=vRp.zy; tu=vec3(0.,0.,1.); }'}${turn ? ' su=su.yx; { vec3 t0=tu; tu=tv; tv=t0; }' : ''}
        vec4 sk=texture(tSkin,vec3(su*${(1 / (grain || K[1])).toFixed(4)},skL)); vec2 nb=(sk.xy*2.-1.)*${bump.toFixed(2)}*(1.-.5*uWet*max(gn.y,0.)); wn=normalize(wn+tu*nb.x+tv*nb.y); float fs=1.-.85*smoothstep(${((grain || K[1]) * 7).toFixed(1)},${((grain || K[1]) * 30).toFixed(1)},dist0); /* from afar the pattern would be seen to repeat */ diffuseColor.rgb*=1.+(sk.z*2.-1.)*${stain.toFixed(2)}*fs; roughnessFactor=clamp(roughnessFactor+(sk.w-.5)*${(.5 * gloss).toFixed(2)},.04,1.); dip=(.5-sk.z)*.35; }` : ''}
      ${pieces ? 'wn=qr(vQ,wn); gn=qr(vQ,gn);' : ''}
      float open=1.;
      ${ao ? `if(uAO>0.){ vec2 off=AT.xz+gn.xz*.12; float R=uTopH.x*.05+.3,ay=AT.y+.04,aq=R*1.3; vec2 o=off+gn.xz*R*.95; vec3 aa=vec3(R*.62,-R*.62,0.);
        occ*=1.-.17*(topL(o+aa.xx,ay,aq)+topL(o+aa.xy,ay,aq)+topL(o+aa.yx,ay,aq)+topL(o+aa.yy,ay,aq)); open=1.-smoothstep(.05,.35,topH(off)-AT.y); }` : ''}
      { float up=clamp(gn.y,0.,1.); float w=uWet*mix(.35+.65*up,1.,.0)*(.25+.75*open)*${wet.toFixed(2)}; float pud=smoothstep(.52,.70,tex(vRp.xz*.05)+tex(vRp.xz*.31)*.25-.1+dip)*smoothstep(.985,.999,gn.y)*w*(1.-smoothstep(40.,140.,dist0));
        diffuseColor.rgb*=mix(1.,1.-.45*porous,w); roughnessFactor=mix(roughnessFactor,max(.16,roughnessFactor*.42),w*.85); roughnessFactor=mix(roughnessFactor,.05,pud); wn=normalize(mix(wn,vec3(0.,1.,0.),pud)); mirK=uMirY.y*smoothstep(.95,.999,gn.y)*step(abs(AT.y-uMirY.x),uMirY.z)*clamp(pud+w*.42*(1.-.6*porous),0.,1.)*(1.-uMirPass);
        float sn=uSnow*holds*open; if(sn>0.){ float n=tex(vRp.xz*.09)*.6+tex(vRp.xz*.7+vRp.y*.3)*.4; float k=smoothstep(1.02-sn*1.05,1.12-sn*.75,up*(.72+.5*n)); vec3 sc=vec3(.86,.90,.95)*(.93+.1*n);
          diffuseColor.rgb=mix(diffuseColor.rgb,sc,k); roughnessFactor=mix(roughnessFactor,.72,k); metalnessFactor*=1.-k; wn=normalize(mix(wn,normalize(gn+vec3(0.,.5,0.)),k*.8)); } }
      normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=mix(1.,occ,.8); reflectedLight.directDiffuse*=mix(1.,occ,.25);')
      .replace('#include <opaque_fragment>', `outgoingLight+=glow; if(mirK>.01){ vec3 vd=normalize(AT-cameraPosition); float fr=.05+.95*pow(1.-clamp(dot(-vd,wn),0.,1.),3.6); vec4 m=mirrored(AT,wn.xz*.5,mix(3.2,.4,clamp(mirK*1.4-.4,0.,1.))); float k=clamp(mirK*1.25,0.,1.); outgoingLight+=m.rgb*fr*k-reflectedLight.indirectSpecular*m.a*k; }
      ${glowPart ? `outgoingLight=mix(outgoingLight,${glowPart},uGlowPart*.75);` : ''}
#include <opaque_fragment>
      gl_FragColor.rgb=murk(gl_FragColor.rgb,cameraPosition,AT); ${std.alphaToCoverage ? 'if(uMirPass>.5) gl_FragColor.a=1.;' : ''} ${lit ? `{ float e=clamp(dot(glow,vec3(.6)),0.,1.); e=e<.04?0.:.32+.68*e; ${lit === 'only' ? 'gl_FragColor=vec4(glow,e);' : 'gl_FragColor.a=uMirPass>.5?1.:1.-e;'} }` : ''}`);
  };
  m.customProgramCacheKey = () => surf + move + cut + snow + porous + tint + head + ao + wet + vhead + glowPart + pieces + [skin, grain, bump, stain, gloss, along, turn, lit];
  return m;
}

/** Collects boxes, walls, prisms and tubes into one mesh. UVs are in metres. */
export class Geo {
  constructor(tint = false) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.k = 0; this.t = tint; this.tint = [1, 1, 1, 0]; this.m = null; this.parts = []; this.inPart = false; }
  /** Remember where a separate thing (a board, a post) starts, so that it can come loose in one piece. */
  part(f) { if (this.inPart) return f(); this.parts.push(this.k); this.inPart = true; f(); this.inPart = false; return this; }
  /** Everything added from now on is moved by this Matrix4 (or by nothing). */
  at(m) { this.m = m; this.nm = m && new THREE.Matrix3().getNormalMatrix(m); return this; }
  color(hex, extra = 0) { const c = new THREE.Color(hex); this.tint = [c.r, c.g, c.b, extra]; return this; }
  vert(x, y, z, a, b, c, u, v) { if (this.m) { const q = V3(x, y, z).applyMatrix4(this.m), n = V3(a, b, c).applyMatrix3(this.nm).normalize(); [x, y, z, a, b, c] = [q.x, q.y, q.z, n.x, n.y, n.z]; } this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(u, v); if (this.t) this.c.push(...this.tint); return this.k++; }
  /** A flat face through 3 or 4 points, anticlockwise from outside. `uv` may give the start of the texture. */
  quad(a, b, c, d, uv) { return this.part(() => this.face(a, b, c, d, uv)); }
  face(a, b, c, d, uv) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = d || c, f = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    const le = Math.hypot(...e) || 1, t = e.map(x => x / le), s = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], o = uv || [0, 0], k = this.k;
    for (const g of d ? [a, b, c, d] : [a, b, c]) { const r = [g[0] - a[0], g[1] - a[1], g[2] - a[2]]; this.vert(...g, ...n, o[0] + r[0] * t[0] + r[1] * t[1] + r[2] * t[2], o[1] + r[0] * s[0] + r[1] * s[1] + r[2] * s[2]); }
    this.i.push(k, k + 1, k + 2); if (d) this.i.push(k, k + 2, k + 3); return this;
  }
  /** A box by its centre and size, optionally turned by a Matrix4 `m` (applied after). */
  box(x, y, z, w, h, d, m) { return this.part(() => this.six(x, y, z, w, h, d, m)); }
  six(x, y, z, w, h, d, m) {
    const X = w / 2, Y = h / 2, Z = d / 2, P = (a, b, c) => { if (!m) return [x + a * X, y + b * Y, z + c * Z]; const v = V3(x + a * X, y + b * Y, z + c * Z).applyMatrix4(m); return [v.x, v.y, v.z]; };
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)); this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1));
    this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)); this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)); return this;
  }
  /** A bar between two points with a rectangular section; `up` steers its depth. */
  bar(a, b, w, h, up = [0, 1, 0]) {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), l = d.length(); d.normalize(); let s = V3(...up).cross(d); if (s.lengthSq() < 1e-6) s = V3(1, 0, 0).cross(d); s.normalize(); const t = d.clone().cross(s), m = new THREE.Matrix4().makeBasis(s, t, d).setPosition(A.add(B).multiplyScalar(.5)); return this.box(0, 0, 0, w, h, l, m);
  }
  /** Walls of a prism: `ring` is a list of [x, z] in either direction, `round` smooths its corners. */
  prism(ring, y0, y1, { cap = true, round = false, floor = false } = {}) {
    const n = ring.length; let s = 0, area = 0; ring.forEach((q, i) => { const b = ring[(i + 1) % n]; area += q[0] * b[1] - b[0] * q[1]; }); if (area < 0) ring = [...ring].reverse(); // so that every wall faces outwards
    if (round) { const nr = ring.map((q, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }), k = this.k;
      for (let i = 0; i <= n; i++) { const q = ring[i % n], r = nr[i % n]; if (i) s += Math.hypot(q[0] - ring[i - 1][0], q[1] - ring[i - 1][1]); this.vert(q[0], y0, q[1], -r[0], 0, -r[1], s, y0); this.vert(q[0], y1, q[1], -r[0], 0, -r[1], s, y1); if (i) this.i.push(k + i * 2 - 2, k + i * 2 - 1, k + i * 2 + 1, k + i * 2 - 2, k + i * 2 + 1, k + i * 2); }
    } else for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [s, y0]); s += Math.hypot(a[0] - b[0], a[1] - b[1]); }
    for (const [on, y, up] of [[cap, y1, 1], [floor, y0, -1]]) if (on) { const tri = THREE.ShapeUtils.triangulateShape(ring.map(q => new THREE.Vector2(...q)), []), k = this.k; for (const q of ring) this.vert(q[0], y, q[1], 0, up, 0, q[0], q[1]); for (const t of tri) { const [a, b, c] = t, A = ring[a], B = ring[b], C = ring[c], cw = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0; if (cw === (up > 0)) this.i.push(k + a, k + c, k + b); else this.i.push(k + a, k + b, k + c); } }
    return this;
  }
  /** A round tube along points. */
  tube(pts, r, sides = 8, cap = false) {
    this.parts.push(this.k); const k = this.k, P = pts.map(p => V3(...p)); let up = V3(0, 1, 0), len = 0;
    P.forEach((p, i) => { const d = (P[i + 1] || p).clone().sub(P[i - 1] || p).normalize(); let s = up.clone().cross(d); if (s.lengthSq() < 1e-4) s = V3(1, 0, 0).cross(d); s.normalize(); const t = d.clone().cross(s), R = typeof r === 'function' ? r(i / (P.length - 1)) : r; if (i) len += p.distanceTo(P[i - 1]);
      for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), n = s.clone().multiplyScalar(c).addScaledVector(t, q); this.vert(p.x + n.x * R, p.y + n.y * R, p.z + n.z * R, n.x, n.y, n.z, j / sides * R * 6.283, len); if (i && j) { const a1 = k + i * (sides + 1) + j, b1 = a1 - 1, c1 = a1 - sides - 1, d1 = c1 - 1; this.i.push(d1, c1, a1, d1, a1, b1); } } });
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.t) g.setAttribute('tint', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.k > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.userData.parts = this.parts; this.p = this.n = this.u = this.c = this.i = this.parts = null; return g;
  }
  mesh(mat, { shadow = true, receive = true } = {}) { const m = new THREE.Mesh(this.build(), mat); m.castShadow = shadow; m.receiveShadow = receive; m.matrixAutoUpdate = true; return m; }
}
