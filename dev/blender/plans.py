"""When each piece lets go, how heavy it is, and what pushes it. These are choices, guided by the damage scales named on the page."""
import math, pathlib, re, sys
import numpy as np
KEEP = 12                                                                       # positions a second kept for the page
def recording():
    s = (pathlib.Path(__file__).resolve().parents[2] / "js/quake.js").read_text(encoding="utf8"); A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    return {k: np.cumsum([A.index(c) - 31 for c in "".join(re.findall(r"'([^']{40})'", re.search(k + r": \[(.*?)\]", s)[1]))]) / 1000 for k in ("NS", "EW", "UP")}
R = recording()
def push(t, size):
    """How hard the ground's recorded movement throws things about, seen from the ground (x, y, z in Blender's axes)."""
    x = np.arange(320) / 10; h = .1; at = lambda k, u: np.interp(u, x, R[k]); a = lambda k: (at(k, t + h) - 2 * at(k, t) + at(k, t - h)) / h / h * size
    e = min(1, t * 2.5); return -a("NS") * e, a("EW") * e, -a("UP") * e * .7

PER = 24.5                                                                      # Blender divides a field's push on rigid bodies by the frame rate; this undoes it, so strengths are in newtons
class Plan:
    seconds, scale, fit, solid, unit, solids, sheets = 14, 1, .86, True, .005, [], {}
    def grip(s, g): return .7
    def mass(s, g, size): return 40, .1, .2
    def gravity(s, t): return 0, 0, -9.81
    def fields(s, bpy, sc, fps): pass
    def field(s, bpy, sc, kind, loc=(0, 0, 0), rot=(0, 0, 0), strength=1, **kw):
        e = bpy.data.objects.new(kind, None); sc.collection.objects.link(e); e.location = loc; e.rotation_euler = rot; bpy.context.view_layer.objects.active = e; e.select_set(True); bpy.ops.object.forcefield_toggle(); e.select_set(False); f = e.field; f.type = kind; f.strength = strength * PER
        for k, v in kw.items(): setattr(f, k, v)
        return f
    def fade(s, f, fps, keys):
        for t, v in keys: f.strength = v * PER; f.keyframe_insert("strength", frame=1 + t * fps)

# ---------- the house ----------
F, E, X, Z = .35, 2.95, 6.5, 4.2
YARD = [((0, 0, -1), (1200, 1200, 2), 0), ((0, 0, F - .5), (2 * X, 2 * Z, 1), 0), ((-4.2, -5.8, .1), (6, 3.2, .3), 0)]
TREES = [((x, -z, 2.5), (d, d, 5), .5) for x, z, d in ((15.2, -3.5, .5), (-13, -7.5, .6), (10.5, -10, .5), (-3.2, -11, .5), (-15, 11, .4))]
NEXT = [((s * 27 + o, 0, 2), (13, 8.8, 4), 0) for s, o in ((1, 0), (-1, 0), (2, 0), (-2, 0))]
WAY = np.array([.215, .977])                                                    # where the wind goes, in Blender's x and y
class House(Plan):
    solids = YARD + TREES + NEXT; sheets = dict(roof=('roof', 'deck'), groof=('roof',), proof=('roof',), w=('siding', 'osb', 'dry'), gable=('siding', 'osb'), ceil=('dry',))
    MASS = dict(roof=45, groof=45, proof=35, gable=40, ceil=35, w=65, room=45, thing=30, fence=45, post=25, beam=30, rail=20, chimney=240, car=1100)
    def mass(s, g, size): return s.MASS[re.match(r"[a-z]+", g)[0]], .22, .35
    def up(s, c): return np.clip((c[1] - .4) / 2.4, 0, 1)
