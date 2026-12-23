# Aperçu d'un geste de bête : silhouette d'encre sur un mur clair, avec un repère de 1,75 m (le combattant).
#   python3 -I kata/betes/apercu.py <geste.json> <sortie.jpg|mp4> [images séparées par des virgules]
import json, sys, os, subprocess, tempfile
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
g = json.load(open(src)); E = float(os.environ.get('ECHELLE', '1')); W, H, S = 960, 540, 100 * E; OX, OY = 470, 500; M = 100
def px(x, y): return (OX + x * S, OY - y * S)
def image(t):
    im = Image.new('RGB', (W, H), (214, 196, 160)); d = ImageDraw.Draw(im)
    d.rectangle([0, OY, W, H], fill=(70, 62, 52))
    pos, rad, k = g['pos'][t], g['radius'][t], 0
    for c in g['chains']:
        pts = [(pos[2 * (k + i)], pos[2 * (k + i) + 1], rad[k + i]) for i in range(c['n'])]; k += c['n']
        for a, b in zip(pts, pts[1:]):
            for j in range(13):
                u = j / 12; x, y, r = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] + (b[2] - a[2]) * u) * S
                X, Y = px(x, y); d.ellipse([X - r, Y - r, X + r, Y + r], fill=(11, 16, 22))
    ex, ey = px(*g['eye'][t]); d.ellipse([ex - 6, ey - 4, ex + 6, ey + 4], fill=(47, 217, 168))
    x0, y0 = OX, OY; x1, y1 = OX, OY - 1.75 * M; d.line([x0, y0, x1, y1], fill=(229, 52, 31), width=3)
    lab = next((c['label'] for c in reversed(g['keys']) if c['f'] <= t), ''); d.text((10, 8), f"{g['name']}  image {t}  {lab}", fill=(11, 16, 22))
    return im
if out.endswith('.mp4'):
    tmp = tempfile.mkdtemp()
    n = g['frames']; tours = 3 if g['loop'] else 1
    for i in range(n * tours): image(i % n).save(f'{tmp}/{i:04d}.jpg', quality=88)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', f'{tmp}/%04d.jpg', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', out], check=True)
else:
    fr = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [c['f'] for c in g['keys'] if c['f'] < g['frames']]
    ims = [image(t).resize((480, 270)) for t in fr]; cols = min(4, len(ims)); rows = (len(ims) + cols - 1) // cols
    sh = Image.new('RGB', (480 * cols, 270 * rows))
    for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 480, (i // cols) * 270))
    sh.save(out, quality=85)
