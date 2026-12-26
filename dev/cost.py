"""python dev/cost.py [level] [place ...] : what one frame costs on this computer's graphics chip in milliseconds, at 1366 x 768 and one quality level (3, where the page starts, unless you name another), without waiting for the screen. Lower is better; under 16.7 fits 60 frames a second."""
import sys
from edge import Page
KINDS = {"bridge": "clear fog storm hurricane tsunami", "house": "clear rain hurricane flood", "burj": "clear storm flood", "eiffel": "clear storm flood", "pisa": "clear storm flood", "pyramid": "clear storm flood"}
args = sys.argv[1:]; level = args.pop(0) if args and args[0].isdigit() else 3
for name in args or KINDS:
    with Page(f"index.html#{name}", size=(1366, 768), limit=58) as p:
        p.wait("document.body.dataset.ready", 45); p.js(f"holdfast.hold(.1);holdfast.world.setLevel({level})"); row = []
        for kind in KINDS[name].split():
            p.js(f"holdfast.S.restore(true);holdfast.setKind('{kind}',.6);holdfast.hold(5,.1)")
            ms = p.js("""(async()=>{const h=holdfast,w=h.world;w.held=false;const g=w.r.getContext(),b=new Uint8Array(4),sync=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b),r=[];for(let j=0;j<4;j++){w.render();sync();const a=performance.now();for(let i=0;i<14;i++){w.update(.016);h.S.update(.016,w.t);w.render()}sync();r.push((performance.now()-a)/14);await new Promise(q=>setTimeout(q,60))}return r.sort((a,b)=>a-b)[1]})()""")
            row.append(f"{kind} {ms:.1f}")
        print(f"{name:8}", "  ".join(row), "|", p.js("(i=>i.render.calls+' draws, '+(i.render.triangles/1e3|0)+'k triangles, '+i.programs.length+' programs, '+i.memory.textures+' textures')(holdfast.world.r.info)"), p.logs[:2] or "", flush=True)