class HouseWind(House):
    seconds = 13
    def when(s, g, c, b, r):
        j, x, y, z = r.uniform(-1, 1), *c; k = g[0]
        if g == "fence": t = r.uniform(.16, .42); return t, (t - .16) * 5
        if g[:4] == "roof": edge = max(abs(x) / 6.5, (abs(z) - 1) / 3.5 if y < 4.2 else .75); lee = z < 0; t = np.clip(.74 - .36 * edge + .10 * lee + .05 * j, .34, .82); return t, .9 + (t - .34) * 7.5 + .15 * abs(j)
        if g[:5] == "gable": t = .52 + .06 * j; return t, 1.9 + .5 * abs(j)
        if g == "groof": t = .60 + .10 * j - .06 * (z > 6); return t, 1.6 + (t - .45) * 7
        if g == "proof": t = .44 + .05 * j; return t, .6 + .5 * abs(j)
        if g in ("post", "beam", "rail"): t = .54 + .05 * j; return t, 1.3 + .4 * abs(j)
        if g == "ceil": t = .84 + .05 * j; return t, 4.2 + .8 * abs(j)
        if k == "w" and g[1:].isdigit():
            w = int(g[1:]); t0, d0 = {0: (.76, 4.2), 1: (.84, 5.0), 2: (.90, 5.8), 3: (.82, 4.9), 4: (.62, 2.6), 5: (.78, 4.0), 6: (.74, 3.6)}[w]; low = 1 - s.up(c); t = t0 + .07 * low + .03 * j; return min(t, .985), d0 + 1.0 * low + .35 * abs(j)
        if g == "room": return .93 + .04 * j, 6.0 + .8 * abs(j)
        if g == "thing": return .90 + .07 * j, 5.6 + 1.2 * abs(j)
        if g == "chimney": t = .97 - .05 * np.clip((y - 1.6) / 5, 0, 1); return t, 6.6 - .5 * np.clip((y - 1.6) / 5, 0, 1)
        if g == "car": return .93, 5.2
        return 9, 0
    def fields(s, bpy, sc, fps):
        d = math.atan2(-WAY[0], WAY[1]); w = s.field(bpy, sc, "WIND", (0, -40, 3), (-math.pi / 2, 0, d), 820, noise=1.5, flow=0, seed=3, use_max_distance=True, distance_max=66); s.fade(w, fps, [(0, 820), (7.5, 760), (9.5, 60), (11, 0)])
        t = s.field(bpy, sc, "TURBULENCE", (0, 0, 2), strength=300, size=4, flow=0); s.fade(t, fps, [(0, 300), (7, 260), (9.5, 0)])
        for h, a in ((2.6, 640),): u = s.field(bpy, sc, "FORCE", (0, 0, h), strength=a, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=6.5, falloff_power=0); s.fade(u, fps, [(0, a), (4.5, a), (7, 0)])
class HouseQuake(House):
    seconds = 13; size = 6
    def when(s, g, c, b, r):
        j, x, y, z = r.uniform(-1, 1), *c; k = g[0]; side = .5 + x / 13
        if g == "chimney": u = np.clip((y - 1.6) / 5, 0, 1); return .62 - .17 * u, .5 + .5 * (1 - u)
        if g == "fence": return .93 + .05 * j, 2 + 3 * abs(j)
        if g == "proof": t = .69 + .03 * j; return t, 1.7 + .3 * abs(j)
        if g in ("post", "beam", "rail"): t = .68 + .02 * j; return t, 1.5 + .2 * abs(j)
        if g[:4] == "roof": t = .90 + .04 * j - .05 * side; return t, 3.0 - 1.0 * side + .25 * abs(j)
        if g[:5] == "gable": t = .80 + .03 * j; return t, 2.2 + .3 * abs(j)
        if g == "groof": t = .795 + .015 * j; return t, 1.9 + .15 * abs(j)
        if g == "ceil": t = .89 + .03 * j - .04 * side; return t, 3.0 - 1.0 * side + .3 * abs(j)
        if k == "w" and g[1:].isdigit():
            w = int(g[1:]); low = 1 - s.up(c)
            if w > 3: return .78 + .015 * j, 1.8 + .15 * abs(j)
            t = .90 - .06 * side + .05 * j + .04 * low; return min(t, .99), 2.9 - 1.1 * side + .35 * abs(j) + .3 * low
        if g == "room": return .92 + .04 * j, 3.0 + .5 * abs(j)
        if g == "thing": return .66 + .2 * abs(j), 1.2 + 1.5 * abs(j)
        return 9, 0
    def gravity(s, t): a = push(t + 1.2, s.size * (1 if t < 9 else max(0, (11 - t) / 2))); q = [float(np.clip(v, -9, 9)) for v in a]; return q[0] * .8, q[1] * .8, -9.81 + q[2] * .35
