// Open water: small waves as moving normals, a reflection of the sky, sun glitter, whitecaps and foam that grow with the wind.
import { THREE, U, NOISE, AIR, airUniforms } from './kit.js';
/** opts: { size, y, deep, shallow, foam: [[x, z, radius], ...], chop (wave size, 1 = open strait), shape (a geometry instead of a square) } */
export function water({ size = 40000, y = 0, deep = [.012, .055, .062], shallow = [.045, .14, .13], foam = [], chop = 1, shape } = {}) {
  const f = Array.from({ length: 4 }, (_, i) => new THREE.Vector3(...(foam[i] || [1e6, 1e6, 1])));
  const m = new THREE.ShaderMaterial({ uniforms: { ...airUniforms(), uDeep: { value: new THREE.Vector3(...deep) }, uShal: { value: new THREE.Vector3(...shallow) }, uFoam: { value: f }, uChop: { value: chop }, uFrost: U.uFrost },
    vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `${NOISE}${AIR} uniform vec3 uDeep,uShal,uWind,uFoam[4]; uniform float uChop,uPx,uCover; varying vec3 vP;
    vec2 wave(vec2 p,float k,vec2 v,float d){ p=p*k+v*uTime; float e=1./256.; float a=texture2D(tNoise,p).r; return vec2(texture2D(tNoise,p+vec2(e,0.)).r-a,texture2D(tNoise,p+vec2(0.,e)).r-a)*d; }
    void main(){
      vec3 e=vP-cameraPosition; float dist=length(e); vec3 d=e/dist; float s=length(uWind),calm=clamp(s/30.,0.,1.); vec2 w=s>.1?uWind.xz/s:vec2(1.,0.),q=vP.xz/uChop; vec2 qa=vec2(dot(q,w),dot(q,vec2(-w.y,w.x))*.55);
      float fine=1.-smoothstep(150.,1400.,dist/uChop),far=smoothstep(900.,9000.,dist/uChop);
      vec2 g=wave(qa,.0021,vec2(-.006,.001),3.2)+wave(qa,.0092,vec2(-.016,.004),2.6)+wave(q,.043,vec2(.021,-.026),1.7)*fine+wave(q+7.,.17,vec2(-.05,.03),.9)*fine*(1.-smoothstep(40.,260.,dist/uChop)); g*=(.55+1.9*calm);
      vec3 n=normalize(vec3(-(g.x*w.x-g.y*w.y),1.,-(g.x*w.y+g.y*w.x))); float up=max(dot(-d,n),.0); float fr=.02+.98*pow(1.-max(up,.035+.09*calm+.05*far),5.); fr=min(fr,.78);
      vec3 r=reflect(d,n); r.y=abs(r.y)+.03; r=normalize(r); vec3 sky=air(r); sky=mix(sky,(uHor*.72+uZen*.28),uCover*.55);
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
  const o = new THREE.Mesh(shape || new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), m); o.position.y = y; return o;
}
