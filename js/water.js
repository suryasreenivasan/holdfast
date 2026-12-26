// Open water: small waves as moving normals, a reflection of the sky, sun glitter, whitecaps and foam that grow with the wind.
import { THREE, U, NOISE, AIR, MIRROR, airUniforms, mirrorUniforms } from './kit.js';
import { unmirror } from './mirror.js';
/** opts: { size, y, deep, shallow, foam: [[x, z, radius], ...], chop (wave size, 1 = open strait), shape (a geometry instead of a square) } */
export function water({ size = 40000, y = 0, deep = [.012, .055, .062], shallow = [.045, .14, .13], foam = [], chop = 1, shape } = {}) {
  const f = Array.from({ length: 4 }, (_, i) => new THREE.Vector3(...(foam[i] || [1e6, 1e6, 1])));
  const m = new THREE.ShaderMaterial({ uniforms: { ...airUniforms(), ...mirrorUniforms(), uDeep: { value: new THREE.Vector3(...deep) }, uShal: { value: new THREE.Vector3(...shallow) }, uFoam: { value: f }, uChop: { value: chop }, uFrost: U.uFrost },
    vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `${NOISE}${AIR}${MIRROR} uniform vec3 uDeep,uShal,uWind,uFoam[4]; uniform float uChop,uPx,uCover; varying vec3 vP;
    vec2 wave(vec2 p,float k,vec2 v,float d){ p=p*k+v*uTime; float e=1./256.; float a=texture2D(tNoise,p).r; return vec2(texture2D(tNoise,p+vec2(e,0.)).r-a,texture2D(tNoise,p+vec2(0.,e)).r-a)*d; }
    void main(){
      vec3 e=vP-cameraPosition; float dist=length(e); vec3 d=e/dist; float s=length(uWind),calm=clamp(s/30.,0.,1.); vec2 w=s>.1?uWind.xz/s:vec2(1.,0.),q=vP.xz/uChop; vec2 qa=vec2(dot(q,w),dot(q,vec2(-w.y,w.x))*.55);
      float fine=1.-smoothstep(150.,1400.,dist/uChop),far=smoothstep(900.,9000.,dist/uChop);
      vec2 g=wave(qa,.0021,vec2(-.006,.001),3.2)+wave(qa,.0092,vec2(-.016,.004),2.6)+wave(q,.043,vec2(.021,-.026),1.7)*fine+wave(q+7.,.17,vec2(-.05,.03),.9)*fine*(1.-smoothstep(40.,260.,dist/uChop)); g*=(.55+1.9*calm);
      vec3 n=normalize(vec3(-(g.x*w.x-g.y*w.y),1.,-(g.x*w.y+g.y*w.x))); float up=max(dot(-d,n),.0); float fr=.02+.98*pow(1.-max(up,.035+.09*calm+.05*far),5.); fr=min(fr,.78);
      vec3 r=reflect(d,n); r.y=abs(r.y)+.03; r=normalize(r); vec3 sky=air(r); sky=mix(sky,(uHor*.72+uZen*.28),uCover*.55);
      if(uMirY.y>0.){ vec4 m=mirrored(vP,n.xz*(1.-.55*far),.4+1.6*calm+1.2*far); sky=sky*(1.-m.a)+m.rgb; fr=min(fr*(1.+1.3*m.a),.86); }
      float light=dot(uHor+uZen,vec3(.33)); float patch_=texture2D(tNoise,vP.xz*.00023).r; vec3 body=mix(uDeep,uShal,.22+.45*smoothstep(.35,.7,patch_)+.25*max(g.x*4.,0.))*(light*.85+dot(uSunCol,vec3(.33))*max(uSunDir.y,0.)*1.1);
      vec3 c=mix(body,sky,fr);
      vec3 h=normalize(uSunDir-d); float sp=pow(max(dot(normalize(vec3(n.x*1.6,n.y,n.z*1.6)),h),0.),mix(420.,70.,far)); c+=uSunCol*sp*mix(3.2,.5,far)*(1.-uCover*.6);
      float cap=smoothstep(9.,30.,s); vec2 qb=mat2(.83,.56,-.56,.83)*qa; float t1=texture2D(tNoise,vec2(qb.x*.0137-uTime*.015,qb.y*.0231)).r*.6+texture2D(tNoise,vec2(qa.x*.0059-uTime*.006,qa.y*.0083)).r*.4,t2=texture2D(tNoise,vec2(qa.x*.071-uTime*.04,qa.y*.19)).g*.6+texture2D(tNoise,vec2(qb.x*.043,qb.y*.097-uTime*.03)).g*.4; float wc=smoothstep(.70-.13*cap,.84-.08*cap,t1*.62+t2*.52)*cap*(.5+.5*t2); wc=mix(wc,.14*cap,smoothstep(1200.,5000.,dist/uChop)); float streak=smoothstep(.55,.8,texture2D(tNoise,vec2(qa.x*.004-uTime*.004,qa.y*.05)).r)*smoothstep(22.,50.,s)*.38;
      float fo=0.; for(int i=0;i<4;i++){ float k=distance(vP.xz,uFoam[i].xy)-uFoam[i].z; fo=max(fo,(1.-smoothstep(-2.,5.+calm*22.,k))*smoothstep(.42,.75,texture2D(tNoise,vP.xz*.045+vec2(uTime*.02,sin(uTime*.4+k*.1)*.05)).g+.12*calm)); }
      c=mix(c,(uHor*.55+uSunCol*uSunDir.y*.5+.02),clamp(max(wc,fo*.85)+streak,0.,.92));
      gl_FragColor=vec4(murk(c,cameraPosition,vP),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(shape || new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), m); o.position.y = y; return unmirror(o);
}

/** Muddy water running over land: a flood that rises, or a tsunami that arrives as a wall of broken water. It moves towards -z.
 *  u: uLev (depth behind the front), uFront (where the front is), uSteep (how long the front is), uFlow (metres a second) */
export function mud({ y = 0, near = 78, w = 260, z0 = 190, z1 = -230, nx = 90, nz = 170, chop = 1, bank = 1, colour = [.108, .090, .067] } = {}) {
  const u = { uLev: { value: 0 }, uFront: { value: 1e4 }, uSteep: { value: 9 }, uFlow: { value: 5 }, uRun: { value: 0 }, uDirt: { value: 1 } }, P = [], I = [], sq = (t, a) => Math.sign(t) * (a * Math.abs(t) + (1 - a) * t * t);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push(sq(i / nx * 2 - 1, .28) * w, 0, z0 + (z1 - z0) * j / nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...airUniforms(), ...mirrorUniforms(), ...u, tTop: U.tTop, uTop: U.uTop, uTopH: U.uTopH, uMud: { value: new THREE.Vector3(...colour) }, uCh: { value: chop }, uShore: { value: bank } },
    vertexShader: `${NOISE} uniform float uLev,uFront,uSteep,uRun,uCh; varying vec3 vP; varying float vF,vH;
    float high(vec2 p){ float edge=uFront+(texture2D(tNoise,vec2(p.x*.013/uCh,uTime*.012)).r-.5)*uSteep*1.7+(texture2D(tNoise,vec2(p.x*.07/uCh,uTime*.05)).g-.5)*uSteep*.5; float d=(p.y-edge)/uSteep; vF=d; float b=1.-pow(1.-clamp(d,0.,1.),3.5); float crest=exp(-pow((d-.8)*1.5,2.))*.2*step(0.,d); float n=texture2D(tNoise,vec2(p.x,p.y+uRun)*.011/uCh).r-.5,n2=texture2D(tNoise,vec2(p.x+3.,p.y+uRun*1.15)*.045/uCh).g-.5; float a=min(uLev,2.6*uCh)/uCh; return uLev*(b+crest)+b*uCh*(n*.9+n2*.34)*(.25+.5*a)*min(1.,a*2.); }
    void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; float h=high(p.xz); vH=h; p.y+=h>.012?h:-.5*uCh; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `${NOISE}${AIR}${MIRROR} uniform float uLev,uFlow,uRun,uCover,uCh,uDirt,uShore; uniform vec3 uMud,uWind; uniform sampler2D tTop; uniform vec4 uTop; uniform vec2 uTopH; varying vec3 vP; varying float vF,vH;
    float topH(vec2 xz){ vec2 q=(xz-uTop.xy)*uTop.zw+.5; if(any(greaterThan(abs(q-.5),vec2(.49)))) return -1e4; return uTopH.y+uTopH.x*(1.-textureLod(tTop,q,2.).r); }
    float hill(vec2 p){ return texture2D(tNoise,p*.031).r*1.3+texture2D(tNoise,p*.12+.3).g*.42+texture2D(tNoise,p*.43).r*.13; }
    void main(){ if(vH<.012) discard; vec3 e=vP-cameraPosition; float dist=length(e); vec3 d=e/dist; vec2 q=vec2(vP.x*1.25,(vP.z+uRun)*.62)/uCh; q+=(texture2D(tNoise,q*.02+uTime*.004).rg-.5)*3.2; float k=.11,h=hill(q),fine=1.-smoothstep(60.,420.,dist/uCh); vec2 gr=vec2(hill(q+vec2(k,0.))-h,hill(q+vec2(0.,k))-h)/k*(.10+.20*fine)*(.5+.08*uFlow); gr+=((texture2D(tNoise,q*.9).rg-.5)*.42+(texture2D(tNoise,q*2.3+.4).rg-.5)*.22)*fine;
      vec3 g0=normalize(cross(dFdx(vP),dFdy(vP))); g0*=sign(g0.y+1e-4); vec3 n=normalize(g0+vec3(-gr.x,0.,-gr.y)); float up=max(dot(-d,n),0.),us=max(dot(-d,normalize(n+vec3(0.,1.1,0.))),0.),fr=.03+.72*pow(1.-max(us,.05),3.2); vec3 r=reflect(d,normalize(n+vec3(0.,.8,0.))); r.y=abs(r.y)+.03; vec3 sky=mix(air(normalize(r)),uHor*.72+uZen*.28,uCover*.55); if(uMirY.y>0.){ vec4 m=mirrored(vP,n.xz*.55,1.4); m*=smoothstep(1.2,2.6,vF+step(vF,-50.)*9.); sky=sky*(1.-m.a)+m.rgb; }
      float light=dot(uHor+uZen,vec3(.33))*.62+dot(uSunCol,vec3(.33))*(.15+.85*max(dot(n,uSunDir),0.))*max(uSunDir.y,.1)*1.2; float tone=texture2D(tNoise,q*.017).r; vec3 body=uMud*mix(.84,1.14,tone)*light*(2.0+.7*smoothstep(.2,.95,up)+.55*clamp(-gr.y,-.5,.8)); vec3 c=mix(body,mix(sky,uHor*light*1.6,.25),fr*.62); vec3 hv=normalize(uSunDir-d); c+=uSunCol*pow(max(dot(n,hv),0.),90.)*.7*(1.-uCover*.7); c*=.92+.18*texture2D(tNoise,vec2(q.x*.021,q.y*.0043)).g;
      float fa=texture2D(tNoise,q*.083).g*.62+texture2D(tNoise,q*.29+.2).r*.38; float web=smoothstep(.05,.0,abs(fa-.5))*.35; float run=smoothstep(.56,.80,texture2D(tNoise,vec2(q.x*.055,q.y*.011)).r*.6+fa*.45)*clamp(uFlow/9.,0.,1.);
      float roll=texture2D(tNoise,vec2(vP.x*.05,(vP.y*2.+uTime*3.*uCh)*.05)/uCh).g*.5+texture2D(tNoise,vec2(vP.x*.21,(vP.y*2.+uTime*5.*uCh)*.13)/uCh).r*.5; float front=smoothstep(2.6,.5,vF)*smoothstep(.30,.60,mix(fa,roll,smoothstep(1.4,.8,vF))+mix(.30,.13,smoothstep(1.,4.,uCh))*smoothstep(1.5,.2,vF)); float a=max(front,max(run*.34*smoothstep(.42,.66,fa),web*run)); float shore=smoothstep(.55,.0,vH/uCh)*.25;
      float t=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*uCh; t=max(t,step(vP.y,topH(vP.xz+o*.9))*.8); t=max(t,step(vP.y,topH(vP.xz+o*2.1+vec2(0.,-1.6)*uCh))*.5); } a=max(a,uShore*t*smoothstep(.34,.66,fa+.14*sin(uTime*2.+vP.x)));
      vec3 white=(uHor*.55+uSunCol*max(uSunDir.y,0.)*.45+.02)*mix(vec3(1.),vec3(.86,.76,.62),uDirt*.8)*(.52+.62*mix(fa,roll,.5)+.22*clamp(-gr.y,-1.,1.)); float bits=step(.985,texture2D(tNoise,q*.37).a)*step(.5,fa)*uDirt*fine; c=mix(c,white,clamp(a+shore*fa,0.,.93)); c=mix(c,vec3(.03,.022,.014)*light*2.,bits*.8);
      gl_FragColor=vec4(murk(c,cameraPosition,vP),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.position.y = y; o.frustumCulled = false; o.visible = false; o.userData.u = u; unmirror(o);
  /** depth: how deep the water should get; fast: metres a second; bore: true for a tsunami */
  o.userData.lev = 0; o.run = (dt, depth, fast, bore) => { const d = o.userData; if (depth > 0 && !o.visible) { o.visible = true; d.lev = bore ? depth : .02; u.uFront.value = bore ? near : -1e4; } if (!o.visible) return 0; if (depth > 0) { d.lev += clamp1(depth - d.lev, dt * (bore ? 1.2 : .55) * chop); if (bore) u.uFront.value = Math.max(z1 * 2, u.uFront.value - dt * fast * 1.35); else u.uFront.value = z0 * 9 > u.uFront.value ? -1e4 : u.uFront.value; } else { d.lev -= dt * Math.max(.5 * chop, d.lev * .9); if (d.lev < .02) { d.lev = 0; o.visible = false; } }
    u.uSteep.value = bore ? 5 * chop + d.lev * 2.2 : 9 * chop; if (!bore) u.uFront.value = -1e4; u.uFlow.value = fast / chop; u.uRun.value = (u.uRun.value + dt * fast) % (1024 * chop); u.uLev.value = d.lev; return d.lev; };
  o.depth = z => { if (!o.visible) return 0; const t = Math.max(0, Math.min(1, (z - u.uFront.value) / u.uSteep.value)); return u.uLev.value * (1 - Math.pow(1 - t, 3.5)); }; return o;
}
const clamp1 = (x, m) => Math.max(-m, Math.min(m, x));