class HouseWater(House):
    seconds = 14; LEVEL = 3.0
    MASS = dict(roof=30, groof=30, proof=30, gable=30, ceil=30, w=34, room=34, thing=26, fence=26, post=26, beam=26, rail=26, chimney=400, car=62)
    def mass(s, g, size): return s.MASS[re.match(r"[a-z]+", g)[0]], .72 if "roof" in g else .55, .6
    def when(s, g, c, b, r):
        j, x, y, z = r.uniform(-1, 1), *c; k = g[0]; far = max(0, 6.5 - z) / 13; low = 1 - s.up(c)
        def T(t): return float(t), float(far + max(0, t - .25) * 5.5 + .12 * abs(j))
        if g == "car": return .065, .0
        if g == "fence": return T(.20 + .09 * j)
        if g == "thing": return T(.34 + .10 * j)
        if g in ("post", "beam", "rail"): return T(.31 + .04 * j)
        if g == "proof": return T(.40 + .04 * j)
        if k == "w" and g[1:].isdigit(): return T({0: .38, 1: .47, 2: .50, 3: .47, 4: .32, 5: .41, 6: .42}[int(g[1:])] + .04 * j - .03 * low)
        if g == "room": return T(.45 + .05 * j)
        if g == "groof": return T(.46 + .04 * j)
        if g[:5] == "gable": return T(.55 + .03 * j)
        if g == "ceil": return T(.55 + .04 * j)
        if g[:4] == "roof": return T(.60 + .07 * j - .05 * (z > 0))
        if g == "chimney": return T(.62 - .06 * np.clip((y - 1.6) / 5, 0, 1))
        return 9, 0
    def fields(s, bpy, sc, fps):
        d = math.atan2(-.08, .99); w = s.field(bpy, sc, "WIND", (0, -60, 1), (-math.pi / 2, 0, d), 150, noise=2, flow=0, seed=4); s.fade(w, fps, [(0, 120), (5, 95), (14, 45)])
        s.field(bpy, sc, "TURBULENCE", (0, 0, 1), strength=60, size=3, flow=0)
        s.field(bpy, sc, "FORCE", (0, 0, -1.2), strength=590, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=1.2 + s.LEVEL, falloff_power=0)

# ---------- the Golden Gate Bridge (imagined: no study says how it would fail) ----------
HALF, SEA = 640, 45
class Bridge(Plan):
    seconds, scale, unit = 15, 10, .02
    solids = [((0, 0, -SEA - 10), (6000, 3000, 20), 0)] + [((s * 640, z, 110), (14, 9, 220), 0) for s in (1, -1) for z in (13.7, -13.7)] + [((s * 640, 0, 6), (30, 56, 12), 0) for s in (1, -1)] + [((1220, 0, -1), (300, 400, 8), .0), ((-1180, 0, 0), (340, 400, 8), 0), ((1046, -6, 8), (48, 74, 15), 0)] + [((x, 0, 40), (13, 40, 80), 0) for x in (991, -991, 1101)] + [((x, 0, h / 2 - 2), (10, 200, h), 0) for x, h in [(x, 3 + 45 * np.clip((x - 1105) / 215, 0, 1) ** 2 * (3 - 2 * np.clip((x - 1105) / 215, 0, 1)) + 20 * (x > 1318)) for x in range(1112, 1345, 10)] + [(-x, min(66, (x - 900) * .2)) for x in range(1005, 1345, 10)]]
    MASS = dict(deck=400, east=30, west=30, fair=30, span=300, north=300, over=300, arch=160, bent=200, post=200)
    def mass(s, g, size): return s.MASS[g], .04, .1
    def light(s, g): return g in ("east", "west", "fair")
