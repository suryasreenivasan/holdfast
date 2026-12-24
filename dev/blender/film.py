"""blender -b --factory-startup --python dev/blender/film.py -- house-wind [first last step] : renders a film of the simulated damage to dev/out/film-<name>/."""
import json, math, pathlib, sys, time
import bpy, numpy as np, warnings; warnings.simplefilter("ignore")
from mathutils import Vector
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parent / "out"; sys.path.insert(0, str(HERE)); T0 = time.time()
A = sys.argv[sys.argv.index("--") + 1:]; film = A[0]; name, mode = film.split("-"); import films; F = getattr(films, film.replace("-", "_")); FPS = 24; W, H = 1280, 720
D = np.load(OUT / f"scene-{name}.npz"); info = json.loads(str(D["info"])); MV = np.load(OUT / f"move-{name}-{mode}.npz"); C = D["pieces"].astype(np.float32); rnd = np.random.default_rng(3)
up = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)                 # y up in the page, z up in Blender
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 93; sc.eevee.taa_render_samples = F.samples; sc.eevee.use_raytracing = F.rays; sc.view_settings.look = F.look; sc.view_settings.exposure = F.exposure; sc.render.use_persistent_data = True

# ---------- materials ----------
class N:
    """A small helper for building node materials."""
    def __init__(s, m): s.t = m.node_tree; s.t.nodes.clear()
    def add(s, kind, inp={}, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in inp.items():
            if hasattr(v, "links"): s.t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    def math(s, op, a, b=0): return s.add("ShaderNodeMath", {0: a, 1: b}, operation=op).outputs[0]
    def mix(s, f, a, b, mode="MIX"): n = s.add("ShaderNodeMix", {0: f}, data_type="RGBA", blend_type=mode); [s.t.links.new(v, n.inputs[i]) if hasattr(v, "links") else setattr(n.inputs[i], "default_value", (*v[:3], 1)) for i, v in ((6, a), (7, b))]; return n.outputs[2]
    def attr(s, k): return s.add("ShaderNodeAttribute", attribute_name=k)
    def noise(s, v, scale, detail=3, stretch=None):
        if stretch: v = s.add("ShaderNodeMapping", {0: v, 3: stretch}).outputs[0]
        return s.add("ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail}).outputs[0]
    def ramp(s, f, stops): n = s.add("ShaderNodeValToRGB", {0: f}); e = n.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1); [setattr(e.new(p), "color", (*c, 1)) for p, c in stops[1:-1]]; return n.outputs[0]
    def bump(s, h, strength, dist=.02): return s.add("ShaderNodeBump", {"Height": h, "Strength": strength, "Distance": dist}).outputs[0]
    def end(s, shader, alpha=None):
        """Everything fades into the haze with distance."""
        d = s.add("ShaderNodeCameraData").outputs[1]; k = s.math("SUBTRACT", 1, s.math("EXPONENT", s.math("MULTIPLY", d, -F.haze))); fog = s.add("ShaderNodeEmission", {0: (*F.fog, 1), 1: 1}); o = s.add("ShaderNodeMixShader", {0: k, 1: shader, 2: fog.outputs[0]}).outputs[0]
        if alpha is not None: o = s.add("ShaderNodeMixShader", {0: alpha, 1: s.add("ShaderNodeBsdfTransparent").outputs[0], 2: o}).outputs[0]
        s.t.links.new(o, s.add("ShaderNodeOutputMaterial").inputs[0])
def surface(key, q):
    m = bpy.data.materials.new(key or "plain"); m.use_nodes = True; n = N(m); r = n.attr("rest").outputs[1]; uv = n.attr("uv").outputs[1]; c, rough, bump, metal, hole = (*q["col"],), q["rough"], None, q["metal"], None; tint = "tint" in q["at"] and not q["map"]
    base = n.attr("tint").outputs[0] if tint else (*c, 1); big = n.noise(r, .35); fine = n.noise(r, 6, 4); shade = lambda b, lo, hi, f: n.mix(1, b, n.ramp(f, [(.3, (lo,) * 3), (.7, (hi,) * 3)]), "MULTIPLY")
    z = n.add("ShaderNodeSeparateXYZ", {0: r}).outputs[2]
    if key == "siding" or key == "far": lap = n.math("FRACT", n.math("DIVIDE", z, .15)); base = shade(shade(base, .82, 1.06, big), .9, 1.04, n.noise(r, 3, 4, (1, 1, 14))); base = n.mix(n.math("LESS_THAN", lap, .09), base, (.10, .12, .13)); bump = n.bump(lap, .8, .015)
    elif key == "roof": b = n.add("ShaderNodeTexBrick", {"Vector": uv, "Color1": (.035, .036, .040, 1), "Color2": (.085, .083, .082, 1), "Mortar": (.012, .012, .013, 1), "Scale": 1, "Mortar Size": .006, "Brick Width": .30, "Row Height": .145}, offset=.5); base = shade(b.outputs[0], .7, 1.25, n.noise(uv, 55, 2)); bump = n.bump(n.math("ADD", n.math("MULTIPLY", b.outputs[1], -1), n.math("MULTIPLY", n.noise(uv, 90, 2), .25)), .7, .012)
    elif key == "brick": x = n.add("ShaderNodeSeparateXYZ", {0: r}); v = n.add("ShaderNodeCombineXYZ", {0: n.math("ADD", x.outputs[0], x.outputs[1]), 1: x.outputs[2]}).outputs[0]; b = n.add("ShaderNodeTexBrick", {"Vector": v, "Color1": (.30, .085, .05, 1), "Color2": (.20, .06, .04, 1), "Mortar": (.36, .33, .29, 1), "Scale": 1, "Mortar Size": .009, "Brick Width": .21, "Row Height": .072}); base = shade(b.outputs[0], .75, 1.15, fine); bump = n.bump(b.outputs[1], -.6, .01)
    elif key in ("osb", "deck"): base = n.ramp(n.add("ShaderNodeTexVoronoi", {"Vector": n.add("ShaderNodeMapping", {0: r, 3: (1, 1, 2.2)}).outputs[0], "Scale": 13}).outputs[1], [(.1, (.30, .16, .055)), (.5, (.50, .29, .11)), (.9, (.62, .39, .17))]); bump = n.bump(fine, .3)
    elif key in ("lumber", "fence"): g = n.noise(r, 5, 4, (6, 6, .7) if key == "fence" else (3, 3, 3)); base = shade(shade(base, .62, 1.2, g), .75, 1.15, big); bump = n.bump(g, .35)
    elif key == "batt": base = shade(base, .7, 1.1, fine); bump = n.bump(fine, 1, .05)
    elif key == "lawn": base = n.ramp(n.math("ADD", n.math("MULTIPLY", n.noise(r, .22, 4), .5), n.math("MULTIPLY", n.noise(r, 3.5, 5), .5)), [(.34, (.030, .055, .012)), (.52, (.062, .105, .022)), (.68, (.13, .155, .045))]); bump = n.bump(n.noise(r, 28, 3), .9, .08); rough = 1
    elif key in ("bark",): g = n.noise(r, 5, 4, (5, 5, .8)); base = shade(base, .5, 1.3, g); bump = n.bump(g, .8, .05)
    elif key == "steel": base = shade(shade(base, .72, 1.12, n.noise(r, .06, 4)), .85, 1.08, n.noise(r, .9, 3))
    elif key == "earth": base = F.earth(n, r); rough = 1; bump = n.bump(n.noise(r, .05, 6), .6, 4)
    elif key == "tower": base, rough, metal, bump = F.tower(n, r, uv)
    elif key == "city": base = F.city(n, r, base)
    elif key in F.own: base, bump, hole = F.mat(key, n, r, uv, base, n.attr("tint").outputs[3])
    elif not metal: base = shade(shade(base, .80, 1.08, big), .92, 1.05, fine)
    if q["map"]:
        t = n.add("ShaderNodeTexImage", {0: uv}, image=bpy.data.images.load(str(OUT / f"leaf-{name}-{q['i']}.png"))); lit = n.attr("tint"); nr = n.add("ShaderNodeVectorMath", {0: lit.outputs[1], 1: (2, 2, 2), 2: (-1, -1, -1)}, operation="MULTIPLY_ADD").outputs[0]; s = n.add("ShaderNodeSeparateXYZ", {0: nr}); nr = n.add("ShaderNodeCombineXYZ", {0: s.outputs[0], 1: n.math("MULTIPLY", s.outputs[2], -1), 2: s.outputs[1]}).outputs[0]
        k = n.math("ADD", .5, n.math("MULTIPLY", lit.outputs[3], .8)); g = n.mix(1, n.mix(1, t.outputs[0], n.add("ShaderNodeCombineColor", {0: k, 1: k, 2: k}).outputs[0], "MULTIPLY"), (.9, .95, .8), "MULTIPLY"); b = n.add("ShaderNodeAddShader", {0: n.add("ShaderNodeBsdfDiffuse", {0: g, 2: nr}).outputs[0], 1: n.add("ShaderNodeBsdfTranslucent", {0: n.mix(1, g, (.35, .45, .15), "MULTIPLY")}).outputs[0]}); n.end(b.outputs[0], n.math("GREATER_THAN", t.outputs[1], .42)); m.surface_render_method = "DITHERED"; return m
    if key == "glass": base, rough, metal = (.012, .018, .022, 1), .04, 0
    wet = F.wet if key not in ("glass", "batt") else 0; base = n.mix(1, base, (1 - .42 * wet,) * 3, "MULTIPLY"); inp = {"Base Color": base, "Roughness": rough if hasattr(rough, "links") else rough * (1 - .55 * wet), "Metallic": metal}
    if key not in ("glass", "tower", "city") and not metal: inp["Specular IOR Level"] = 0       # few samples a frame: faint reflections would only show as white dots
    if bump is not None: inp["Normal"] = bump
    n.end(n.add("ShaderNodeBsdfPrincipled", inp).outputs[0], hole)
    if hole is not None: m.surface_render_method = "DITHERED"
    return m

# ---------- the model ----------
class Body:
    def __init__(s, P, I, mat, uv=None, tint=None, piece=None, root=None, nm="b"):
        s.P = P.astype(np.float32); s.T = I.reshape(-1, 3); s.piece = piece; s.root = root; s.me = bpy.data.meshes.new(nm); T = I.reshape(-1, 3); T = T[(P[T[:, 0]] != P[T[:, 1]]).any(1) & (P[T[:, 1]] != P[T[:, 2]]).any(1) & (P[T[:, 0]] != P[T[:, 2]]).any(1)]
        s.me.vertices.add(len(P)); s.me.vertices.foreach_set("co", up(s.P).ravel()); s.me.loops.add(T.size); s.me.loops.foreach_set("vertex_index", T.ravel().astype(np.int32)); s.me.polygons.add(len(T)); s.me.polygons.foreach_set("loop_start", np.arange(0, T.size, 3, dtype=np.int32)); s.me.update(calc_edges=True); s.me.shade_smooth()
        for k, w, v in (("rest", "FLOAT_VECTOR", up(s.P)), ("uv", "FLOAT_VECTOR", None if uv is None else np.c_[uv, np.zeros(len(uv))]), ("tint", "FLOAT_COLOR", tint)):
            if v is not None: a = s.me.attributes.new(k, w, "POINT"); a.data.foreach_set("color" if w == "FLOAT_COLOR" else "vector", v.astype(np.float32).ravel())
        s.me.materials.append(mat); s.o = bpy.data.objects.new(nm, s.me); col.objects.link(s.o); s.moved = False
    def put(s, P): s.me.vertices.foreach_set("co", up(P).astype(np.float32).ravel()); s.me.update()
def turn(q, v): u = q[:, :3]; return v + 2 * np.cross(u, np.cross(u, v) + q[:, 3:] * v)
bodies = []
for q in info:
    k = f"m{q['i']}_"; key = F.key(q, D[k + "p"])
    if key is None: continue
    P, I = D[k + "p"], D[k + "i"]; g = lambda a: D[k + a] if k + a in D else None; ap = g("aP"); ap = None if ap is None else ap[:, 0].astype(int); t, uv = g("tint"), g("uv")
    if q["inst"]:
        M = D[k + "inst"]; c = len(M); P = np.concatenate([P @ m[:3, :3] + m[3, :3] for m in M]); I = np.concatenate([I + i * len(D[k + "p"]) for i in range(c)]); uv = np.tile(uv, (c, 1)); t = None if t is None else np.tile(t, (c, 1)); ap = np.repeat(D[k + "iP"].astype(int), len(D[k + "p"])) if k + "iP" in D else None
    P, I = F.trim(key, P, I); bodies.append(Body(P, I, surface(key, q), uv, t, ap if ap is not None and ap.any() else None, g("aRoot") if key in ("bark", "leaf") else None, key))
pos, rot, when, thr = MV["pos"], MV["rot"], MV["when"], MV["thr"]

# ---------- rain, dust, water ----------
def sprite():
    s = 128; y, x = np.mgrid[-1:1:s * 1j, -1:1:s * 1j]; r = np.hypot(x, y); v = sum(np.kron(rnd.random((2 ** i * 4, 2 ** i * 4)), np.ones((s // (2 ** i * 4),) * 2)) / 2 ** i for i in range(4)); b = v.copy()
    for _ in range(5): b = (b + np.roll(b, 1, 0) + np.roll(b, 1, 1) + np.roll(b, -1, 0) + np.roll(b, -1, 1)) / 5
    a = np.clip(1.15 - r + (b - b.mean()) * 1.3, 0, 1) * np.clip((1 - r) * 3, 0, 1); im = bpy.data.images.new("puff", s, s, alpha=True, float_buffer=True); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(np.dstack([a, a, a, np.ones_like(a)]).astype(np.float32).ravel()); return im
def soft(nm, tex=True, emit=1.0):
    m = bpy.data.materials.new(nm); m.use_nodes = True; n = N(m); c = n.attr("tint"); a = c.outputs[3]
    if tex: a = n.math("MULTIPLY", a, n.add("ShaderNodeTexImage", {0: n.attr("uv").outputs[1]}, image=PUFF).outputs[0])
    e = n.add("ShaderNodeEmission", {0: c.outputs[0], 1: emit}); o = n.add("ShaderNodeMixShader", {0: a, 1: n.add("ShaderNodeBsdfTransparent").outputs[0], 2: e.outputs[0]}); n.t.links.new(o.outputs[0], n.add("ShaderNodeOutputMaterial").inputs[0]); m.surface_render_method = "BLENDED"; return m
PUFF = sprite()
class Cards:
    """Many small pictures that always face the camera."""
    def __init__(s, n, mat, nm): I = (np.arange(n)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])).ravel(); s.n = n; s.b = Body(np.random.default_rng(1).random((n * 4, 3)), I, mat, np.tile([[0, 0], [1, 0], [1, 1], [0, 1]], (n, 1)), np.zeros((n * 4, 4)), nm=nm); s.b.o.visible_shadow = False
    def put(s, c, a, b, rgba):
        """c: middles, a and b: half sides, rgba: colour and strength."""
        s.b.put(np.stack([c - a - b, c + a - b, c + a + b, c - a + b], 1).reshape(-1, 3)); s.b.me.attributes["tint"].data.foreach_set("color", np.repeat(rgba, 4, 0).astype(np.float32).ravel())

# ---------- sky and light ----------
w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; n = N(w); g = n.add("ShaderNodeTexCoord").outputs[0]; z = n.add("ShaderNodeSeparateXYZ", {0: g}).outputs[2]; f = n.math("ADD", z, n.math("MULTIPLY", n.math("SUBTRACT", n.noise(g, 2.2, 6, (1, 1, 3.5)), .5), F.clouds)); c = n.ramp(f, [(0, F.fog), (.08, F.fog), (.30, F.sky[0]), (.75, F.sky[1])]); n.t.links.new(n.add("ShaderNodeBackground", {0: c, 1: F.light}).outputs[0], n.add("ShaderNodeOutputWorld").inputs[0])
L = bpy.data.lights.new("sun", "SUN"); L.energy, L.angle, L.color = F.sun[0], F.sun[1], F.sun[2]; lo = bpy.data.objects.new("sun", L); lo.rotation_euler = Vector(up(np.array(F.sun[3], float))).to_track_quat("Z", "Y").to_euler(); col.objects.link(lo); L.use_shadow_jitter = False; L.use_shadow = F.shadows; L.shadow_maximum_resolution = F.shadow_size; w.use_sun_shadow = False; sc.eevee.shadow_step_count = 2; sc.eevee.shadow_ray_count = 1; sc.eevee.shadow_resolution_scale = .6
cam = bpy.data.cameras.new("cam"); cam.lens = F.lens; cam.clip_end = F.far; cam.clip_start = F.near; co = bpy.data.objects.new("cam", cam); col.objects.link(co); sc.camera = co
F.setup(dict(Body=Body, Cards=Cards, N=N, soft=soft, bpy=bpy, C=C, D=D, when=when, thr=thr, pos=pos, bodies=bodies, turn=turn, rnd=rnd, surface=surface, col=col, up=up))
print(f"scene ready after {time.time()-T0:.0f}s, {sum(len(b.P) for b in bodies)} corners", flush=True)

# ---------- render ----------
a, b, st = (int(v) for v in (A[1:4] if len(A) > 3 else (0, F.seconds * FPS, 1))); d = OUT / f"film-{film}-{W}"; d.mkdir(exist_ok=True); moved = False
for i in sorted(range(a, b, st), key=lambda i: (i % 48 != 24, i)):                  # a few frames from all over the film first, to see early if something is wrong
    file = d / f"{i:04d}.jpg"
    if file.exists() and len(A) < 4: continue
    t0 = time.time(); t = i / FPS; s = min(len(pos[0]) - 1, max(0, (t - F.lead) * FPS)); j = int(s); wind = F.wind(t)
    if s > 0 or moved:                                                          # frames are not drawn in order, so pieces may have to go back
        moved = s > 0
        for o in bodies:
            if o.piece is not None: p = o.piece; o.put(turn(rot[p, j], o.P - C[p]) + C[p] + pos[p, j])
    if wind is not None:
        for o in bodies:
            if o.root is not None:
                R, P = o.root, o.P; h = np.maximum(P[:, 1] - R[:, 1], 0) / R[:, 3]; sp = np.linalg.norm(wind); ph = R[:, 0] * .7 + R[:, 2] * .9; gu = .72 + .28 * np.sin(t * 2.6 + ph) + .18 * np.sin(t * 6.1 + ph * 2.3); bend = min(sp * sp * .00052, .55) * gu * h * h * R[:, 3]; Q = P + (wind / max(sp, .1)) * bend[:, None]; Q[:, 1] -= bend * bend * .42 / R[:, 3]
                if o.o.name.startswith("leaf"): k = min(.02 + sp * .004, .2) * .5 * h; Q[:, 0] += np.sin(t * 19 + P[:, 0] * 7 + P[:, 1] * 3) * k; Q[:, 1] += np.sin(t * 23 + P[:, 2] * 6) * k; Q[:, 2] += np.cos(t * 17 + P[:, 2] * 7) * k
                o.put(Q)
    at, eye = F.camera(t); at, eye = up(np.array(at, float)), up(np.array(eye, float)); co.location = eye; co.rotation_euler = Vector(at - eye).to_track_quat("-Z", "Y").to_euler(); F.frame(t, max(0, t - F.lead), np.array([eye[0], eye[2], -eye[1]]), np.array([at[0], at[2], -at[1]]))
    t1 = time.time(); sc.render.filepath = str(file); bpy.ops.render.render(write_still=True); t2 = time.time()
    if i % 24 == 0 or len(A) > 3: print(f"frame {i} of {b} after {t2-T0:.0f}s, {t2-t1:.1f}s to draw, {t1-t0:.1f}s to move", flush=True)
print("FILM DONE", film, f"{time.time()-T0:.0f}s", flush=True)
