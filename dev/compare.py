"""python dev/compare.py <folder> [place ...] : the same views in the same weather, without panels, for comparing two versions of the page side by side."""
import base64, json, pathlib, sys, time
from edge import Page
VIEWS = {
    "bridge": [("clear", .5), ("fog", .6), ("storm", .7), ("wind", .7), ("quake", .3)], "house": [("clear", .5), ("rain", .6), ("storm", .7), ("snow", .6), ("flood", .4), ("wind", .7)],
    "burj": [("clear", .5), ("storm", .7), ("fog", .6), ("flood", .4), ("wind", .7)], "eiffel": [("clear", .5), ("rain", .6), ("storm", .7), ("flood", .4), ("wind", .7)],
    "pisa": [("clear", .5), ("rain", .6), ("storm", .7), ("flood", .4), ("wind", .7)], "pyramid": [("clear", .5), ("heat", .7), ("storm", .7), ("flood", .4), ("wind", .7)]}
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
for name in sys.argv[2:] or VIEWS:
    with Page(f"index.html#{name}", size=(1366, 768), limit=58) as p:
        p.wait("document.body.dataset.ready", 45); p.js("holdfast.hide(true);holdfast.hold(.1);holdfast.world.setLevel(1)"); t = time.time()
        for kind, k in VIEWS[name]:
            p.js(f"holdfast.S.restore(true);holdfast.setKind('{kind}',{k});holdfast.hold(9,.1)"); p.shot(str(out / f"{name}-{kind}.jpg"), 90)
        print(name, len(VIEWS[name]), "pictures", round(time.time() - t, 1), "s", p.logs[:3] or "", flush=True)
