"""What each film shows: the light, the weather, the camera, and the rain, dust and water around the simulated pieces. Axes as in the page: y is up."""
import math
import numpy as np
ease = lambda t: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, t)))
lerp = lambda a, b, k: np.array(a, float) * (1 - k) + np.array(b, float) * k
class Noise:
    """Smooth random hills that repeat every 64 steps."""
    def __init__(s, seed): s.g = np.random.default_rng(seed).random((64, 64)).astype(np.float32)
    def __call__(s, x, y): i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); g = lambda a, b: s.g[(i + a) & 63, (j + b) & 63]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v - .5
N1, N2 = Noise(1), Noise(2)

class Film:
    samples, rays, look, exposure, wet, lens, near, far, clouds = 12, False, "AgX - Medium High Contrast", 0, 0, 30, .1, 1200, .5
    fps, dust_big, shadows, shadow_size = 24, 1.0, True, .02
    own = ()                                                                     # materials that a film draws itself, with mat()
    def trim(s, key, P, I): return P, I
    def piece(s, q, key, P, ap): return ap
    def wind(s, t): return None
    def setup(s, X): s.X = X; s.rnd = np.random.default_rng(9); s.events = []; s.puffs = X["Cards"](420, X["soft"]("dust", emit=s.dust_light), "dust"); s.scene(X)
    def scene(s, X): pass
    def rain(s, n): r = s.rnd; s.rp = r.random((n, 3)); s.rv = r.uniform(.85, 1.15, n); s.drops = s.X["Cards"](n, s.X["soft"]("rain", False), "rain")
    def storm(s, t, eye, at):
        """Rain streaks and torn-off leaves in the air in front of the camera, and spray along the ground."""
        w = s.wind(t); v = np.array([w[0], -9, w[2]]); f = (at - eye) / np.linalg.norm(at - eye); box = np.array([30, 14, 26.]); mid = eye + f * 12; p = (s.rp * box + v * t * s.rv[:, None]) % box - box / 2 + mid; e = p - eye; d = np.linalg.norm(e, axis=1); n = v / np.linalg.norm(v); b = np.cross(e, n); b /= np.linalg.norm(b, axis=1)[:, None] + 1e-6
        k = np.clip((d - 1.2) / 2, 0, 1) * (p[:, 1] > .05); s.drops.put(p, n * (.34 * s.rv)[:, None], b * (.00045 * d + .0008)[:, None], np.c_[np.tile([.62, .68, .71], (len(p), 1)), .17 * k])
        q = s.lp.copy(); q[:, 0] = (q[:, 0] + w[0] * t * .55 * s.ls) % 60 - 30; q[:, 2] = (q[:, 2] + w[2] * t * .55 * s.ls) % 70 - 45; q[:, 1] += np.sin(t * 5 * s.ls + s.lp[:, 0]) * .6; an = t * 14 * s.ls + s.lp[:, 2] * 9; u = np.c_[np.cos(an), np.sin(an * .7), np.sin(an)] * .045; o = np.c_[-np.sin(an), np.cos(an), np.cos(an * 1.3)] * .025; s.litter.put(q, u, o, np.c_[s.lc, np.ones(len(q))])
        g = s.gp.copy(); g[:, 0] = (g[:, 0] + w[0] * t * .6) % 90 - 45; g[:, 2] = (g[:, 2] + w[2] * t * .6) % 90 - 60; r, uu = s.face(eye, at); z = s.gs[:, None]; far = np.clip((np.linalg.norm(g - eye, axis=1) - 7) / 6, 0, 1); s.spray.put(g, r * z * 2.4, uu * z * .8, np.c_[np.tile(np.array(s.fog) * 1.25, (len(g), 1)), .20 * far * np.clip((g[:, 2] + 60) / 12, 0, 1) * np.clip((30 - g[:, 2]) / 12, 0, 1)])
    def gale(s, n=6500):
        s.rain(n); r = s.rnd; m = 240; s.lp = np.c_[r.uniform(0, 60, m), r.exponential(1.8, m) + .1, r.uniform(0, 70, m)]; s.ls = r.uniform(.7, 1.3, m); s.lc = np.array([[.05, .07, .02], [.09, .08, .03], [.12, .11, .09], [.03, .03, .03]])[r.integers(0, 4, m)]; s.litter = s.X["Cards"](m, s.X["soft"]("litter", False), "litter"); m = 34; s.gs = r.uniform(1.6, 3.6, m); s.gp = np.c_[r.uniform(0, 90, m), .82 * s.gs + r.uniform(.05, .5, m), r.uniform(0, 90, m)]; s.spray = s.X["Cards"](m, s.X["soft"]("spray"), "spray")
    def face(s, eye, at): f = (at - eye) / np.linalg.norm(at - eye); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); return r, np.cross(r, f)
    def smoke(s, ts, eye, at, drift=(0, 0, 0)):
        """Dust thrown up where pieces let go or land. An event: [when, middle, size, colour, strength]."""
        r, u = s.face(eye, at); live = [e for e in s.events if 0 <= ts - e[0] < e[5]][-420:]; c, a, b, k = np.zeros((420, 3)), np.zeros((420, 3)), np.zeros((420, 3)), np.zeros((420, 4))
        for i, (t0, p, size, tone, power, life) in enumerate(live):
            g = ts - t0; q = g / life; z = size * (.35 + 1.5 * math.sqrt(q)); an = hash((round(t0, 2), round(p[0], 2))) % 628 / 100 + g * .3; c[i] = p + np.array(drift) * max(0, g - .1) + [0, .5 * size * (1 - math.exp(-2 * g)), 0]; a[i] = (r * math.cos(an) + u * math.sin(an)) * z; b[i] = (u * math.cos(an) - r * math.sin(an)) * z; k[i] = (*tone, power * min(1, g * 9) * (1 - q) ** 1.5)
        s.puffs.put(c, a, b, k)
    def shake(s, t, k): return np.array([math.sin(t * 7.1) + .6 * math.sin(t * 13.3 + 1), math.sin(t * 8.7 + 2) + .5 * math.sin(t * 15.1), math.sin(t * 6.3 + 4)]) * k

