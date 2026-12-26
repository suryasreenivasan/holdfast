"""python dev/test_effects.py [parts] : checks that every drawing effect is really on, changes the picture where it should and nowhere else, and that every shader compiles.
Each part takes under a minute; name one or more, or none for all. Parts: a place (house, bridge, burj, eiffel, pisa, pyramid), pace, calm, seeds."""
import pathlib, re, sys
from edge import Page
bad = 0
PLACES = ("house", "bridge", "burj", "eiffel", "pisa", "pyramid")
def ok(name, good, what=""):
    global bad; bad += not good; print(("ok    " if good else "FAIL  ") + name + (f"  ({what})" if what != "" and not good else ""), flush=True)
def quiet(p, where):
    e = [l for l in p.logs if l.startswith("error") or "THREE" in l or "hader" in l]; ok(f"{where}: no errors in the console", not e, e[:3])
    r = p.js("(()=>{const r=holdfast.world.r,g=r.getContext(),l=r.info.programs;return [l.length,l.filter(p=>p.diagnostics||!g.getProgramParameter(p.program,g.LINK_STATUS)).map(p=>p.name+JSON.stringify(p.diagnostics||'').slice(0,300)),g.getError()]})()")
    ok(f"{where}: all {r[0]} shader programs compiled and linked", r[0] > 8 and not r[1] and r[2] == 0, r[1:])
# the tools the checks share: pic() the canvas now, raw() the picture before the last step (its fourth number says what gives off light), far(a, b) how different two are
TOOLS = """window.T=(()=>{const h=holdfast,w=h.world,g=w.r.getContext(),out={w,h};
  out.pic=()=>{w.render();const W=g.drawingBufferWidth,H=g.drawingBufferHeight,a=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);return a};
  out.raw=()=>{w.render();const m=w.lens.main,a=new Uint8Array(m.width*m.height*4);w.r.readRenderTargetPixels(m,0,0,m.width,m.height,a);return a};
  out.far=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);s+=d;n+=d>12}return [+(s/a.length*4/3).toFixed(2),+(n/a.length*400).toFixed(1)]};
  out.without=n=>{const a=out.pic();w.off.add(n);const b=out.pic();w.off.delete(n);return out.far(a,b)};
  out.go=(kind,k=.7,sec=6)=>{h.S.restore(true);h.setKind(kind,k);h.hold(sec,.2)};
  out.shine=()=>{const a=out.raw();let n=0,d=0;for(let i=0;i<a.length;i+=4){if(a[i+3]<174){n++;if(a[i]+a[i+1]+a[i+2]<150)d++}}return [n/(a.length/4)*100,d/(n||1)*100]};return out})();0"""