class BridgeWind(Bridge):
    def when(s, g, c, b, r):
        j, x = r.uniform(-1, 1), c[0]; m = abs(x) / HALF
        if g == "fair": t = .50 + .25 * r.uniform() + .15 * min(1, m); return t, 1 + (t - .5) * 12
        if g == "west": t = .60 + .3 * r.uniform() + .08 * min(1, m); return t, 1.5 + (t - .6) * 12
        if g == "east": t = .68 + .28 * r.uniform() + .06 * min(1, m); return t, 2.0 + (t - .6) * 12
        if g == "deck" and m < .62: t = .87 + .10 * m / .62 + .015 * j; return min(t, .985), 3.2 + 7.5 * m / .62 + .35 * abs(j)
        return 9, 0
    def fields(s, bpy, sc, fps):
        w = s.field(bpy, sc, "WIND", (0, -600, 80), (-math.pi / 2, 0, -.12), 300, noise=2, flow=0, seed=2); t = s.field(bpy, sc, "TURBULENCE", (0, 0, 70), strength=340, size=30, flow=0)
class BridgeQuake(Bridge):
    """0.815 on the scale is magnitude 8.3, the earthquake the strengthening is designed for: nothing lets go below it. The road goes first beside the towers, which it knocks against."""
    size = 6
    def road(s, x): u = min(1, abs(abs(x) - HALF) / 600); return .865 + .115 * u, 1.3 + 7.0 * u
    def when(s, g, c, b, r):
        j, x, y = r.uniform(-1, 1), c[0], c[1]; T, D = s.road(x)
        if g == "deck": return min(T + .008 * j, .99), D + .35 * abs(j)
        if s.light(g): t = min(.82 + .35 * r.uniform(), T - .012); return t, min(.6 + 5 * r.uniform(), D)
        if g == "span": t = .945 + .02 * j; return t, 1.6 + 1.5 * r.uniform()
        if g == "bent": t = .955 + .02 * j + .012 * (y < 34); return min(t, .995), 2.6 + 1.3 * r.uniform() + .9 * (y < 34)
        if g == "over": t = .955 + .015 * j; return t, 2.4 + 1.2 * r.uniform()
        if g == "arch": u = abs(x - 1046) / 48; t = .955 + .03 * u; return t, 2.2 + 1.6 * u + .2 * abs(j)
        if g == "north": t = .965 + .02 * j; return t, 2.4 + 2.2 * r.uniform()
        if g == "post": t = .975 + .015 * j; return min(t, .995), 3.6 + 1.6 * r.uniform() + .8 * (y < 34)
        return 9, 0
    def gravity(s, t): a = push(t + 1.2, s.size); q = [float(np.clip(v, -7, 7)) for v in a]; return q[0] * .6, q[1] * .6, -9.81 + q[2] * .3
class BridgeWater(Bridge):
    MASS = dict.fromkeys(Bridge.MASS, 300)
    def mass(s, g, size): return 300, .3, .3
    def when(s, g, c, b, r):
        j, x = r.uniform(-1, 1), c[0]; m = abs(x) / HALF
        if s.light(g): t = .84 + .06 * r.uniform(); return t, .2 + 1.6 * r.uniform() + (g == "east") * .5
        if g == "deck" and abs(m - 1) > .06 and m < 1.45: t = .90 + .05 * r.uniform(); return t, .8 + 2.6 * r.uniform() + 1.2 * m
        if g in ("span", "over") and x < 1160: return .93 + .02 * j, 2.5 + 1.5 * r.uniform()
        return 9, 0
    def fields(s, bpy, sc, fps):
        w = s.field(bpy, sc, "WIND", (0, -900, 40), (-math.pi / 2, 0, 0), 2600, noise=6, flow=0, seed=2); s.fade(w, fps, [(0, 3400), (5, 2600), (12, 900)]); s.field(bpy, sc, "TURBULENCE", (0, 0, 40), strength=1500, size=40, flow=0)
        s.field(bpy, sc, "FORCE", (0, 0, -SEA), strength=2100, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=SEA + 58, falloff_power=0)