# ---------- the house ----------
class House(Film):
    fog = (.42, .47, .50); dust_light = .55
    def key(s, q, P):
        i, k = q["i"], q["key"]
        return None if k == "hip" or (k == "metal" and q["hid"]) or i == 61 else k or {62: "lawn", 67: "far", 68: "roof", 70: "glass", 71: "bark", 72: "leaf", 73: "leaf", 74: "bark"}.get(i, "")
    def trim(s, key, P, I):
        if key not in ("bark", "leaf", "far", "roof"): return P, I
        T = I.reshape(-1, 3); return P, T[np.abs(P[T[:, 0], 0]) < 130].ravel()
    def scene(s, X):
        C = X["C"]; G = [str(g) for g in X["D"]["groups"]]; walls = [i for i, g in enumerate(G) if g[:1] == "w" and g[1:].isdigit()]
        chimney = [i for i, g in enumerate(G) if g == "chimney"]
        for b in X["bodies"]:                                                    # shutters, pipes, glass and the chimney cap go with the nearest piece of wall or chimney
            if b.root is not None or len(b.P) > 9000: continue
            part = np.arange(len(b.P)); T = b.T
            while True:
                m = np.minimum(np.minimum(part[T[:, 0]], part[T[:, 1]]), part[T[:, 2]]); was = part.copy()
                for k in range(3): np.minimum.at(part, T[:, k], m)
                if (part == was).all(): break
            ap = np.zeros(len(b.P), int) if b.piece is None else b.piece.copy(); lo, hi = np.full((len(b.P), 3), 1e9), np.full((len(b.P), 3), -1e9); np.minimum.at(lo, part, b.P); np.maximum.at(hi, part, b.P); mid = ((lo + hi) / 2)[part]
            for q in np.unique(part[(ap == 0) & (np.abs(mid[:, 0]) < 7.6) & (mid[:, 2] > -4.7) & (mid[:, 2] < 7.5) & (mid[:, 1] > .7)]): m = mid[q]; ap[part == q] = min(chimney if m[1] > 5 else walls, key=lambda i: np.linalg.norm(C[i] - m))
            if ap.any(): b.piece = ap
        s.grass(X); tone = {"chimney": (.46, .36, .30)}
        for i, g in enumerate(G):
            if i and X["thr"][i] <= 2 and g != "fence": s.events.append([X["when"][i], C[i] + s.rnd.uniform(-.4, .4, 3), s.rnd.uniform(.7, 1.5) * s.dust_big, tone.get(g, s.tone), s.dust_power, s.rnd.uniform(1.3, 2.8)])
        s.events.sort(key=lambda e: e[0]); s.more(X)
    def more(s, X): pass
    def grass(s, X):
        r = np.random.default_rng(4); n = 95000; x, z = r.uniform(-24, 26, n), r.uniform(-12, 17.2, n) ** 1; ok = ~((np.abs(x) < 6.7) & (np.abs(z) < 4.4)) & ~((x > -7.4) & (x < -1.2) & (z > 0) & (z < 17.3)) & ~((x > -1.6) & (x < 3.4) & (z > 3) & (z < 7.2)) & ~((np.abs(x - .2) < 1.1) & (z > 5)); x, z = x[ok], z[ok]; n = len(x); h = r.uniform(.05, .125, n); a = r.uniform(0, 6.28, n); w = .011; dx, dz = np.cos(a) * w, np.sin(a) * w; bx, bz = r.uniform(-.05, .05, n), r.uniform(-.05, .05, n) - s.bend; P = np.stack([np.c_[x - dx, 0 * x, z - dz], np.c_[x + dx, 0 * x, z + dz], np.c_[x + bx, h, z + bz]], 1).reshape(-1, 3); c = np.array([.075, .125, .028]) * r.uniform(.6, 1.5, (n, 1)) * [1, 1, 1] + r.uniform(0, .05, (n, 1)) * [1, .7, .1]; t = np.repeat(np.c_[c, np.ones(n)], 3, 0); t[2::3, :3] *= 1.5; t[0::3, :3] *= .55; t[1::3, :3] *= .55
        s.blades = X["Body"](P, np.arange(n * 3), X["surface"]("blade", dict(i=-1, col=[1, 1, 1], rough=.8, metal=0, at=["tint"], map=False)), None, t, nm="blades")
class HouseWind(House):
    """A Category 5 hurricane."""
    seconds, lead, haze, wet, exposure, lens = 13, 1.0, .0105, 1, .45, 30
    fog = (.29, .335, .345); sky = [(.20, .235, .245), (.09, .11, .12)]; light = 1.0; sun = (.55, 1.2, (.85, .95, 1), (.4, 1, .55)); clouds = 1.1; bend = .05; shadows = False; samples = 8; tone = (.40, .43, .43); dust_power = .5; dust_big = 1.1; dust_light = 1
    def wind(s, t): g = 1 + .10 * math.sin(t * 2.1) + .06 * math.sin(t * 5.3 + 1); return np.array([.215, 0, -.977]) * 66 * g
    def more(s, X): s.gale()
    def camera(s, t): k = ease(t / 13); h = s.shake(t, .022); return lerp([.6, 2.7, -.2], [.2, 1.7, -2.5], k) + h, lerp([18.8, 4.6, 17.2], [14.2, 3.4, 14.4], k) + h * .4
    def frame(s, t, ts, eye, at): s.storm(t, eye, at); s.smoke(ts, eye, at, (3.6, 0, -16))
class HouseQuake(House):
    """The ground movement of El Centro, six times larger."""
    seconds, lead, haze, exposure, lens = 11, 1.0, .0035, .1, 30
    fog = (.55, .66, .80); sky = [(.32, .50, .82), (.10, .22, .52)]; light = .85; sun = (3.6, .012, (1, .93, .82), (.62, .72, .62)); clouds = .35; bend = 0; tone = (.62, .55, .45); dust_power = .62; dust_big = 1.7; dust_light = 1.0
    def wind(s, t): return np.array([2.5, 0, -1.5]) * (1 + .3 * math.sin(t))
    def more(s, X):
        for q in range(46): t = 1.6 + s.rnd.random() * 3.4; s.events.append([t, np.array([s.rnd.uniform(-7, 7), s.rnd.uniform(.2, 1.4), s.rnd.uniform(-4.5, 6)]), s.rnd.uniform(1.6, 3.2), s.tone, .5, s.rnd.uniform(2.6, 4.8)])
        s.events.sort(key=lambda e: e[0])
    def camera(s, t): k = ease(t / 11); q = (1 - ease((t - 8) / 2.5)) * ease(t / .6); h = s.shake(t * 1.3, .085 * q); return lerp([-.2, 2.3, .8], [.2, 1.6, .4], k) + h * .5, lerp([15.5, 4.4, 18.6], [12.4, 3.6, 16.0], k) + h
    def frame(s, t, ts, eye, at): s.smoke(ts, eye, at, (.9, .15, -.5))
