"""python dev/pictures.py : takes the README and link-preview pictures again, at the best quality."""
from edge import Page, ROOT
D = ROOT / "docs"; h = "holdfast."
def go(kind, k, f=None, off=False, sec=9): return f"{h}setKind('{kind}',{k});{h}pick({repr(f) if f else 'null'});" + (f"{h}toggle();" if off else "") + f"{h}hold({sec})"
with Page("index.html", size=(1200, 630), limit=95) as p:
    p.wait("document.body.dataset.ready", 45); p.js("holdfast.hold(.1);holdfast.world.setLevel(0)")
    p.js(go("fog", .55, sec=12)); p.shot(D / "share.jpg")
    p.size(1440, 860); p.js(go("fog", .6)); p.shot(D / "bridge-fog.jpg"); p.js(go("wind", .9, "bracing")); p.shot(D / "bridge-bracing.jpg")
    p.js("holdfast.open('burj')"); p.js(go("wind", .55, "shape", True, 14)); p.shot(D / "burj-plain.jpg"); p.js(go("fog", .6)); p.shot(D / "burj-fog.jpg")
    p.js("holdfast.open('house')"); p.js(go("hurricane", .8, "straps", True, 12)); p.shot(D / "house-roof.jpg"); p.js(go("snow", .7, "attic", True, 10)); p.shot(D / "house-snow.jpg")
