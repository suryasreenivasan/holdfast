"""blender -b --factory-startup --python dev/blender/sim.py -- house wind|quake|water
Lets a building come apart with Blender's rigid bodies and saves how every piece moves, for the page (data/<name>-<mode>.bin) and for the films."""
import gzip, json, math, pathlib, re, sys, time
import bpy, numpy as np
from mathutils import Matrix, Quaternion, Vector
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent.parent; OUT = HERE.parent / "out"; sys.path.insert(0, str(HERE))
name, mode = sys.argv[sys.argv.index("--") + 1:][:2]; T0 = time.time(); rnd = np.random.default_rng(5)
import plans
D = np.load(OUT / f"scene-{name}.npz"); info = json.loads(str(D["info"])); C = D["pieces"]; G = [str(g) for g in D["groups"]]; n = len(C)
plan = getattr(plans, f"{name}_{mode}"); FPS, KEEP, SECS = 24, plans.KEEP, plan.seconds
B = lambda v: Vector((v[0], -v[2], v[1]))                                       # the page has y up, Blender has z up

# ---------- one box per piece, turned the way the piece lies ----------
pts, thin = [[] for _ in range(n)], [[] for _ in range(n)]; SHEET = dict(plan.sheets)
for q in info:
    k = f"m{q['i']}_"
    if k + "iP" in D:                                                           # the same panel many times over
        for m, i in zip(D[k + "inst"], D[k + "iP"].astype(int)):
            if i: pts[i].append(D[k + "p"][::7] @ m[:3, :3] + m[3, :3])
        continue
    if k + "aP" not in D or q["key"] == "hip": continue
    P, a = D[k + "p"], D[k + "aP"][:, 0].astype(int)
    for i in np.unique(a):
        if i: pts[i].append(P[a == i]); (thin[i].append(P[a == i]) if q["key"] in SHEET.get(re.match(r"[a-z]+", G[i])[0], ()) else 0)   # studs and rafters stick out, so only the sheets collide
def box(P):
    P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(float); lo, hi = P.min(0), P.max(0); best = None; w, V = np.linalg.eigh(np.cov((P - P.mean(0)).T) + np.eye(3) * 1e-9)
    N = V[:, 0] if w[0] < w[1] * .35 else np.eye(3)[np.argmin(hi - lo)]; N = np.where(np.abs(N) < .05, 0, N); N /= np.linalg.norm(N)
    a = np.cross([0, 0, 1] if abs(N[2]) < .9 else [0, 1, 0], N); a /= np.linalg.norm(a); b = np.cross(N, a)
    for t in np.linspace(0, math.pi / 2, 12, endpoint=False) if w[1] > 1e-6 else [0]:
        x, y = a * math.cos(t) + b * math.sin(t), b * math.cos(t) - a * math.sin(t); M = np.stack([x, y, N], 1); Q = P @ M; l, h = Q.min(0), Q.max(0); s = h - l
        if best is None or s[0] * s[1] < best[0] * .995: best = (s[0] * s[1], M, (l + h) / 2 @ M.T, s)
    return best[1:]
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = int(SECS * FPS) + 1; bpy.ops.rigidbody.world_add(); W = sc.rigidbody_world; W.substeps_per_frame = 8; W.solver_iterations = 12; W.point_cache.frame_end = sc.frame_end; W.time_scale = 1; W.use_split_impulse = True
cube = bpy.data.meshes.new("c"); v = [(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]; cube.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
act = bpy.data.collections.new("bodies"); sc.collection.children.link(act); W.collection = act
def body(loc, M, size, mass=None, friction=.75, active=True):
    me = cube.copy(); me.transform(Matrix.Diagonal((*size, 1))); o = bpy.data.objects.new("b", me); o.matrix_world = Matrix.Translation(loc) @ M.to_4x4(); act.objects.link(o)
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): pass
    r = o.rigid_body
    if r is None: bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.rigidbody.object_add(type="ACTIVE" if active else "PASSIVE"); r = o.rigid_body; o.select_set(False)
    r.type = "ACTIVE" if active else "PASSIVE"; r.collision_shape = "BOX"; r.friction = friction; r.restitution = .08; r.use_margin = True; r.collision_margin = .004 * plan.scale
    if mass: r.mass = mass
    return o
