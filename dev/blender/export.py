"""python dev/blender/export.py house|bridge|burj : takes the models out of the page and saves them in dev/out/scene-<name>.npz for Blender."""
import base64, json, pathlib, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent)); from edge import Page
name = sys.argv[1]; out = pathlib.Path(__file__).resolve().parent.parent / "out"; out.mkdir(exist_ok=True)
JS = """(()=>{const h=holdfast,L=window.OUTM=[],bad=/Instanced/;h.world.scene.updateMatrixWorld(true);h.S.root.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||!o.geometry.index||o.userData.u||o.material.isShaderMaterial)return;let v=true;for(let q=o;q&&q!==h.S.root;q=q.parent)if(!q.visible&&!o.userData.key&&!o.userData.inside)v=false;if(!v||(o.isInstancedMesh&&!o.instanceMatrix))return;L.push(o)});
return JSON.stringify(L.map((o,i)=>({i,key:o.userData.key||'',col:o.material.color?.toArray(),rough:o.material.roughness,metal:o.material.metalness,alpha:o.material.opacity,map:!!o.material.map,leafy:!!o.userData.leafy,inst:o.isInstancedMesh?o.count:0,hid:!o.visible||!o.parent.visible,at:Object.keys(o.geometry.attributes)})))})()"""
GET = """(i=>{const o=OUTM[i],g=o.geometry,b=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let k=0;k<u.length;k+=32768)s+=String.fromCharCode.apply(null,u.subarray(k,k+32768));return btoa(s)};const r={m:o.matrixWorld.toArray(),index:b(new Uint32Array(g.index.array))};for(const k of ['position','normal','uv','tint','aP','aRoot'])if(g.attributes[k])r[k]=b(new Float32Array(g.attributes[k].array));if(o.isInstancedMesh)r.inst=b(new Float32Array(o.instanceMatrix.array.slice(0,o.count*16)));return r})"""
with Page(f"index.html#{name}", size=(800, 500), limit=100) as p:
    p.wait("document.body.dataset.ready", 60); p.js("holdfast.setKind('clear');holdfast.hold(3)"); info = json.loads(p.js(JS)); d = {}
    f = lambda s, t=np.float32: np.frombuffer(base64.b64decode(s), t)
    for q in info:
        r = p.js(f"{GET}({q['i']})"); m = np.array(r["m"]).reshape(4, 4).T; P = f(r["position"]).reshape(-1, 3); N = f(r["normal"]).reshape(-1, 3); k = f"m{q['i']}_"
        d[k + "p"] = (P @ m[:3, :3].T + m[:3, 3]).astype(np.float32); d[k + "n"] = (N @ m[:3, :3].T).astype(np.float32); d[k + "i"] = f(r["index"], np.uint32)
        if "inst" in r and "aP" in r: d[k + "iP"] = f(r.pop("aP"))
        for a, w in (("uv", 2), ("tint", 4), ("aP", 1), ("aRoot", 4)):
            if a in r: v = f(r[a]); d[k + a] = v.reshape(-1, len(v) // len(P))
        if "inst" in r: d[k + "inst"] = f(r["inst"]).reshape(-1, 4, 4)
    if p.js("!!holdfast.S.wreck"): d["pieces"] = np.array(p.js("holdfast.S.wreck.p.map(q=>q.c)"), np.float32); d["groups"] = np.array(p.js("holdfast.S.wreck.p.map(q=>q.g)"))
    for q in info:                                                              # the leaf pictures, which the page draws itself
        if q["map"]: f2 = out / f"leaf-{name}-{q['i']}.png"; f2.write_bytes(base64.b64decode(p.js(f"OUTM[{q['i']}].material.map.image.toDataURL('image/png').split(',')[1]")))
    d["info"] = np.array(json.dumps(info)); np.savez_compressed(out / f"scene-{name}.npz", **d); print(name, len(info), "meshes", sum(len(d[k]) for k in d if k.endswith("_p")), "corners", [l for l in p.logs if "error" in l][:2])