class HouseWater(House):
    """Water 3 metres deep."""
    seconds, lead, haze, wet, exposure, lens = 12, 2.6, .006, .35, .1, 28
    fog = (.50, .55, .58); sky = [(.36, .42, .47), (.20, .25, .31)]; light = 1.0; sun = (1.6, .25, (1, .95, .88), (.5, .8, .6)); clouds = .9; bend = 0; tone = (.66, .60, .50); dust_power = .55; dust_big = 1.0; dust_light = 1
    def wind(s, t): return np.array([1, 0, -4.]) * (1 + .3 * math.sin(t))
    def more(s, X):
        sq = lambda t, a: np.sign(t) * (a * np.abs(t) + (1 - a) * t * t); nx, nz = 230, 330; x = sq(np.linspace(-1, 1, nx), .30) * 75 + 2; z = np.linspace(34, -75, nz); s.gx, s.gz = [v.ravel() for v in np.meshgrid(x, z)]; j, i = np.meshgrid(np.arange(nz - 1), np.arange(nx - 1), indexing="ij"); a = (j * nx + i).ravel(); I = np.stack([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], 1).ravel(); s.water = X["Body"](np.c_[s.gx, s.gx * 0, s.gz], I, s.mud(X), np.c_[s.gx, s.gz], np.zeros((len(s.gx), 4)), nm="water")
        m = 260; r = s.rnd; s.fx = r.uniform(-46, 48, m); s.fs = r.uniform(.45, 1.5, m); s.fp = r.random((m, 3)); s.crest = X["Cards"](m, X["soft"]("crest"), "crest")
        for q in range(90): x = s.rnd.uniform(-8, 8); t = s.rnd.uniform(-.1, 2.6); s.events.append([t, np.array([x, 2.2 + s.rnd.random(), 6.8 - 5 * t]), s.rnd.uniform(.8, 1.9), (.70, .66, .58), .7, s.rnd.uniform(.8, 1.7)])
        s.events.sort(key=lambda e: e[0])
    def mud(s, X):
        m = X["bpy"].data.materials.new("mud"); m.use_nodes = True; n = X["N"](m); uv = n.attr("uv").outputs[1]; foam = n.attr("tint").outputs[0]; lay = lambda sc, st, d=4: n.noise(uv, sc, d, st); w = n.math("ADD", n.math("MULTIPLY", lay(.8, (1, .8, 1)), 1.0), n.math("MULTIPLY", lay(3.4, (1, .8, 1), 6), .42)); f = n.math("ADD", n.add("ShaderNodeSeparateColor", {0: foam}).outputs[0], n.math("SUBTRACT", lay(1.5, (1, .7, 1), 8), .70)); f = n.ramp(f, [(.12, (0, 0, 0)), (.42, (1, 1, 1))])
        base = n.mix(f, n.mix(lay(.16, (1, .5, 1)), (.075, .050, .028), (.17, .120, .070)), n.ramp(lay(5, (1, 1, 1), 6), [(.34, (.24, .19, .13)), (.62, (.66, .61, .52))])); w = n.math("ADD", w, n.math("MULTIPLY", n.add("ShaderNodeSeparateColor", {0: f}).outputs[0], n.math("MULTIPLY", lay(4.5, (1, 1, 1), 7), 1.6))); b = n.bump(w, 1, .15); fr = n.add("ShaderNodeSeparateColor", {0: f}).outputs[0]; n.end(n.add("ShaderNodeBsdfPrincipled", {"Base Color": base, "Roughness": n.math("ADD", .09, n.math("MULTIPLY", fr, .7)), "Normal": b, "Specular IOR Level": .5}).outputs[0]); return m
    def level(s, x, z, t):
        front = 6.5 - 13 * (t - s.lead) + N1(x * .09 + 5, x * 0 + t * .4) * 5 + N2(x * .4, x * 0 + t) * 1.3; d = (z - front) / 6.5; b = np.where(d > 0, 1 - (1 - np.clip(d, 0, 1)) ** 3.2, 0); run = t * 6.5; h = 3.0 * (b + .16 * np.exp(-((d - .8) * 1.5) ** 2) * (d > 0)); h += b * (N1(x * .16, (z + run) * .15) * .42 + N2(x * .42, (z + run * 1.1) * .38) * .26 + N1(x * 1.1, (z + run * 1.2) * 1.0) * .12) + b * np.exp(-np.maximum(d, 0) * .8) * (N2(x * .75, (z + run * 1.3) * .8 + t) * .95 + N1(x * 2.1, (z + run * 1.4) * 2.2) * .42); return h, d
    def camera(s, t): k = ease(t / 12); h = s.shake(t, .02 + .03 * ease((t - 2) / 1)); return lerp([.2, 2.6, .5], [2.5, 2.9, -9], k) + h, lerp([17.2, 6.0, 18.4], [14.4, 5.9, 10.5], k) + h
    def frame(s, t, ts, eye, at):
        h, d = s.level(s.gx, s.gz, t); s.water.put(np.c_[s.gx, np.where(h > .02, h, -.6), s.gz]); near = np.exp(-np.maximum(d, 0) * .55); hx = np.clip(1 - np.abs(s.gx) / 7.5, 0, 1) * np.clip(1 - np.abs(s.gz - 1.5) / 7, 0, 1); f = np.clip(near * .75 + .25 * (hx > .02) * min(1, max(0, ts) * .6) + N1(s.gx * .12, (s.gz + t * 6.5) * .05) * .22, 0, 1); c = np.c_[f, f, f, f * 0 + 1].astype(np.float32); s.water.me.attributes["tint"].data.foreach_set("color", c.ravel()); s.water.me.attributes["uv"].data.foreach_set("vector", np.c_[s.gx, s.gz + t * 6.5, s.gx * 0 + t * .25].astype(np.float32).ravel()); s.smoke(ts, eye, at, (0, 0, -4))
        g = (s.fp[:, 0] + t * .9 * (.7 + .6 * s.fp[:, 1])) % 1; x = s.fx; z0 = 6.5 - 13 * (t - s.lead) + N1(x * .09 + 5, x * 0 + t * .4) * 5 + N2(x * .4, x * 0 + t) * 1.3; z = z0 + .3 + 5 * s.fp[:, 2] - 2.4 * g; top, _ = s.level(x, z, t); r, u = s.face(eye, at); a = s.fp[:, 1] * 6 + g; q = (s.fs * (.45 + .9 * g))[:, None]; p = np.c_[x, np.maximum(top, .2) + 1.5 * g * s.fs - 1.6 * g * g, z]; far = np.clip((np.linalg.norm(p - eye, axis=1) - 3) / 4, 0, 1); s.crest.put(p, (r * np.cos(a)[:, None] + u * np.sin(a)[:, None]) * q, (u * np.cos(a)[:, None] - r * np.sin(a)[:, None]) * q, np.c_[np.tile([.74, .70, .62], (len(x), 1)), .55 * np.minimum(1, g * 8) * (1 - g) ** 1.3 * far * (z > -70)])