def place(name):
    with Page(f"index.html#{name}", size=(960, 600), limit=75) as p:
        p.wait("document.body.dataset.ready==='1'", 50); p.js("holdfast.hold(.2);holdfast.world.setLevel(2)"); p.js(TOOLS)
        # colour grade: on, different for each weather, and it glides from one to the next
        p.js("T.go('clear')"); r = p.js("T.without('grade')"); ok("the colour grade changes the picture", r[0] > 1, r)
        g = p.js("(()=>{const o=[];for(const k of ['clear','storm','hurricane','fog','snow','quake']){holdfast.setKind(k,.5);for(let i=0;i<70;i++)T.w.update(.1);const n=T.w.lens.now;o.push([n.con,n.sat,n.vig,...n.lo.toArray(),...n.hi.toArray()].map(v=>v.toFixed(3)).join())}return o})()"); ok("clear, storm, hurricane, fog, snow and earthquake each have their own", len(set(g)) == 6, g)
        s = p.js("(()=>{const n=T.w.lens.now,o=[];holdfast.setKind('clear',.5);for(let i=0;i<70;i++)T.w.update(.1);holdfast.setKind('storm',.5);const a=n.sat;for(let i=0;i<50;i++){T.w.update(.1);o.push(n.sat)}return [a,o]})()"); a, o = s; steps = [abs(y - x) for x, y in zip([a] + o, o)]; ok("it glides from clear to storm without a jump", max(steps) < abs(o[-1] - a) * .2 and abs(o[-1] - a) > .1, (a, o[:4], o[-1]))
        # surfaces made in code: all twelve hold a pattern, and they show
        k = p.js("(async()=>{const {skinStats}=await import('/js/skins.js'),{U}=await import('/js/kit.js');return [...Array(12).keys()].map(i=>skinStats(T.w.r,U.tSkin.value,i))})()"); ok("all 12 surface textures vary in roughness and colour, and all but glass have bumps", all(l[2][1] > 2 and l[3][1] > 2 and (i == 9 or max(l[0][1], l[1][1]) > 2) for i, l in enumerate(k)), k)
        p.js("T.go('clear')"); r = p.js("T.without('skin')"); ok("the surface textures change the picture", r[0] > .15, r)
        # surroundings: many, thinned out by distance and by what the computer can afford, none behind the camera
        r = p.js("""(()=>{const s=T.w.place.scatter,n=()=>{s.keep=-9;s.update(T.w.cam,1,1,true);return s.drawn},c=T.w.cam,all=n();s.keep=-9;s.update(c,1,.25,true);const few=s.drawn,y=c.position.y;c.position.y+=40000;c.updateMatrixWorld();const high=n();c.position.y=y;c.updateMatrixWorld();return [s.total,all,few,high,s.sets.filter(q=>q.m2).length,n()]})()""")
        ok(f"plants, stones and other things stand around it ({r[0]}, {r[1]} in view)", r[0] > 1500 and 200 < r[1] < r[0], r); ok("fewer are drawn on a slow computer, none from far away", r[2] < r[1] * .8 and r[3] == 0 and r[5] == r[1], r)
        r = p.js("T.without('plants')"); ok("they show in the picture", r[1] > .02, r)
        # mirror: a real second picture, only where there is water
        p.js("T.go('flood',.8)"); r = p.js("""(()=>{const w=T.w,a=w.mirror.count;const d=T.without('mirror');w.render();const m=w.mirror.rt,px=new Uint8Array(m.width*m.height*4);w.r.readRenderTargetPixels(m,0,0,m.width,m.height,px);let n=0,thin=0;for(let i=3;i<px.length;i+=4){n+=px[i]>40;thin+=px[i]>8&&Math.max(px[i-1],px[i-2],px[i-3])>px[i]+12}return [w.mirror.count-a,n/(px.length/4)*100,d,thin/Math.max(n,1)*100]})()""")
        ok("a flood reflects what stands in it: a second picture is drawn", r[0] > 0 and r[1] > 1, r); ok("and shows on the water", r[2][0] > .05, r)
        ok("the mirror stores solid things as solid, so none of them glares in the water", r[3] < 1, r[3])
        p.js("T.go('clear')"); r = p.js("(()=>{const w=T.w,a=w.mirror.count;w.render();w.render();return [w.mirror.count-a,w.place.sea!==undefined]})()"); ok("no mirror is drawn where there is no water or wet ground", (r[0] > 0) == r[1], r)
        # glow: only from things that give off light
        r = p.js("(()=>{const s=T.shine();return [T.w.lens.drew.bloom,s]})()"); ok("in clear weather nothing glows: not the sky, not white walls", r[0] == 0 and r[1][0] < .02, r)
        p.js("T.go('storm',.8)"); r = p.js("(()=>{const s=T.shine(),e=T.w.lens.drew,d=T.without('bloom');return [e,s,d]})()"); ok("in a storm lamps and windows glow", r[0]["bloom"] > 0 and .003 < r[1][0] < 25 and r[2][0] > .02, r); ok("what glows is bright itself", r[1][1] < 35, r)
        # light in the air: lamps in the rain, sun between the clouds and in fog, nothing in clear air
        ok("lamps light the rain around them", r[0]["lamps"] and p.js("T.without('beams')")[0] > .05, p.js("T.without('beams')"))
        for kind in ("wind", "fog"):
            p.js(f"T.go('{kind}',.7)"); r = p.js("(()=>{const d=T.without('beams');T.w.render();return [T.w.lens.drew.beams,d]})()"); ok(f"sunbeams stand in the air ({kind})", r[0] and r[1][0] > .15, r)
        p.js("T.go('clear')"); ok("and none in clear air", p.js("(T.w.render(),T.w.lens.drew.beams)") is False)
        # labels keep their colour: what is drawn as an explanation is the same with and without the grade
        r = p.js("""(async()=>{const {PLACES}=await import('/js/features.js'),F=PLACES[holdfast.state().id].features,w=T.w;let n=0,worst=0;for(const f in F){T.h.S.restore(true);holdfast.setKind('clear');holdfast.pick(f);holdfast.hold(2,.2);const m=T.raw(),a=T.pic();w.off.add('grade');const b=T.pic();w.off.delete('grade');if(a.length!==m.length)return 'sizes differ';for(let i=0;i<m.length;i+=4)if(Math.abs(m[i+3]-217)<2){n++;for(let c=0;c<3;c++)worst=Math.max(worst,Math.abs(a[i+c]-b[i+c]))}}holdfast.pick(null);return [n,worst]})()"""); ok("arrows and lines keep their exact colour", r[0] > 50 and r[1] <= 3, r)
        # every step of quality draws without a complaint
        p.js("T.go('storm',.9)"); r = p.js("(()=>{const o=[];for(let l=0;l<=holdfast.levels;l++){T.w.setLevel(l);T.w.render();const d=T.w.lens.drew;o.push([d.bloom,d.lamps,T.w.r.getContext().getError()])}return o})()"); ok("all quality levels draw, and the last one without extras", all(q[2] == 0 for q in r) and all(q[0] > 0 and q[1] for q in r[:-1]) and r[-1][0] == 0 and not r[-1][1], r)
        # lamps that stand on a building go out when it breaks, and come back with it
        p.js("T.w.setLevel(2);T.go('storm',.8)"); G = "(()=>{const o=[];T.w.scene.traverse(m=>{const u=m.material?.uniforms?.uGone;if(u&&[...m.geometry.attributes.lC.array].some((q,i)=>i%4===3&&q>1.5))o.push(u.value)});return o})()"; T0 = p.js("T.w.render()||" + G)
        if T0: p.js("holdfast.setKind('quake',1);holdfast.hold(6,.1)"); T1 = p.js("T.w.render()||" + G); p.js("holdfast.setKind('clear',0);holdfast.S.restore(true);holdfast.hold(.2,.1)"); T2 = p.js("T.w.render()||" + G); ok("lamps on the building go out when it breaks, and come back", not any(T0) and all(T1) and not any(T2), [T0, T1, T2])
        quiet(p, name)

