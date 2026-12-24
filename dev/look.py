"""python dev/look.py '{"scene":"house","shots":[{"name":"a","js":"...","wait":0}]}' : pictures of one scene, saved in dev/out. With "page":1 it opens the real page instead."""
import json, sys, time
T0 = time.time()
from edge import Page
o = json.loads(sys.argv[1] if sys.argv[1].startswith("{") else open(sys.argv[1], encoding="utf8").read())
url = "index.html" + o.get("hash", "") if o.get("page") else f"dev/stage.html?scene={o.get('scene', 'house')}&level={o.get('level', 2)}"
with Page(url, size=o.get("size", [1280, 720]), mobile=o.get("mobile", False), still=o.get("reduce", False), limit=o.get("limit", 75)) as p:
    try:
        p.wait("document.body&&document.body.dataset.ready", 60)
        if not o.get("page"): print("built in", p.js("JSON.stringify(T)"), "ms", p.js("world.r.info.programs.length"), "programs", p.js("JSON.stringify([world.r.info.render.calls,world.r.info.render.triangles,world.r.info.memory])"))
        for s in o["shots"]:
            a = time.time(); r = p.js("(async()=>{" + s["js"] + "})()") if s.get("js") else None; b = time.time()
            if not o.get("page"): p.js("draw()")
            time.sleep(s.get("wait", 0)); c = time.time(); p.shot(f"dev/out/{s['name']}.jpg", s.get("quality", 85)); print(f"{a-T0:.1f}s {s['name']}: js {b-a:.1f} draw {c-b:.1f} shot {time.time()-c:.1f}", r if r is not None else "", flush=True)
    except Exception as e: print(str(e)[:3000])
    print("\n".join(l[:900] for l in p.logs[:6]))