# ---------- the Golden Gate Bridge ----------
class BridgeWater(Film):
    """The 76 metre wave of a disaster film, seen from inside the bay."""
    seconds, lead, haze, wet, exposure, lens = 11, 4.6, .00016, .1, .1, 27
    near, far, fog = 1, 30000, (.50, .58, .65); sky = [(.30, .42, .57), (.12, .21, .37)]; light = .75; sun = (3.6, .02, (1, .93, .82), (-.85, .50, -.35)); clouds = .8; dust_light = 1.0; shadow_size = .3
    def key(s, q, P): return {0: "steel", 1: "steel", 2: "road", 4: "rail", 5: "rail", 6: "steel", 7: "steel", 8: "steel", 10: "steel", 11: "concrete", 12: "steel", 13: "concrete", 14: "steel", 15: "", 16: "concrete", 17: "concrete", 18: "earth", 19: "earth", 20: "earth", 21: "earth", 22: ""}.get(q["i"])
    def earth(s, n, r): return n.ramp(n.math("ADD", n.math("MULTIPLY", n.noise(r, .004, 6), .55), n.math("MULTIPLY", n.noise(r, .05, 5), .45)), [(.36, (.035, .048, .020)), (.50, (.105, .090, .040)), (.64, (.21, .165, .085))])
    def scene(s, X):
        C = X["C"]; G = [str(g) for g in X["D"]["groups"]]
        r = s.rnd
        for i, g in enumerate(G):
            if i and X["thr"][i] <= 2 and g in ("deck", "over", "span"):
                for q in range(3): s.events.append([X["when"][i] + r.uniform(-.2, .7), C[i] + [r.uniform(-16, 16), r.uniform(-4, 9), r.uniform(-6, 12)], r.uniform(4, 15), (.86, .90, .92), .5, r.uniform(1.6, 3.4)])
        for q in range(150): x = r.uniform(-980, 600); s.events.append([r.uniform(-.5, 1.4), np.array([x, r.uniform(66, 90), r.uniform(-4, 26)]), r.uniform(5, 17), (.90, .93, .95), .5, r.uniform(1.8, 3.6)])
        for tx in (-640, 640):
            for q in range(26): s.events.append([r.uniform(-1.4, 3.5), np.array([tx + r.uniform(-14, 14), r.uniform(30, 92), 24 + r.uniform(-6, 6)]), r.uniform(10, 20), (.90, .93, .95), .7, r.uniform(1.8, 3.4)])
        m = 1500; s.fp = r.uniform(0, 1, (m, 4)); s.fx = r.uniform(-1150, 950, m); s.fs = r.uniform(4, 11, m); s.crest = X["Cards"](m, X["soft"]("mist"), "mist")
        s.events.sort(key=lambda e: e[0]); nx, nz = 380, 400; sq = lambda t, a: np.sign(t) * (a * np.abs(t) + (1 - a) * np.abs(t) ** 3); s.gx, s.gz = [v.ravel() for v in np.meshgrid(sq(np.linspace(-1, 1, nx), .16) * 7000 - 150, sq(np.linspace(1, -1, nz), .13) * 7000 - 230)]; j, i = np.meshgrid(np.arange(nz - 1), np.arange(nx - 1), indexing="ij"); a = (j * nx + i).ravel(); s.water = X["Body"](np.c_[s.gx, s.gx * 0, s.gz], np.stack([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], 1).ravel(), s.sea(X), np.c_[s.gx, s.gz], np.zeros((len(s.gx), 4)), nm="water")
    def sea(s, X):
        m = X["bpy"].data.materials.new("sea"); m.use_nodes = True; n = X["N"](m); uv = n.attr("uv").outputs[1]; c = n.add("ShaderNodeSeparateColor", {0: n.attr("tint").outputs[0]}); lay = lambda sc, st, d=5: n.noise(uv, sc, d, st); w = n.math("ADD", n.math("MULTIPLY", lay(.045, (1, .6, 1)), 1), n.math("MULTIPLY", lay(.3, (1, .6, 1), 5), .22))
        f = n.math("ADD", c.outputs[0], n.math("MULTIPLY", 1.5, n.math("SUBTRACT", n.math("ADD", n.math("MULTIPLY", lay(.030, (1, .22, 1), 8), .55), n.math("MULTIPLY", lay(.13, (1, .45, 1), 8), .45)), .5))); f = n.ramp(f, [(.30, (0, 0, 0)), (.48, (.45, .45, .45)), (.78, (1, 1, 1))]); base = n.mix(f, n.mix(c.outputs[1], (.010, .042, .050), (.050, .165, .150)), (.80, .85, .87)); fr = n.add("ShaderNodeSeparateColor", {0: f}).outputs[0]
        n.end(n.add("ShaderNodeBsdfPrincipled", {"Base Color": base, "Roughness": n.math("ADD", .12, n.math("MULTIPLY", fr, .6)), "Normal": n.bump(w, 1, 3.2)}).outputs[0]); return m
    def level(s, x, z, t):
        """Height of the sea, and how far a point is into the wave: 0 at its foot, 1 at its top."""
        front = -112 - 84 * (t - s.lead) + N1(x * .0052 + 3, x * 0 + t * .1) * 70 + N2(x * .019, x * 0 + t * .3) * 16; d = (z - front) / 142; q = np.clip(d, 0, 1); b = q * q * (3 - 2 * q); run = t * 34
        h = 72 * b * (1 + .15 * np.exp(-((d - .95) * 2.3) ** 2)) + b * (N1(x * .017, (z + run) * .014) * 12 + N2(x * .05, (z + run) * .042) * 5 + N1(x * .13, (z + run) * .10) * 1.8) + (1 - b) * (N1(x * .03, (z + t * 6) * .035) * 1.3 + N2(x * .11, (z + t * 5) * .12) * .5); return h, d, front
    def frame(s, t, ts, eye, at):
        x, z = s.gx, s.gz; run = t * 34; h, d, _ = s.level(x, z, t); on = d > 0
        f = .16 + .62 * np.exp(-((d - .95) * 3.6) ** 2) + on * (.50 * np.exp(-(d * 7) ** 2) + .16) + (d > .95) * .22 * np.exp(-np.maximum(d - .95, 0) * .8) + N1(x * .012, (z + run) * .006) * .20; g = np.exp(-((d - .72) * 2.7) ** 2) * on; s.water.put(np.c_[x, h, z]); s.water.me.attributes["tint"].data.foreach_set("color", np.c_[np.clip(f, 0, 1), g, g, g * 0 + 1].astype(np.float32).ravel()); s.water.me.attributes["uv"].data.foreach_set("vector", np.c_[x, z + run, x * 0 + t * 1.5].astype(np.float32).ravel()); s.smoke(ts if t > s.lead else t - s.lead, eye, at, (0, 0, -30))
        q = (s.fp[:, 0] + t * .55 * (.7 + .6 * s.fp[:, 1])) % 1; top = s.fp[:, 3] > .38; _, _, fr = s.level(s.fx, s.fx * 0, t); z = fr + np.where(top, 142 * (.72 + .34 * s.fp[:, 2]) - 26 * q, 2 + 16 * s.fp[:, 2] - 12 * q); y, _, _ = s.level(s.fx, z, t); r, u = s.face(eye, at); a = s.fp[:, 1] * 6 + q * .8; w = (s.fs * (.5 + 1.1 * q))[:, None]; p = np.c_[s.fx, y + s.fs * (.2 + np.where(top, 1.5, .7) * q) - 6 * q * q, z]; near = np.clip((np.linalg.norm(p - eye, axis=1) - 25) / 60, 0, 1)
        s.crest.put(p, (r * np.cos(a)[:, None] + u * np.sin(a)[:, None]) * w, (u * np.cos(a)[:, None] - r * np.sin(a)[:, None]) * w, np.c_[np.tile([.90, .93, .95], (len(z), 1)), .42 * np.minimum(1, q * 7) * (1 - q) ** 1.3 * near])
    def camera(s, t): k = ease(t / 11); h = s.shake(t, .35 * ease((t - 4) / 1.5)); return lerp([60, 78, 40], [-60, 84, 0], k) + h, lerp([-420, 112, -400], [-400, 138, -450], k) + h
    def cables(s, X):
        """The ropes that hold up the road stay behind when it falls."""
        x = np.arange(-64, 65) * 15.24; a = np.abs(x); u = (a - 640) / 343; top = np.where(a <= 640, 79.6 + 145.9 * (a / 640) ** 2, 225.5 * (1 - u) + 77 * u - 52 * u * (1 - u)); low = np.where(a < 640, 76 - 2 * (x / 640) ** 2, 74 - (a - 640) * .00625) - .3; ok = (np.abs(a - 640) >= 9) & (top > low + 1); P, I = [], []
        for x, t, l in zip(x[ok], top[ok], low[ok]):
            for z in (13.7, -13.7):
                for o in (-.24, .24):
                    for dx, dz in ((.10, 0), (0, .10)): k = len(P); P += [[x + o - dx, l, z - dz], [x + o + dx, l, z + dz], [x + o + dx, t, z + dz], [x + o - dx, t, z - dz]]; I += [k, k + 1, k + 2, k, k + 2, k + 3]
        X["Body"](np.array(P), np.array(I), X["surface"]("ropes", dict(i=-1, col=[.45, .055, .02], rough=.5, metal=0, at=[], map=False)), nm="ropes")