def pace():
    """The rule that picks the quality, fed with made-up times instead of a real clock."""
    with Page("index.html#pyramid", size=(960, 600), limit=50) as p:
        p.wait("document.body.dataset.ready==='1'", 45); p.js("holdfast.hold(.2);window.sim=(from,cost,n)=>{const h=holdfast,P=h.pace,w=h.world,o=[];h.free();w.setLevel(from);Object.assign(P,{wait:0,best:0,goal:16.7,from:null,skip:false});P.list.length=0;for(let i=0;i<n*40;i++){h.adapt(cost(w.level,i));if(i%40===39)o.push(w.level)}const r=[...o];h.hold(.05,.05);return r};0")
        r = p.js("sim(2,l=>Math.max(16.7,[60,44,33,26,21,16,13,10][l]),40)"); ok("a computer that is too slow goes down to the first level that runs smoothly, and stays", r[-1] == 5 and r.count(5) > 30 and max(r) == 5, r)
        r = p.js("sim(2,()=>16.7,60)"); ok("a fast one goes up to the best", r[-1] == 1, r)
        r = p.js("sim(2,l=>Math.max(16.7,[60,44,33,26,21,16,13,10][l]*1.5),40)"); ok("a very slow one goes to the bottom", r[-1] == 7, r)
        r = p.js("sim(3,()=>33.3,40)"); ok("a screen that only shows 30 pictures a second does not lower the quality", r[-1] <= 3, r)
        r = p.js("sim(3,(l,i)=>i%40===7?390:16.7,20)"); ok("a single hitch does not lower the quality", max(r) <= 3, r)
        quiet(p, "pace")

def calm():
    """With animations switched off in the system, every effect is still there, but nothing flickers or sways."""
    with Page("index.html#bridge/storm", size=(960, 600), still=True, limit=60) as p:
        p.wait("document.body.dataset.ready==='1'", 45); p.js("holdfast.hold(.2);holdfast.world.setLevel(2)"); p.js(TOOLS); p.js("T.go('storm',.8)"); r = p.js("T.w.render(),T.w.lens.drew"); ok("reduced motion: glow, lamps and grade are on", r["bloom"] > 0 and r["lamps"] and r["grade"], r)
        r = p.js("(()=>{const a=T.pic();for(let i=0;i<9;i++)T.w.update(.1);return T.far(a,T.pic())})()"); ok("reduced motion: the picture stands still", r[0] < .6, r)
        p.js("T.go('fog',.7)"); r = p.js("T.without('beams')"); ok("reduced motion: sunbeams are on", r[0] > .15, r); p.js("T.go('flood',.7)"); r = p.js("T.without('mirror')"); ok("reduced motion: reflections are on", r[0] > .05, r); quiet(p, "calm")

def seeds():
    """The surroundings must look the same on every visit: no unseeded random numbers, and nothing fetched."""
    root = pathlib.Path(__file__).resolve().parent.parent / "js"; src = {n: (root / f"{n}.js").read_text(encoding="utf-8") for n in ("surround", "scatter", "skins", "lamps")}
    ok("no unseeded random numbers in the surroundings and textures", not [n for n, s in src.items() if "Math.random" in s]); ok("no picture files are loaded for the effects", not [n for n, s in src.items() if re.search(r"TextureLoader|fetch\(|\.(png|jpe?g|webp|ktx2?|hdr)\b", s)])

parts = {**{n: (lambda n=n: place(n)) for n in PLACES}, "pace": pace, "calm": calm, "seeds": seeds}
if __name__ == "__main__":
    for n in sys.argv[1:] or parts: print("--", n); parts[n]()
    sys.exit(bool(bad))
