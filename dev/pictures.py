"""python dev/pictures.py : takes the README and link-preview pictures again, at the best quality."""
import time
from edge import Page, ROOT
from test_page import standing_out
D = ROOT / "docs"; h = "holdfast."
def go(kind, k, f=None, off=False, sec=9): return f"{h}setKind('{kind}',{k});{h}pick({repr(f) if f else 'null'});" + (f"{h}toggle();" if off else "") + f"{h}hold({sec})"
def keep(p, name):
    """Save a picture, but only if the structure can be seen in it."""
    n = standing_out(p); print(f"{name}: the structure covers {n} pixels")
    if n < 8000: raise SystemExit(f"{name} came out without its structure; not saved")
    p.shot(D / name)
with Page("index.html", size=(1200, 630), limit=95) as p:
    p.wait("document.body.dataset.ready", 45); p.js("holdfast.hold(.1);holdfast.world.setLevel(0)")
    p.js(go("fog", .55, sec=12)); keep(p, "share.jpg")
    p.size(1440, 860); time.sleep(.6); p.js(go("fog", .6)); keep(p, "bridge-fog.jpg"); p.js(go("wind", .9, "bracing")); keep(p, "bridge-bracing.jpg")
    p.js("holdfast.open('burj')"); p.js(go("wind", .55, "shape", True, 14)); keep(p, "burj-plain.jpg"); p.js(go("fog", .6)); keep(p, "burj-fog.jpg")
    p.js("holdfast.open('house')"); p.js(go("hurricane", .8, "straps", True, 12)); keep(p, "house-roof.jpg"); p.js(go("snow", .7, "attic", True, 10)); keep(p, "house-snow.jpg")