class BridgeWind(BridgeWater):
    """The road coming apart in a Category 5 hurricane."""
    seconds, lead, haze, wet, exposure, lens = 13, 1.0, .0008, .8, .35, 34
    fog = (.31, .355, .37); sky = [(.21, .25, .265), (.10, .12, .135)]; light = 1.0; sun = (.7, .8, (.85, .95, 1), (.3, 1, .4)); clouds = 1.1; shadows = False; samples = 8
    def wind(s, t): g = 1 + .1 * math.sin(t * 2.1); return np.array([.12, 0, -.99]) * 66 * g
    def scene(s, X):
        BridgeWater.scene(s, X); s.cables(X); s.gale(5200); C = X["C"]; G = [str(g) for g in X["D"]["groups"]]; r = s.rnd; s.events = []; pos = X["pos"]
        for i, g in enumerate(G):
            if i and X["thr"][i] <= 2 and g == "deck":
                y = pos[i, :, 1] + C[i][1]; hit = int(np.argmax(y < 3))
                for q in range(3): s.events.append([X["when"][i] + r.uniform(0, .5), C[i] + r.uniform(-10, 10, 3), r.uniform(6, 11), (.45, .48, .49), .5, r.uniform(1.5, 2.6)])
                if hit:
                    for q in range(7): s.events.append([hit / 24 + r.uniform(0, .5), np.array([C[i][0] + pos[i, hit, 0] + r.uniform(-16, 16), r.uniform(4, 26), C[i][2] + pos[i, hit, 2] + r.uniform(-9, 9)]), r.uniform(9, 20), (.60, .64, .65), .8, r.uniform(1.8, 3.2)])
        s.events.sort(key=lambda e: e[0])
    def frame(s, t, ts, eye, at):
        x, z = s.gx, s.gz; run = t * 15; a = np.exp(-(np.abs(x + 60) + np.abs(z + 60)) / 2600); h = a * (N1(x * .011, (z + run) * .021) * 13 + N2(x * .034, (z + run * 1.3) * .055) * 5 + N1(x * .1, (z + run) * .13) * 1.6); f = np.clip(.30 + h * .055 + N2(x * .01, (z + run) * .02) * .3, 0, 1); s.water.put(np.c_[x, h, z]); s.water.me.attributes["tint"].data.foreach_set("color", np.c_[f, f * .5, f, f * 0 + 1].astype(np.float32).ravel()); s.water.me.attributes["uv"].data.foreach_set("vector", np.c_[x, z + run, x * 0 + t].astype(np.float32).ravel()); s.storm(t, eye, at); s.smoke(ts, eye, at, (4, 0, -32))
    def camera(s, t): k = ease(t / 13); h = s.shake(t, .30); return lerp([-40, 80, 0], [30, 58, -10], k) + h * .7, lerp([-420, 96, 330], [-330, 84, 300], k) + h

class BridgeQuake(BridgeWind):
    """An imagined magnitude 9.5: the road knocks against the towers and falls, from the towers towards the middle."""
    seconds, lead, haze, wet, exposure, lens = 14, 1.0, .00016, 0, .1, 27
    fog = (.56, .66, .76); sky = [(.30, .47, .74), (.11, .24, .50)]; light = .8; sun = (3.6, .012, (1, .93, .82), (.50, .62, .66)); clouds = .5; shadows = True; samples = 12; shadow_size = .3
    def wind(s, t): return None
    def gale(s, n=0): pass
    def scene(s, X):
        BridgeWind.scene(s, X); C = X["C"]; r = s.rnd; tone = (.86, .90, .92)
        for e in s.events: e[3] = tone if e[1][1] < 30 else (.58, .54, .49); e[4] *= .95
        for i, g in enumerate(str(g) for g in X["D"]["groups"]):
            if i and X["thr"][i] <= 2 and g in ("over", "span", "arch", "bent", "north", "post"):
                for q in range(2): s.events.append([X["when"][i] + r.uniform(0, 1.6), C[i] + r.uniform(-12, 12, 3) * [1, .5, 1], r.uniform(9, 18), (.64, .60, .53), .6, r.uniform(2.5, 4.5)])
        s.events.sort(key=lambda e: e[0])
    def frame(s, t, ts, eye, at):
        x, z = s.gx, s.gz; run = t * 5; a = np.exp(-(np.abs(x + 60) + np.abs(z + 60)) / 2600); q = ease(t / 1.5) * (1 - ease((t - 10) / 3)); h = a * (N1(x * .015, (z + run) * .021) * 2.4 + N2(x * .05, (z + run * 1.3) * .055) * 1.2 + N1(x * .16 + t * 1.5, (z + run) * .16) * (.5 + 1.1 * q)); f = np.clip(.10 + h * .06 + N2(x * .01, (z + run) * .02) * .22, 0, 1); s.water.put(np.c_[x, h, z]); s.water.me.attributes["tint"].data.foreach_set("color", np.c_[f, f * .4, f, f * 0 + 1].astype(np.float32).ravel()); s.water.me.attributes["uv"].data.foreach_set("vector", np.c_[x, z + run, x * 0 + t].astype(np.float32).ravel()); s.smoke(ts, eye, at, (1.5, 0, -4))
    def camera(s, t): k = ease(t / 14); q = ease(t / .8) * (1 - ease((t - 9.5) / 3)); h = s.shake(t * 1.4, 1.3 * q); return lerp([-560, 84, 0], [-330, 62, 0], k) + h, lerp([-330, 60, 330], [-150, 48, 350], k) + h * .35