bridge_wind, bridge_quake, bridge_water = BridgeWind(), BridgeQuake(), BridgeWater()

# ---------- the Burj Khalifa (imagined) ----------
WING = [math.pi / 2, math.pi / 2 - math.tau / 3, math.pi / 2 + math.tau / 3]; tier = lambda i: 74 + 512 * (i / 26) ** .93; reach = lambda j: 47.5 - j * 4.25; wide = lambda j: 9.8 - j * .42
class Burj(Plan):
    seconds, scale, unit = 17, 10, .02
    solids = [((0, 0, -5), (4000, 4000, 10), 0), ((0, 0, 293), (21, 21, 586), .5)] + [((math.cos(-a) * (reach(j) - 9.2) / 2, math.sin(-a) * (reach(j) - 9.2) / 2, (tier(j * 3 + w) - 27) / 2), (reach(j) - 9.2, wide(j) * 1.2, tier(j * 3 + w) - 27), -a) for w, a in enumerate(WING) for j in range(9)]
    MASS = dict(spire=260, tip=120, crown=300, pod=300)
    def mass(s, g, size): return s.MASS[g], .05, .12
class BurjWind(Burj):
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "tip": t = .90 - .10 * (y - 760) / 60; return t, 2 + (y < 800) * .5 + (y < 775) * .5
        if g == "crown": t = .86 + .2 * r.uniform(); return (t, 2 + 6 * r.uniform()) if t < .98 else (9, 0)
        return 9, 0
    def fields(s, bpy, sc, fps): s.field(bpy, sc, "WIND", (-900, 0, 300), (0, math.pi / 2, -.35), 800, noise=3, flow=0, seed=2); s.field(bpy, sc, "TURBULENCE", (0, 0, 400), strength=700, size=40, flow=0)
class BurjQuake(Burj):
    size = 6
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "tip": return .84 + .03 * (800 - y) / 40, 1.6 + (815 - y) / 60
        if g == "spire": t = .985 - .08 * np.clip((y - 605) / 140, 0, 1); return t, 3.4 - 1.4 * np.clip((y - 605) / 140, 0, 1)
        if g == "crown": t = .86 + .16 * r.uniform(); return (t, 1.6 + 5 * r.uniform()) if t < .99 else (9, 0)
        if g == "pod": t = .74 + .24 * r.uniform(); return t, 1 + 4 * r.uniform()
        return 9, 0
    def gravity(s, t): a = push(t + 1.2, s.size); q = [float(np.clip(v, -7, 7)) for v in a]; return q[0] * .7, q[1] * .7, -9.81 + q[2] * .3
class BurjWater(Burj):
    MASS = dict.fromkeys(Burj.MASS, 300)
    def mass(s, g, size): return 300, .5, .5
    def when(s, g, c, b, r): return (.16 + .30 * r.uniform(), .5 + 3 * r.uniform()) if g == "pod" else (9, 0)
    def fields(s, bpy, sc, fps): w = s.field(bpy, sc, "WIND", (0, -900, 5), (-math.pi / 2, 0, 0), 2300, noise=6, flow=0, seed=2); s.fade(w, fps, [(0, 2600), (6, 1500), (15, 200)]); s.field(bpy, sc, "TURBULENCE", (0, 0, 5), strength=900, size=20, flow=0)
burj_wind, burj_quake, burj_water = BurjWind(), BurjQuake(), BurjWater()

