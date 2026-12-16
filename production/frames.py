"""Cut a Kling clip into WebP scroll frames.
usage: python3 frames.py <clip.mp4> <name> <t0> <t1> <count>
writes /home/user/saloon/media/<name>/{720,1280}/NNN.webp
"""
import os, subprocess, sys, tempfile, glob
from PIL import Image, ImageEnhance

clip, name, t0, t1, n = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5])
out = f"/home/user/saloon/media/{name}"
tmp = tempfile.mkdtemp(dir="/tmp/claude-0/s/257229091089/scratchpad")
fps = n / (t1 - t0)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t0), "-t", str(t1 - t0), "-i", clip,
                "-vf", f"fps={fps:.5f}", "-frames:v", str(n), f"{tmp}/%03d.png"], check=True)
files = sorted(glob.glob(f"{tmp}/*.png"))
total = {720: 0, 1280: 0}
for w, q in ((720, 58), (1280, 62)):
    os.makedirs(f"{out}/{w}", exist_ok=True)
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB")
        # small grade toward the page: a touch warmer and deeper blacks
        im = ImageEnhance.Contrast(im).enhance(1.04)
        im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        p = f"{out}/{w}/{i:03d}.webp"
        im.save(p, "WEBP", quality=q, method=6)
        total[w] += os.path.getsize(p)
for f in files:
    os.remove(f)
os.rmdir(tmp)
print(name, len(files), "frames", {k: f"{v/1e6:.2f} MB" for k, v in total.items()})