# ---------- the Burj Khalifa ----------
class BurjQuake(Film):
    """An imagined earthquake, far stronger than Dubai expects."""
    seconds, lead, haze, exposure, lens = 15, 1.0, .00018, .05, 30
    near, far, fog = 1, 30000, (.74, .74, .72); sky = [(.46, .58, .76), (.13, .27, .55)]; light = .8; sun = (3.6, .012, (1, .92, .80), (.62, .60, .50)); clouds = .35; dust_light = 1.0; shadow_size = .4
    def key(s, q, P): return {0: "tower", 1: "steel", 2: "earth", 3: "city", 4: "city", 5: "bark", 6: "leaf"}.get(q["i"])
    def earth(s, n, r): return n.ramp(n.math("ADD", n.math("MULTIPLY", n.noise(r, .0035, 6), .5), n.math("MULTIPLY", n.noise(r, .06, 5), .5)), [(.36, (.20, .165, .115)), (.52, (.40, .33, .235)), (.66, (.50, .43, .32))])
    def city(s, n, r, base): x = n.add("ShaderNodeSeparateXYZ", {0: r}); v = n.add("ShaderNodeCombineXYZ", {0: n.math("ADD", x.outputs[0], x.outputs[1]), 1: x.outputs[2]}).outputs[0]; b = n.add("ShaderNodeTexBrick", {"Vector": v, "Color1": (.36, .40, .44, 1), "Color2": (.17, .20, .23, 1), "Mortar": (1, 1, 1, 1), "Scale": 1, "Mortar Size": .55, "Brick Width": 4.4, "Row Height": 3.5}, offset=0); return n.mix(1, base, b.outputs[0], "MULTIPLY")
    def tower(s, n, r, uv):
        b = n.add("ShaderNodeTexBrick", {"Vector": uv, "Color1": (.10, .13, .16, 1), "Color2": (.16, .20, .24, 1), "Mortar": (.66, .67, .66, 1), "Scale": 1, "Mortar Size": .22, "Brick Width": 1.37, "Row Height": 3.25}, offset=0); hole = n.math("GREATER_THAN", n.noise(uv, .06, 1, (1, .45, 1)), .60); few = n.math("GREATER_THAN", n.add("ShaderNodeTexWhiteNoise", {0: n.add("ShaderNodeVectorMath", {0: uv, 1: (1.37, 3.25, 1)}, operation="SNAP").outputs[0]}).outputs[0], .42); s.hurt = n.add("ShaderNodeValue"); k = n.math("MULTIPLY", n.math("MULTIPLY", hole, few), s.hurt.outputs[0]); base = n.mix(k, b.outputs[0], (.010, .010, .012)); return base, n.math("ADD", n.math("ADD", .12, n.math("MULTIPLY", b.outputs[1], .25)), n.math("MULTIPLY", k, .6)), n.math("MULTIPLY", .55, n.math("SUBTRACT", 1, k)), None
    def scene(s, X):
        C = X["C"]; G = [str(g) for g in X["D"]["groups"]]; pos = X["pos"]; r = s.rnd; T = (.72, .65, .55)
        for i, g in enumerate(G):
            if not i or X["thr"][i] > 2: continue
            for q in range(1 if g == "pod" else 3): s.events.append([X["when"][i] + r.uniform(0, .6), C[i] + r.uniform(-7, 7, 3), r.uniform(9, 17), T, .6, r.uniform(2.5, 5)])
            y = pos[i, :, 1] + C[i][1]; hit = int(np.argmax(y < 14)) if g != "pod" else 0
            if hit:
                for q in range(5): s.events.append([hit / 24 + r.uniform(0, .4), np.array([C[i][0] + pos[i, hit, 0] + r.uniform(-12, 12), r.uniform(6, 20), C[i][2] + pos[i, hit, 2] + r.uniform(-12, 12)]), r.uniform(16, 32), T, .75, r.uniform(3, 6)])
        s.events.sort(key=lambda e: e[0]); m = 900; s.pw = r.uniform(.5, 7, m); a = r.uniform(0, 6.283, m); d = r.uniform(18, 40, m); s.pp = np.c_[np.cos(a) * d, r.uniform(40, 560, m), np.sin(a) * d]; s.pv = np.c_[np.cos(a) * r.uniform(2, 9, m), r.uniform(-1, 2, m), np.sin(a) * r.uniform(2, 9, m)]; s.panes = X["Cards"](m, X["soft"]("panes", False), "panes"); s.ps = r.uniform(.6, 1.3, m)
    def frame(s, t, ts, eye, at):
        s.hurt.outputs[0].default_value = ease((ts - .6) / 3.5); g = ts - s.pw; on = (g > 0) & (ts > 0); g = np.maximum(g, 0)[:, None]; p = s.pp + s.pv * (1 - np.exp(-g * .4)) / .4 + np.array([0, -1, 0]) * 38 * (g - (1 - np.exp(-g * .26)) / .26); p[:, 1] = np.maximum(p[:, 1], .4); an = (g[:, 0] * 5 + s.pw * 9); r, u = s.face(eye, at); c = np.cos(an)[:, None]; n = np.sin(an)[:, None]; b = .35 + .65 * np.abs(np.sin(an * 1.7)); s.panes.put(p, (r * c + u * n) * s.ps[:, None], (u * c - r * n) * (1.7 * s.ps * np.abs(np.cos(an * .8)))[:, None], np.c_[np.outer(b, [.80, .86, .92]), on * 1.0]); s.smoke(ts, eye, at, (5, 0, 1))
    def camera(s, t): k = ease(t / 15); q = ease(t / 1.2) * (1 - ease((t - 9) / 3)); h = s.shake(t * 1.4, 1.5 * q); return lerp([0, 625, 0], [0, 145, 0], ease((t - 5.5) / 7)) + h, lerp([190, 175, 500], [150, 85, 430], k) + h * .3