# ---------- the Eiffel Tower (imagined) ----------
def table(T): return lambda y: float(np.interp(y, *zip(*T)))
LEG = table([(0, 62.4), (14, 55), (28, 47.6), (43, 40.2), (57, 33.6), (116, 18.4)]); BAY = table([(0, 37.6), (14, 32), (28, 26.8), (43, 21.8), (57, 17.4), (116, 7.4)])
class Eiffel(Plan):
    seconds, scale, unit = 19, 6, .02
    solids = [((0, 0, -5), (4000, 4000, 10), 0)] + [((a * (LEG(y) + BAY(y)) / 2, b * (LEG(y) + BAY(y)) / 2, y), ((LEG(y) - BAY(y)) * .8,) * 2 + (9.6,), 0) for y in (5, 15, 25, 35, 45) for a in (1, -1) for b in (1, -1)] + [((a * 26, 0, 56), (17, 68, 2.4), 0) for a in (1, -1)] + [((0, a * 26, 56), (35, 17, 2.4), 0) for a in (1, -1)]
    MASS = dict(top=140, shaft=400, leg=500, arch=160, band=200, rail=40, pav=120, kiosk=40)
    def mass(s, g, size): return s.MASS[g], .05, .12
class EiffelWind(Eiffel):
    def when(s, g, c, b, r):
        j = r.uniform(-1, 1)
        if g == "kiosk": t = r.uniform(.14, .46); return t, (t - .14) * 5
        if g == "rail": t = .62 + .5 * r.uniform(); return (t, 1 + 5 * r.uniform()) if t < .97 else (9, 0)
        if g == "pav": return .90 + .05 * j, 3.5 + 1.5 * r.uniform()
        if g == "top" and c[1] > 285: return (.84, 2.2) if c[1] > 305 else (.955, 3.6)
        return 9, 0
    def fields(s, bpy, sc, fps): s.field(bpy, sc, "WIND", (-900, 0, 150), (0, math.pi / 2, .455), 420, noise=3, flow=0, seed=2); s.field(bpy, sc, "TURBULENCE", (0, 0, 120), strength=360, size=25, flow=0)
class EiffelQuake(Eiffel):
    size = 6
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "top": return {316: (.80, 1.5), 294: (.87, 2.1), 279: (.905, 2.6)}[int(round(y))]
        if g == "shaft": u = np.clip((270 - y) / 145, 0, 1); return .925 + .055 * u, 2.8 + 1.7 * u + .1 * abs(j)
        if g == "leg": u = (106 - y) / 40; return .986 + .008 * u, 5.0 + .8 * u + .2 * abs(j)
        if g == "arch": u = y / 40; return .87 - .05 * u + .01 * j, 1.6 + 1.6 * (1 - u) + .3 * abs(j)
        if g == "band": return .955 + .01 * j, 3.2 + .8 * abs(j)
        if g == "rail": t = .76 + .22 * r.uniform(); return t, 1 + 4 * r.uniform()
        if g == "pav": return .93 + .02 * j, 3 + abs(j)
        return .95 + .04 * j, 3 + 3 * abs(j)
    def gravity(s, t): a = push(t + 1.2, s.size); q = [float(np.clip(v, -7, 7)) for v in a]; return q[0] * .55 + (1.1 if t < 11 else 0), q[1] * .55, -9.81 + q[2] * .3
class EiffelWater(Eiffel):
    MASS = dict.fromkeys(Eiffel.MASS, 300)
    def mass(s, g, size): return (45, .5, .5) if g == "kiosk" else (300, .4, .4)
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "kiosk": return .02 + .06 * r.uniform(), .2 + 1.2 * r.uniform()
        if g == "arch": return min(.97, .60 + .30 * y / 40 + .04 * j), .6 + 2.5 * r.uniform()
        if g == "band": return .93 + .03 * j, 2 + 2 * r.uniform()
        if g in ("rail", "pav"): return .965 + .02 * j, 2 + 3 * r.uniform()
        return 9, 0
    def fields(s, bpy, sc, fps): w = s.field(bpy, sc, "WIND", (0, -900, 5), (-math.pi / 2, 0, 0), 1500, noise=5, flow=0, seed=2); s.fade(w, fps, [(0, 2000), (6, 1100), (14, 200)]); s.field(bpy, sc, "TURBULENCE", (0, 0, 5), strength=500, size=20, flow=0)
