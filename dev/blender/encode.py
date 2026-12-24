"""python dev/blender/encode.py house-wind house-hurricane 94 : turns the rendered frames into film/house-hurricane.mp4, with frame 94 as its still picture."""
import subprocess, sys
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; src, out, still = sys.argv[1:4]; d = R / "dev" / "out" / f"film-{src}-1280"; (R / "film").mkdir(exist_ok=True)
have = sorted(int(f.stem) for f in d.glob("0*.jpg")); gaps = sorted(set(range(len(have))) - set(have))
if gaps or not have: raise SystemExit(f"{src}: {len(have)} frames, missing {gaps[:8]}")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "24", "-i", str(d / "%04d.jpg"), "-vf", "eq=contrast=1.2:brightness=-0.04:saturation=1.22,unsharp=5:5:0.4", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "5M", "-bufsize", "10M", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1", str(R / "film" / f"{out}.mp4")], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str((int(still) + .5) / 24), "-i", str(R / "film" / f"{out}.mp4"), "-frames:v", "1", "-q:v", "2", str(d / "still.png")], check=True); Image.open(d / "still.png").convert("RGB").save(R / "film" / f"{out}.jpg", quality=84, optimize=True, progressive=True)
print(f"{out}: {len(have)} frames, {(R / 'film' / (out + '.mp4')).stat().st_size / 1e6:.1f} MB")