# ---------- the Eiffel Tower, the Tower of Pisa and the Great Pyramid ----------
class Site(Film):
    """An imagined earthquake of magnitude 9.5 in a town. Dust rises where pieces let go and where they land."""
    exposure, lens, light, clouds, dust_light = -.22, 30, .62, .4, .95
    near, far, fog = .5, 20000, (.66, .73, .80); sky = [(.36, .53, .78), (.11, .25, .53)]; sun = (3.6, .012, (1, .93, .82), (.55, .62, .56)); own = ("lattice", "town", "church", "ground", "blocks", "marble")
    keys, tone, low, puff, quiet = {}, (.66, .60, .52), 4, 5, ()
    def key(s, q, P): return s.keys.get(q["i"], "")
    def flat(s, n, r, k=1): x = n.add("ShaderNodeSeparateXYZ", {0: r}); return n.add("ShaderNodeCombineXYZ", {0: n.math("ADD", x.outputs[0], n.math("MULTIPLY", x.outputs[1], k)), 1: x.outputs[2]}).outputs[0]
    def brick(s, n, v, w, h, gap, a, b, c, off=.5): return n.add("ShaderNodeTexBrick", {"Vector": v, "Color1": (*a, 1), "Color2": (*b, 1), "Mortar": (*c, 1), "Scale": 1, "Mortar Size": gap, "Brick Width": w, "Row Height": h}, offset=off)
    def dirty(s, n, base, v, lo, hi, sc): return n.mix(1, base, n.ramp(n.noise(v, sc, 5), [(.3, (lo,) * 3), (.7, (hi,) * 3)]), "MULTIPLY")
    def town(s, n, r, base, roof): b = s.brick(n, s.flat(n, r), 2.8, 3.5, .85, (.10, .12, .14), (.17, .19, .20), (1, 1, 1), 0); return n.mix(roof, n.mix(1, base, b.outputs[0], "MULTIPLY"), base)
    def mat(s, key, n, r, uv, base, a):
        if key == "town": return s.dirty(n, s.town(n, r, base, a), r, .82, 1.1, .05), None, None
        if key == "ground": return s.ground(n, r), None, None
    def scene(s, X):
        C = X["C"]; pos = X["pos"]; r = s.rnd
        for i, g in enumerate(str(g) for g in X["D"]["groups"]):
            if not i or X["thr"][i] > 2 or g in s.quiet: continue
            z = s.puff; s.events.append([X["when"][i] + r.uniform(0, .3), C[i] + r.uniform(-.3, .3, 3) * z, z * r.uniform(.7, 1.3), s.tone, .45, r.uniform(1.5, 3)])
            y = pos[i, :, 1]; v = np.diff(y); hit = int(np.argmax((v[1:] > v[:-1] + .10 * z / 5) & (y[2:] < -s.low))) if y.min() < -s.low else 0
            if hit:
                p = C[i] + pos[i, hit + 1]
                for q in range(s.many): s.events.append([(hit + 1) / 24 + r.uniform(0, .3), p + r.uniform(-1, 1, 3) * [z * 1.3, z * .3, z * 1.3], z * r.uniform(1.1, 2.4), s.tone, .7, r.uniform(2.5, 5.5)])
        s.events.sort(key=lambda e: e[0]); s.more(X)
    many = 3
    def more(s, X): pass
    def frame(s, t, ts, eye, at): s.smoke(ts, eye, at, s.drift)
    drift = (2, 0, -.6)
class EiffelQuake(Site):
    seconds, lead, haze, lens, shadow_size, samples, exposure = 16, 1.0, .00010, 29, .12, 12, .30
    keys = {0: "lattice", 1: "", 2: "", 3: "", 4: "ground", 5: "", 6: "town", 7: "bark", 8: "leaf"}; tone = (.60, .54, .46); puff = 9; low = 12; quiet = ("rail", "kiosk"); drift = (4, 0, -1)
    def mat(s, key, n, r, uv, base, a):
        if key != "lattice": return Site.mat(s, key, n, r, uv, base, a)
        x = n.add("ShaderNodeSeparateXYZ", {0: uv}); w = n.math("MAXIMUM", a, .05); u = n.math("DIVIDE", x.outputs[0], w); y = n.math("FRACT", n.math("DIVIDE", x.outputs[1], w)); d = lambda p: n.math("ABSOLUTE", p); m = n.math("MINIMUM", d(n.math("SUBTRACT", y, u)), d(n.math("SUBTRACT", n.math("ADD", y, u), 1))); e = n.math("MINIMUM", u, n.math("SUBTRACT", 1, u))
        solid = n.math("MAXIMUM", n.math("LESS_THAN", a, .01), n.math("MAXIMUM", n.math("LESS_THAN", m, .10), n.math("LESS_THAN", e, .17))); return s.dirty(n, base, r, .78, 1.15, .12), None, solid
    def ground(s, n, r):
        x = n.add("ShaderNodeSeparateXYZ", {0: r}); ax = n.math("ABSOLUTE", x.outputs[0]); y = x.outputs[1]; lt, gt, mul = (lambda a, b: n.math("LESS_THAN", a, b)), (lambda a, b: n.math("GREATER_THAN", a, b)), (lambda a, b: n.math("MULTIPLY", a, b))
        grit = n.ramp(n.noise(r, .05, 5), [(.3, (.26, .22, .16)), (.7, (.42, .36, .27))]); grass = n.ramp(n.noise(r, .09, 5), [(.3, (.045, .085, .020)), (.7, (.115, .165, .050))]); band = gt(n.math("ABSOLUTE", n.math("SUBTRACT", n.math("FRACT", n.math("DIVIDE", y, 140)), .5)), .09)
        lawn = n.math("MAXIMUM", mul(mul(mul(lt(ax, 43.5), gt(ax, 9)), mul(gt(y, 91), lt(y, 930))), band), mul(mul(gt(ax, 77), lt(ax, 151)), mul(mul(gt(y, -133), lt(y, 70)), gt(n.noise(r, .012, 2), .50)))); park = mul(lt(ax, 152), mul(gt(y, -150), lt(y, 940))); return n.mix(park, (.10, .10, .105), n.mix(lawn, grit, grass))
    def more(s, X):
        m = X["bpy"].data.materials.new("seine"); m.use_nodes = True; n = X["N"](m); r = n.attr("rest").outputs[1]; n.end(n.add("ShaderNodeBsdfPrincipled", {"Base Color": (.045, .065, .045, 1), "Roughness": .14, "Normal": n.bump(n.noise(r, .35, 5), .6, .25)}).outputs[0]); X["Body"](np.array([[-6000, -5.2, 312], [6000, -5.2, 312], [6000, -5.2, 178], [-6000, -5.2, 178.]]), np.array([0, 1, 2, 0, 2, 3]), m, nm="seine")
    def camera(s, t): k = ease(t / 15); q = ease(t / .8) * (1 - ease((t - 9) / 4)); h = s.shake(t * 1.4, .9 * q); return lerp([-6, 170, 0], [6, 106, 0], ease((t - 3.5) / 7)) + h, lerp([236, 58, 430], [190, 40, 372], k) + h * .3
