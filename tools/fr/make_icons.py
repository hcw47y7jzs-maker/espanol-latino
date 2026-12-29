"""Ícono de la app de francés: las franjas de color de los módulos y la torre Eiffel. Uso: python3 tools/fr/make_icons.py"""
import json, math, pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
colors = [m["color"] for m in json.loads((ROOT / "frances/packs/fr-FR/pack.json").read_text(encoding="utf-8"))["modules"]]
INK = "#1F2347"


def draw(size, maskable=False):
    S = size * 4
    img = Image.new("RGB", (S, S), "#7CCBEA")
    d = ImageDraw.Draw(img)
    top = S * 0.60
    band = (S - top) / 4
    for i, c in enumerate([colors[2], colors[3], colors[4], colors[0]]):
        pts = [(S * k / 60, top + i * band + math.sin(k / 60 * math.pi * (1.4 + i * .3) + i) * band * 0.25) for k in range(61)]
        d.polygon(pts + [(S, S), (0, S)], fill=c)
    k = 0.72 if maskable else 0.86
    cx, base, H = S / 2, S * (0.5 + 0.44 * k), S * 0.88 * k
    y = lambda t: base - H * t           # 0 = suelo, 1 = punta
    w = lambda t: H * (0.018 + 0.24 * (1 - t) ** 2.6)
    left = [(cx - w(t / 40), y(t / 40)) for t in range(41)]
    right = [(cx + w(t / 40), y(t / 40)) for t in range(40, -1, -1)]
    d.polygon(left + right, fill=INK)
    # arco y huecos: se recorta con el color de fondo de atrás
    src = Image.new("RGB", (S, S)); src.paste(img)
    clean = Image.new("RGB", (S, S), "#7CCBEA")
    dc = ImageDraw.Draw(clean)
    for i, c in enumerate([colors[2], colors[3], colors[4], colors[0]]):
        pts = [(S * q / 60, top + i * band + math.sin(q / 60 * math.pi * (1.4 + i * .3) + i) * band * 0.25) for q in range(61)]
        dc.polygon(pts + [(S, S), (0, S)], fill=c)
    mask = Image.new("L", (S, S), 0)
    dm = ImageDraw.Draw(mask)
    r = H * 0.125
    dm.pieslice([cx - r, y(0) - r * 1.25, cx + r, y(0) + r * 1.25], 180, 360, fill=255)
    a, b = 0.27, 0.40
    dm.polygon([(cx - w(a) * .5, y(a)), (cx + w(a) * .5, y(a)), (cx + w(b) * .38, y(b)), (cx - w(b) * .38, y(b))], fill=255)
    img.paste(clean, (0, 0), mask)
    for t, f in ((0.225, 1.25), (0.455, 1.45)):
        d.rectangle([cx - w(t) * f, y(t) - H * .018, cx + w(t) * f, y(t) + H * .006], fill=INK)
    return img.resize((size, size), Image.LANCZOS)


out = ROOT / "frances/assets/icons"
out.mkdir(parents=True, exist_ok=True)
draw(180).save(out / "apple-touch-icon.png")
draw(192).save(out / "icon-192.png")
draw(512).save(out / "icon-512.png")
draw(512, maskable=True).save(out / "icon-maskable-512.png")