def curves(o): a = o.animation_data; return a.action.layers[0].strips[0].channelbag(a.action_slot).fcurves
# Blender adds up the push of wind and water on a piece while it is still held, and lets it all out in the frame the piece is freed. Being very heavy in that one frame makes it harmless; the weight then returns to normal in six frames, since a sudden change makes pieces jump.
obj, rest, thr, when = [None] * n, [None] * n, np.full(n, 9, np.float32), np.zeros(n)
for i in range(1, n):
    if not pts[i]: continue
    M, c, s = box(np.concatenate(thin[i] or pts[i])); t, d = plan.when(G[i], C[i], c, rnd); thr[i] = t
    if t > 2 and not plan.solid: continue
    s = np.maximum(s * [plan.fit, plan.fit, .8], .03 * plan.scale); m, damp, spin = plan.mass(G[i], s); o = body(Vector(c), Matrix(M.tolist()), s, m, plan.grip(G[i])); r = o.rigid_body; r.linear_damping = damp; r.angular_damping = spin
    obj[i] = o; rest[i] = (o.matrix_world.copy(), B(C[i])); when[i] = d; r.kinematic = True
    if t <= 2: f = max(2, int(round(2 + d * FPS))); r.keyframe_insert("kinematic", frame=1); r.kinematic = False; r.keyframe_insert("kinematic", frame=f); r.kinematic = True; when[i] = (f - 2) / FPS; [(setattr(r, "mass", m * 100 ** (1 - q / 6)), r.keyframe_insert("mass", frame=1 if q == 0 else f + q)) for q in range(7)]; [setattr(k, "interpolation", "CONSTANT") for c in curves(o) for k in c.keyframe_points]
I3 = Matrix.Identity(3)
for loc, size, turn in plan.solids: body(Vector(loc), Matrix.Rotation(turn, 3, "Z"), size, active=False, friction=.85)
fields = plan.fields(bpy, sc, FPS)
order = [i for i in range(1, n) if obj[i] and thr[i] <= 2]; print(f"{len(order)} pieces, set up in {time.time()-T0:.0f}s", flush=True)

# ---------- run ----------
F = sc.frame_end; pos = np.zeros((n, F, 3)); rot = np.zeros((n, F, 4)); rot[:, :, 3] = 1
for f in range(1, F + 1):
    g = plan.gravity(f / FPS); sc.gravity = (g[0], g[1], g[2]); sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for i in order:
        w = obj[i].evaluated_get(dg).matrix_world; m0, c = rest[i]; q = (w.to_quaternion() @ m0.to_quaternion().inverted()).normalized(); d = w.translation + q.to_matrix() @ (c - m0.translation) - c
        pos[i, f - 1] = (d.x, d.z, -d.y); rot[i, f - 1] = (q.x, q.z, -q.y, q.w)
    if f > 1: fast = max(fast, max(np.linalg.norm(pos[i, f - 1] - pos[i, f - 2]) for i in order) * FPS) if f > 2 else 0
    if f % 60 == 0: print(f"frame {f}/{F} after {time.time()-T0:.0f}s", flush=True)
for i in order:                                                                 # a jammed piece can shake on the spot: let it rest
    v = np.diff(pos[i], axis=0) / plan.scale; back = ((v[1:] * v[:-1]).sum(1) < -.04).nonzero()[0]; rows = [f for f in back if ((back >= f) & (back < f + 8)).sum() >= 3]
    if rows: pos[i, rows[0]:] = pos[i, rows[0]]; rot[i, rows[0]:] = rot[i, rows[0]]
np.savez_compressed(OUT / f"move-{name}-{mode}.npz", pos=pos.astype(np.float32), rot=rot.astype(np.float32), thr=thr, when=when.astype(np.float32), fps=FPS)

# ---------- for the page: each piece's own path from the moment it lets go ----------
step = FPS // KEEP; K = F // step; unit = plan.unit; Q = np.zeros((n, 7, K), np.int16); Q[:, 6] = 30000
for i in order:
    s = int(round(when[i] * FPS)); p = pos[i, s:][::step][:K]; r = rot[i, s:][::step][:K].copy()
    for f in range(1, len(r)):
        if r[f] @ r[f - 1] < 0: r[f] = -r[f]
    p = p - p[0]; q = np.concatenate([np.clip(np.round(p / unit), -32000, 32000), np.round(r * 30000)], 1); q = np.concatenate([q, np.repeat(q[-1:], K - len(q), 0)]); Q[i] = q.T
delta = np.diff(Q.astype(np.int32), axis=2, prepend=0).astype(np.int16); raw = np.array([n, K, KEEP, round(unit * 1e5)], np.uint32).tobytes() + thr.astype(np.float32).tobytes() + when.astype(np.float32).tobytes() + delta.tobytes()
(ROOT / "data").mkdir(exist_ok=True); z = gzip.compress(raw, 9, mtime=0); (ROOT / "data" / f"{name}-{mode}.bin").write_bytes(z)
end = pos[order, -1]; far = np.linalg.norm(end[:, [0, 2]], axis=1); late = np.linalg.norm(pos[order, -1] - pos[order, -13], axis=1); print(f"DONE {name}-{mode} {len(z)//1024} KB, {time.time()-T0:.0f}s; moved: median {np.median(far):.1f} m, most {far.max():.0f} m; highest {(pos[order, :, 1].max()):.1f} m up; top speed {fast:.0f} m/s; still moving at the end: {(late>.3).sum()}; under the ground: {(end[:,1]+C[order,1]<-.6*plan.scale).sum()}", flush=True)