class PisaQuake(Site):
    seconds, lead, haze, shadow_size, samples = 13, 1.0, .00022, .04, 12
    keys = {0: "marble", 1: "", 2: "ground", 3: "church", 4: "town", 5: "bark", 6: "leaf", 7: "leaf", 8: "earth"}; tone = (.80, .75, .66); puff = 2.6; low = 3; many = 3; quiet = ("stall",)
    def earth(s, n, r): return n.ramp(n.noise(r, .0012, 6), [(.35, (.055, .075, .040)), (.65, (.13, .14, .085))])
    def mat(s, key, n, r, uv, base, a):
        if key == "church": b = s.brick(n, s.flat(n, r), 3.0, 8.6, 1.12, (.09, .10, .11), (.14, .14, .14), (1, 1, 1), 0); return s.dirty(n, n.mix(a, n.mix(1, base, b.outputs[0], "MULTIPLY"), base), r, .74, 1.06, .12), None, None
        if key != "marble": return Site.mat(s, key, n, r, uv, base, a)
        b = s.brick(n, uv, 1.3, .6, .012, (1, 1, 1), (.88, .87, .85), (.68, .66, .62)); base = n.mix(1, s.dirty(n, base, r, .74, 1.08, .25), b.outputs[0], "MULTIPLY"); return n.mix(1, base, n.ramp(n.noise(r, 1, 4, (1.2, 1.2, .07)), [(.45, (1, 1, 1)), (.75, (.68, .66, .62))]), "MULTIPLY"), n.bump(n.noise(r, 3, 5), .35, .03), None
    def ground(s, n, r):
        x = n.add("ShaderNodeSeparateXYZ", {0: r}); X, y = x.outputs[0], x.outputs[1]; lt, gt, mul, mx = (lambda a, b: n.math("LESS_THAN", a, b)), (lambda a, b: n.math("GREATER_THAN", a, b)), (lambda a, b: n.math("MULTIPLY", a, b)), (lambda a, b: n.math("MAXIMUM", a, b)); ab = lambda a: n.math("ABSOLUTE", a); d = n.add("ShaderNodeVectorMath", {0: r}, operation="LENGTH").outputs[1]
        grass = n.ramp(n.math("ADD", n.math("MULTIPLY", n.noise(r, .07, 5), .6), n.math("MULTIPLY", n.noise(r, 2.2, 4), .4)), [(.34, (.040, .085, .016)), (.66, (.115, .185, .045))]); pave = s.dirty(n, s.brick(n, r, 1.4, 1.4, .03, (.42, .39, .34), (.35, .33, .29), (.24, .22, .19), 0).outputs[0], r, .8, 1.1, .2)
        way = mx(mx(lt(ab(n.math("ADD", y, 24)), 4.4), lt(d, 13.4)), mx(mul(lt(ab(n.math("SUBTRACT", X, 2)), 2.4), mul(lt(y, 0), gt(y, -24))), mul(lt(ab(n.math("ADD", X, 68)), 56), lt(ab(n.math("SUBTRACT", y, 34)), 24)))); inn = mul(lt(ab(n.math("ADD", X, 70)), 185), mul(gt(y, -96), lt(y, 112))); return n.mix(inn, s.dirty(n, (.15, .145, .13), r, .8, 1.2, .02), n.mix(way, grass, pave))
    drift = (1.6, 0, -.5)
    def camera(s, t): k = ease(t / 12); q = ease(t / .7) * (1 - ease((t - 8) / 3)); h = s.shake(t * 1.4, .16 * q); return lerp([1, 29, 0], [9, 15, 2], ease((t - 3) / 5)) + h, lerp([34, 7, 78], [44, 9, 68], k) + h * .4
class PyramidQuake(Site):
    seconds, lead, haze, shadow_size, samples, exposure = 15, 1.0, .00012, .12, 12, .02
    fog = (.80, .74, .64); sky = [(.50, .60, .74), (.16, .31, .57)]; sun = (4.2, .012, (1, .90, .74), (-.42, .50, .76)); clouds = .25; dust_light = 1.05
    keys = {0: "", 1: "blocks", 2: "", 3: "ground", 4: "blocks", 5: "", 6: "town"}; tone = (.70, .58, .42); puff = 3.4; low = 2.5; many = 2; quiet = ("stall", "bus")
    def mat(s, key, n, r, uv, base, a):
        if key != "blocks": return Site.mat(s, key, n, r, uv, base, a)
        b = s.brick(n, s.flat(n, r), 2.0, 138.5 / 104, .05, (1.08, 1.06, 1.02), (.74, .72, .70), (.34, .32, .30)); base = n.mix(1, s.dirty(n, s.dirty(n, base, r, .74, 1.12, .03), r, .78, 1.12, .9), b.outputs[0], "MULTIPLY"); return base, n.bump(n.noise(r, 1.3, 6), .7, .16), None
    def ground(s, n, r):
        x = n.add("ShaderNodeSeparateXYZ", {0: r}); y = n.math("ADD", x.outputs[1], 157); y = n.math("SUBTRACT", y, n.math("MULTIPLY", 9, n.math("SINE", n.math("MULTIPLY", x.outputs[0], .006)))); road = n.math("MULTIPLY", n.math("LESS_THAN", n.math("ABSOLUTE", y), 4.8), n.math("GREATER_THAN", x.outputs[0], -420)); return n.mix(road, s.dirty(n, n.ramp(n.noise(r, .02, 6), [(.3, (.42, .29, .155)), (.7, (.62, .44, .25))]), r, .86, 1.08, .5), (.13, .125, .12))
    drift = (2.2, 0, -.8)
    def camera(s, t): k = ease(t / 14); q = ease(t / .8) * (1 - ease((t - 10) / 3)); h = s.shake(t * 1.4, .45 * q); return lerp([4, 80, 0], [22, 66, 10], ease((t - 4) / 7)) + h, lerp([168, 30, 206], [178, 20, 184], k) + h * .4
house_wind, house_quake, house_water = HouseWind(), HouseQuake(), HouseWater()
bridge_water, bridge_wind, bridge_quake, burj_quake = BridgeWater(), BridgeWind(), BridgeQuake(), BurjQuake()
eiffel_quake, pisa_quake, pyramid_quake = EiffelQuake(), PisaQuake(), PyramidQuake()