eiffel_wind, eiffel_quake, eiffel_water = EiffelWind(), EiffelQuake(), EiffelWater()

# ---------- the Tower of Pisa (imagined: it has come through every earthquake so far) ----------
class Pisa(Plan):
    seconds, scale, unit, fit = 13, 1.6, .008, .80
    solids = [((0, 0, -1), (1500, 1500, 2), 0), ((-70, 34, 13), (92, 33, 26), 0), ((-56, 34, 11), (17, 70, 22), 0)]
    MASS = dict(drum=900, foot=1200, arcade=220, bell=500, stall=30)
    def mass(s, g, size): return s.MASS[g], .05, .15
class PisaWind(Pisa):
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "stall": t = r.uniform(.05, .34); return t, (t - .05) * 6
        if g == "arcade": t = 1.12 - .22 * y / 50 - .14 * r.uniform(); return (t, 2 + 5 * r.uniform()) if t < .985 else (9, 0)
        if g == "bell": t = .93 + .05 * j; return t, 3 + 2 * abs(j)
        return 9, 0
    def fields(s, bpy, sc, fps): s.field(bpy, sc, "WIND", (-300, 0, 25), (0, math.pi / 2, .39), 400, noise=3, flow=0, seed=2); s.field(bpy, sc, "TURBULENCE", (0, 0, 20), strength=420, size=8, flow=0)
class PisaQuake(Pisa):
    size = 6
    def when(s, g, c, b, r):
        j, x, y = r.uniform(-1, 1), c[0], c[1]; i = np.clip((y - 11) / 6.05, 0, 6)
        if g == "bell": return .76 + .03 * j, 1.3 + .7 * abs(j)
        if g == "arcade": t = .92 - .10 * y / 50 + .05 * j; return min(t, .985), 1.6 + 2.2 * r.uniform()
        if g == "drum": t = .945 + .006 * (6 - i) + .004 * j; return min(t, .985), 3.0 + .16 * (6 - i) + .06 * abs(j)
        if g == "foot": return .985 + .006 * j, 4.4 + .5 * abs(j) - .5 * (x > 0)
        return .90 + .06 * j, 1 + 4 * r.uniform()
    def gravity(s, t): a = push(t + 1.2, s.size * (1 if t < 9 else max(0, (11 - t) / 2))); q = [float(np.clip(v, -7, 7)) for v in a]; return q[0] * .5 + (1.3 if t < 7 else 0), q[1] * .5, -9.81 + q[2] * .3
class PisaWater(Pisa):
    MASS = dict(drum=700, foot=900, arcade=220, bell=500, stall=30)
    def mass(s, g, size): return s.MASS[g], .45 if g == "stall" else .3, .4
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]; i = np.clip((y - 11) / 6.05, 0, 6)
        if g == "stall": t = r.uniform(.035, .09); return t, r.uniform(0, .8)
        if g == "arcade" and y < 20: return .72 + .06 * j, .6 + 1.5 * r.uniform()
        if g == "foot": return .90 + .02 * j, 1.8 + .4 * abs(j) - .5 * (c[2] > 0)
        if g in ("drum", "arcade", "bell"): return min(.985, .915 + .008 * i + .004 * j), 2.3 + .10 * i + .1 * abs(j)
        return 9, 0
    def fields(s, bpy, sc, fps):
        w = s.field(bpy, sc, "WIND", (0, -300, 4), (-math.pi / 2, 0, 0), 900, noise=4, flow=0, seed=4, use_max_distance=True, distance_max=700); s.fade(w, fps, [(0, 1100), (6, 700), (13, 160)]); s.field(bpy, sc, "TURBULENCE", (0, 0, 3), strength=160, size=6, flow=0)
        s.field(bpy, sc, "FORCE", (0, 0, -1.2), strength=390, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=4.4, falloff_power=0)
