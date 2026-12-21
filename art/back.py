"""The back display's drawings: the brain's wires (one picture for each, shown as brightly as its weight) and the icons."""
import numpy as np; from pathlib import Path; from PIL import Image, ImageDraw
SRC = Path(__file__).parent.parent / "app/src"; IMG = SRC / "images"; IMG.mkdir(parents=True, exist_ok=True); Q = 8
CUES = [(26, 28), (26, 56)]; TRICKS = [(98, 13 + 11 * i) for i in range(6)]
def soft(w, h, draw):
    im = Image.new("L", (w * Q, h * Q)); draw(ImageDraw.Draw(im), Q); return im.resize((w, h), Image.BOX)
def save(name, a):
    im = Image.merge("LA", (Image.new("L", a.size, 255), a)); im.save(IMG / name, optimize=True)
for c, (x0, y0) in enumerate(CUES):
    for t, (x1, y1) in enumerate(TRICKS):
        top = min(y0, y1) - 2; h = abs(y1 - y0) + 5; pts = []
        for i in range(41):
            u = i / 40; s = u * u * (3 - 2 * u); pts.append(((2 + (x1 - x0 - 12) * u) , y0 + (y1 - y0) * s - top))
        save(f"wire{c}{t}.png", soft(x1 - x0 - 8, h, lambda d, q: d.line([(x * q, (y + .5) * q) for x, y in pts], fill=255, width=int(1.7 * q), joint="curve")))
def knob(d, q, flip):
    d.ellipse([1 * q, 1 * q, 18 * q, 18 * q], outline=255, width=int(1.4 * q)); s = -1 if flip else 1; c = 9.5
    d.arc([5 * q, 5 * q, 14 * q, 14 * q], 200 if not flip else 100, 80 if not flip else 340, fill=255, width=int(1.6 * q))
    x, y = c + s * 1.2, 13.6; d.polygon([((x + s * -3.6) * q, y * q), ((x + s * .6) * q, (y - 2.9) * q), ((x + s * .6) * q, (y + 2.9) * q)], fill=255)
save("cue0.png", soft(19, 19, lambda d, q: knob(d, q, False))); save("cue1.png", soft(19, 19, lambda d, q: knob(d, q, True)))
save("node.png", soft(7, 7, lambda d, q: d.ellipse([0, 0, 7 * q - 1, 7 * q - 1], outline=255, width=int(1.3 * q)))); save("node_on.png", soft(7, 7, lambda d, q: d.ellipse([0, 0, 7 * q - 1, 7 * q - 1], fill=255)))
# menu icons
import sys; sys.path.insert(0, str(Path(__file__).parent)); from jelly import *
def icon(n, colour):
    cv = blank(); p = PALETTES["aqua"]; body(cv, [(36, GROUND, 7.6, 7.4)], p); im = shrink(cv); face(im, "adult", 36, GROUND, 6.6, p); a = Image.fromarray(to8(im), "RGBA").crop((28, 1, 44, 16)).resize((n, n), Image.LANCZOS)
    if colour:
        for x in (2, 5): a.putpixel((x, 3), (42, 8, 56, 255)); a.putpixel((x, 4), (42, 8, 56, 255))
        return a
    g = Image.new("LA", (n, n), (255, 0)); al = soft(n, n, lambda d, q: (d.ellipse([0, 1.5 * q, n * q - 1, (n + 1.5) * q], fill=255), d.rectangle([5 * q, 0, 6 * q - 1, 2 * q], fill=255), d.rectangle([3 * q, 5 * q, 4 * q - 1, 7 * q - 1], fill=0), d.rectangle([7 * q, 5 * q, 8 * q - 1, 7 * q - 1], fill=0))); g.putalpha(al); return g
(SRC / "appmeta").mkdir(exist_ok=True); icon(8, True).save(SRC / "appmeta/icon_front_8x8.png"); icon(11, False).save(SRC / "appmeta/icon_back_11x11.png")
