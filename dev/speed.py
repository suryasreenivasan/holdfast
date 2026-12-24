"""python dev/speed.py [house|bridge|burj] [level] : milliseconds per frame in the heaviest weather, on this computer's graphics chip, at 1366 x 768."""
import sys
from edge import Page
name = sys.argv[1] if len(sys.argv) > 1 else "bridge"; level = sys.argv[2] if len(sys.argv) > 2 else "2"
RUN = """(async()=>{const h=holdfast,w=h.world,gl=w.r.getContext(),px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);h.hold(6);
const out=[];for(let i=0;i<3;i++){sync();const a=performance.now();for(let n=0;n<16;n++){w.update(.016);h.S.update(.016,w.t);w.render();}sync();out.push((performance.now()-a)/16);}return +out.sort((a,b)=>a-b)[1].toFixed(1)})()"""
with Page(f"index.html#{name}", size=(1366, 768), limit=80) as p:
    p.wait("document.body.dataset.ready", 60); print(name, "level", level, p.js("(()=>{const g=holdfast.world.r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()"))
    p.js(f"holdfast.hold(.1);holdfast.world.setLevel({level})")
    for kind in ("clear", "hurricane", "snow", "fog"):
        p.js(f"holdfast.setKind('{kind}',1)"); print(f"  {kind:10} {p.js(RUN)} ms a frame", flush=True)
    print(p.js("JSON.stringify(holdfast.world.r.info.render)"))
