"""python dev/speed.py [house|bridge|burj] [weather]: the frame rate a visitor gets, after the page has settled on a quality level, at 1366 x 768 on this computer's graphics chip."""
import sys
from edge import Page
name = sys.argv[1] if len(sys.argv) > 1 else "bridge"; kinds = sys.argv[2:] or ["clear", "hurricane"]
with Page(f"index.html#{name}", size=(1366, 768), limit=58) as p:
    p.wait("document.body.dataset.ready", 40)
    p.js("window.T=[];(function f(n){requestAnimationFrame(f);T.push(n)})(performance.now());0")
    for kind in kinds:
        p.js(f"holdfast.setKind('{kind}',1)"); p.js("new Promise(r=>setTimeout(r,7000))"); p.js("T.length=0"); p.js("new Promise(r=>setTimeout(r,3500))")
        d = sorted(p.js("T.slice(1).map((t,i)=>t-T[i])")); st = p.js("holdfast.state()")
        print(f"{name:7}{kind:10} {1000 / (sum(d) / len(d)):5.0f} frames a second, slowest 1 in 20: {d[int(len(d) * .95)]:.0f} ms, quality level {st['level']} of {p.js('holdfast.levels || 6')}", flush=True)