pisa_wind, pisa_quake, pisa_water = PisaWind(), PisaQuake(), PisaWater()

# ---------- the Great Pyramid (imagined: single stones did fall in 1992) ----------
STEP = 138.5 / 104; half = lambda y: 113.4 * (1 - y / 143.6)
class Pyramid(Plan):
    seconds, scale, unit, fit = 15, 3, .015, .9
    solids = [((0, 0, -5), (4000, 4000, 10), 0)] + [((0, 0, (i + .5) * STEP), (2 * half(i * STEP) - 1.8,) * 2 + (STEP,), 0) for i in range(92)]
    MASS = dict(block=250, cap=2500, bus=900, stall=40)
    def mass(s, g, size): return s.MASS[g], .04, .10
    def grip(s, g): return .16 if g == "block" else .22 if g == "cap" else .55
class PyramidWind(Pyramid):
    MASS = dict(block=250, cap=2500, bus=62, stall=40)
    def when(s, g, c, b, r):
        if g == "stall": t = r.uniform(.05, .36); return t, (t - .05) * 6
        if g == "bus": t = r.uniform(.74, .97); return t, 1.5 + (t - .74) * 14
        return 9, 0
    def fields(s, bpy, sc, fps):
        s.field(bpy, sc, "WIND", (-500, 0, 5), (0, math.pi / 2, .37), 420, noise=3, flow=0, seed=2); s.field(bpy, sc, "TURBULENCE", (0, 0, 3), strength=420, size=8, flow=0)
        u = s.field(bpy, sc, "FORCE", (0, 0, 0), strength=6200, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=4, falloff_power=0); s.fade(u, fps, [(0, 5200), (4, 4200), (6, 0)])
class PyramidQuake(Pyramid):
    size = 6
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "block": return .43 + .54 * r.uniform() ** .55, .7 + 6 * r.uniform()
        if g == "cap": u = np.clip((137 - y) / 14, 0, 1); return .87 + .10 * u + .008 * j, 1.8 + 2.6 * u + .3 * abs(j)
        return 9, 0
    def gravity(s, t): a = push(t + 1.2, s.size); q = [float(np.clip(v, -8, 8)) for v in a]; return q[0] * .8, q[1] * .8, -9.81 + q[2] * .35
class PyramidWater(Pyramid):
    MASS = dict(block=300, cap=2500, bus=60, stall=40)
    def mass(s, g, size): return s.MASS[g], .5 if g in ("bus", "stall") else .3, .5
    def when(s, g, c, b, r):
        j, y = r.uniform(-1, 1), c[1]
        if g == "stall": return r.uniform(.01, .03), r.uniform(0, .8)
        if g == "bus": return r.uniform(.03, .07), r.uniform(0, .8)
        if g == "block" and y < 40: return min(.98, (y + 4) / 45 + .06 * r.uniform()), .5 + 3 * r.uniform()
        return 9, 0
    def fields(s, bpy, sc, fps):
        w = s.field(bpy, sc, "WIND", (0, -900, 4), (-math.pi / 2, 0, .25), 420, noise=5, flow=0, seed=2); s.fade(w, fps, [(0, 620), (6, 380), (15, 90)]); s.field(bpy, sc, "TURBULENCE", (0, 0, 3), strength=160, size=12, flow=0)
        s.field(bpy, sc, "FORCE", (0, 0, -1.2), strength=640, shape="PLANE", z_direction="POSITIVE", use_max_distance=True, distance_max=5.2, falloff_power=0)
pyramid_wind, pyramid_quake, pyramid_water = PyramidWind(), PyramidQuake(), PyramidWater()

house_wind, house_quake, house_water = HouseWind(), HouseQuake(), HouseWater()
