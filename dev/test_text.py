"""python dev/test_text.py : checks the files without a browser (words, sources, links, credits)."""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent; bad = 0
def ok(name, good, what=""):
    global bad; bad += not good; print(("ok    " if good else "FAIL  ") + name + (f"  ({what})" if what and not good else ""))
rd = lambda p: (R / p).read_text(encoding="utf8"); F, H, M = rd("js/features.js"), rd("index.html"), rd("README.md")
src = dict(re.findall(r"^  (\w+): \['[^\n]*?'(https://[^']+)'\],$", F, re.M)); used = set(re.findall(r"'(\w+)'", " ".join(re.findall(r"src: \[([^\]]+)\]", F)) + re.search(r"export const EXTRA = (.*);", F)[1]))
ok("every source used in an explanation is listed", used <= set(src), used - set(src)); ok("every listed source is used", set(src) <= used, set(src) - used)
ok("every source is in the README", all(u in M for u in src.values()), [u for u in src.values() if u not in M])
for house in ("house", "bridge", "burj", "eiffel", "pisa", "pyramid"):
    b = F[F.index(f"\n  {house}: {{"):]; b = b[:b.index("\n  },\n")]; w = b[b.index("weather:"):b.index("features:")]; feats = set(re.findall(r"^      (\w+): \{ name:", b, re.M)); kinds = dict(re.findall(r"^      (\w+): \[.*\[([^\]]*)\]\],$", w, re.M))
    ok(f"{house}: all eleven kinds of weather have words", len(kinds) == 11, list(kinds)); listed = {q for v in kinds.values() for q in re.findall(r"'(\w+)'", v)}; ok(f"{house}: every feature exists and is listed under some weather", listed == feats, listed ^ feats)
    ok(f"{house}: every feature has a source", len(re.findall(r"src: \[", b)) == len(feats)); ok(f"{house}: something can be taken away", len(re.findall(r" off: \[", b)) >= 2)
    for f, body in re.findall(r"^      (\w+): (\{ name:.*\}),$", b, re.M):
        best = re.search(r"best: '(\w+)'", body)[1]; 
        if f not in re.findall(r"'(\w+)'", kinds[best]): ok(f"{house}/{f} is listed in its own best weather", False)
ok("explanations are short", all(len(t) < 400 for t in re.findall(r"text: '([^']*)'", F)), [t[:40] for t in re.findall(r"text: '([^']*)'", F) if len(t) >= 400])
q = rd("js/quake.js"); A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; wave = {}
for k in ("NS", "EW", "UP"): wave[k] = [A.index(c) - 31 for c in "".join(re.findall(r"'([^']{40})'", re.search(k + r": \[(.*?)\]", q, re.S)[1]))]
ok("the El Centro recording is all there: three directions, 32 seconds, ten readings a second", all(len(v) == 320 for v in wave.values()), {k: len(v) for k, v in wave.items()})
import gzip, struct
for f in sorted((R / "data").glob("*.bin")): b = gzip.decompress(f.read_bytes()); n, K, fps, unit = struct.unpack("<4I", b[:16]); ok(f"{f.name}: complete ({n} pieces, {K / fps:.0f} seconds)", len(b) == 16 + n * 8 + n * K * 14)
ok("a simulation for every place and disaster", {f.stem for f in (R / "data").glob("*.bin")} == {f"{a}-{b}" for a in ("house", "bridge", "burj", "eiffel", "pisa", "pyramid") for b in ("wind", "quake", "water")})
films = re.findall(r"\['((?:house|bridge|burj|eiffel|pisa|pyramid)-\w+)', '", F); ok("every film and its still picture exist", films and all((R / "film" / (f + e)).exists() for f in films for e in (".mp4", ".jpg")), films); ok("films are small enough to load", all(p.stat().st_size < 9e6 for p in (R / "film").glob("*.mp4")))
ok("link preview tags", all(t in H for t in ("og:title", "og:description", "og:image", "og:url", "twitter:card", 'name="description"', "docs/share.jpg"))); ok("preview picture exists", (R / "docs/share.jpg").exists())
ok("no projects button at the top", 'href="https://suryasreenivasan.github.io/"' not in H); ok("licences", "MIT License" in rd("LICENSE") and any((R / "vendor/three").glob("LICENSE*")))
ok("pictures named in the README exist", all((R / p).exists() for p in re.findall(r"\]\((docs/[^)]+)\)", M)))
allt = "\n".join(p.read_text(encoding="utf8", errors="ignore") for p in R.rglob("*") if p.suffix in (".js", ".html", ".css", ".md", ".py") and "vendor" not in p.parts and "out" not in p.parts and p.name != "test_text.py")
ok("nothing is loaded from other sites", not re.search(r"""(src|href)=["']https?://(?!suryasreenivasan|github)[^"']+\.(js|css|woff2?|png|jpg)""", H) and "googletag" not in allt and "analytics" not in allt)
ok("no email addresses", not re.search(r"[\w.]+@[\w-]+\.(com|org|net|edu)", allt)); ok("no build leftovers", "TODO" not in allt)
sys.exit(bool(bad))
