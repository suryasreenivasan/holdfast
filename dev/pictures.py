"""python dev/pictures.py [share|bridge|burj|house|eiffel|pisa|pyramid ...] : takes the README and link-preview pictures again, at the best quality."""
import sys, time
from edge import Page, ROOT
from test_page import standing_out
D = ROOT / "docs"; h = "holdfast."; ALL = {
    "share": [("share.jpg", "fog", .55, None, False, 12)],
    "bridge": [("bridge-fog.jpg", "fog", .6, None, False, 9), ("bridge-bracing.jpg", "wind", .9, "bracing", False, 9), ("bridge-wave.jpg", "tsunami", 1, None, False, 7)],
    "eiffel": [("eiffel-tower.jpg", "clear", 0, None, False, 3), ("eiffel-feet.jpg", "flood", .15, "feet", False, 8)],
    "pisa": [("pisa-drains.jpg", "rain", .5, "drains", False, 9), ("pisa-quake.jpg", "quake", 1, None, False, 5.5)],
    "pyramid": [("pyramid-rooms.jpg", "quake", .3, "rooms", False, 7), ("pyramid-white.jpg", "quake", .2, "casing", True, 9)],
    "burj": [("burj-plain.jpg", "wind", .55, "shape", True, 14), ("burj-fog.jpg", "fog", .6, None, False, 9), ("burj-quake.jpg", "quake", 1, None, False, 6)],
    "house": [("house-roof.jpg", "hurricane", .35, "straps", True, 12), ("house-snow.jpg", "snow", .7, "attic", True, 10), ("house-broken.jpg", "hurricane", 1, None, False, 5), ("house-quake.jpg", "quake", 1, None, False, 9)]}
for part in sys.argv[1:] or ALL:
    with Page("index.html#" + ("bridge" if part == "share" else part), size=(1200, 630) if part == "share" else (1440, 860), limit=100) as p:
        p.wait("document.body.dataset.ready", 45); p.js("holdfast.hold(.1);holdfast.world.setLevel(0)")
        for name, kind, k, f, off, sec in ALL[part]:
            p.js(f"{h}S.restore(true);{h}setKind('{kind}',{k});{h}pick({repr(f) if f else 'null'});" + (f"{h}toggle();" if off else "") + f"{h}hold({sec},.05)")
            n = standing_out(p); print(f"{name}: the structure covers {n} pixels", flush=True)
            if n < 8000: raise SystemExit(f"{name} came out without its structure; not saved")
            p.shot(D / name)
