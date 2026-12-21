"""Glim's body: a jelly lit at 8x the bar's resolution, then shrunk to its pixels. Eyes are placed pixel by pixel."""
import math
import numpy as np
SS = 8; W, H = 72, 16; GROUND = 15.0
YY, XX = np.mgrid[0:H * SS, 0:W * SS]; XX = (XX + .5) / SS; YY = (YY + .5) / SS
hexc = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
# shadow -> body -> lit -> highlight, then the core's light, the eyes and the cheeks
PALETTES = {
    "coral": dict(ramp=["#2A0A52", "#7A1F9A", "#E0358E", "#FF6A6E", "#FFB184", "#FFF1D6"], core="#FFE08A", eye="#2A0838", cheek="#FF2F6E"),
    "aqua":  dict(ramp=["#071A4E", "#123F9E", "#0E8FC8", "#1FD3CF", "#8CF7D4", "#F0FFF2"], core="#E9FF9A", eye="#041038", cheek="#FF7FB0"),
    "gold":  dict(ramp=["#4A0E1E", "#A02A12", "#EE6A10", "#FFA91F", "#FFD968", "#FFFBE0"], core="#FFFFFF", eye="#3A0A10", cheek="#FF4A3A"),
}
STAGES = {  # radius x, radius y, eye gap, eye height, antenna length
    "baby": dict(rx=4.6, ry=3.6, gap=2, eh=2, ant=0.0),
    "kid": dict(rx=6.0, ry=5.0, gap=3, eh=2, ant=1.8),
    "adult": dict(rx=7.5, ry=5.8, gap=4, eh=3, ant=2.8),
}
smooth = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def ramp(cols, t):
    t = np.clip(t, 0, 1) * (len(cols) - 1); i = np.minimum(t.astype(int), len(cols) - 2); f = (t - i)[..., None]
    c = np.array(cols); return c[i] * (1 - f) + c[i + 1] * f
def over(dst, rgb, a):
    """Straight-alpha compositing onto dst (rgb premultiplied + alpha)."""
    a = np.clip(a, 0, 1)[..., None]; dst[..., :3] = rgb * a + dst[..., :3] * (1 - a); dst[..., 3:] = a + dst[..., 3:] * (1 - a)
def hsv(h):
    k = (np.array([5, 3, 1]) + h * 6) % 6; return 1 - np.clip(np.minimum(k, 4 - k), 0, 1)

def body(cv, balls, pal, lean=0., wob=0., phase=0., glow=.6, hue=None, dim=1.):
    """balls: [(centre x, bottom y, rx, ry)]. They melt together where they touch."""
    f = np.zeros_like(XX); K = 2.6
    for cx, by, rx, ry in balls:
        cy = by - ry * .82
        yy = (YY - cy) / ry; xx = (XX - cx - lean * (by - YY) / max(ry, 1)) / (rx * (1 + .10 * np.clip(yy, -1, 1)))
        xx = xx + wob * .06 * np.sin(yy * 3 + phase); yy = yy + wob * .04 * np.sin(xx * 4 + phase * 1.3)
        flat = np.where(yy > 0, np.abs(yy / .84) ** 2.9, yy * yy)       # it sits: the underside is flatter
        f += np.exp(-K * (np.abs(xx) ** 2.15 + flat - 1))
    t = np.log(np.maximum(f, 1e-9)) / K; inside = smooth(-.03, .05, t)
    if inside.max() <= 0: return
    h = np.sqrt(np.clip(t, 0, 1)); gy, gx = np.gradient(-t, 1 / SS); g = np.sqrt(gx * gx + gy * gy) + 1e-6
    s = np.sqrt(1 - h * h); nx, ny = gx / g * s, gy / g * s
    top = min(b[1] - 1.82 * b[3] for b in balls); bot = max(b[1] for b in balls); v = np.clip((YY - top) / max(bot - top, 1), 0, 1)
    light = -.50 * nx - .78 * ny + .30 * h                              # key light from the upper left
    lum = .45 + .36 * light - .16 * v
    lum += .34 * smooth(.35, 1, v) * smooth(.05, .55, h) * (.6 + .4 * nx)   # light leaves the jelly low on the far side
    lum -= .22 * smooth(.45, 0, h) * smooth(.4, 1, nx + ny * .3)
    cx, by, rx, ry = balls[0]; cy = by - ry * .72
    core = np.exp(-(((XX - cx - lean * .5) / (rx * .62)) ** 2 + ((YY - cy) / (ry * .60)) ** 2) * 1.5) * glow
    cols = [hexc(c) for c in pal["ramp"]]; rgb = ramp(cols, lum + .10 * core)
    if hue is not None:                                                  # the rainbow trick
        hh = (XX * .055 + YY * .03 + hue) % 1; rb = np.stack([hsv_ch(hh, c) for c in range(3)], -1); rgb = rgb * .25 + rb * (.35 + .75 * lum[..., None])
    rgb = rgb + hexc(pal["core"]) * core[..., None] * .42
    spec = np.exp(-(((nx + .52) ** 2 + (ny + .60) ** 2) / .020)) * .95; rgb = rgb + spec[..., None]
    rim = smooth(.55, .1, h) * smooth(.1, .8, -ny) * .25; rgb = rgb + rim[..., None] * cols[4]
    over(cv, np.clip(rgb * dim, 0, 1), inside * (.90 + .10 * h))
def hsv_ch(h, c):
    k = (np.array([5, 3, 1])[c] + h * 6) % 6; return 1 - np.clip(np.minimum(k, 4 - k), 0, 1)

def shadow(cv, cx, rx, height, pal):
    """The pool of coloured light it throws on the ground, smaller and fainter as it leaves the ground."""
    k = 1 / (1 + height * .25); d = ((XX - cx) / (rx * 1.35 * (.6 + .4 * k))) ** 2 + ((YY - GROUND - .1) / 1.0) ** 2
    over(cv, hexc(pal["ramp"][2]) * .85, np.exp(-d * 1.4) * .55 * k)

def antenna(cv, x, y, length, sway, pal, bulb=.5):
    if length <= 0: return
    for i in range(int(length * 6) + 1):
        u = i / max(1, int(length * 6)); px, py = x + sway * u * u, y - length * u
        d = (XX - px) ** 2 + (YY - py) ** 2; over(cv, hexc(pal["ramp"][3]), smooth(.30, .10, d))
    px, py = x + sway, y - length; d = np.sqrt((XX - px) ** 2 + (YY - py) ** 2)
    over(cv, hexc(pal["core"]), np.exp(-(d / 1.35) ** 2) * (.25 + .6 * bulb)); over(cv, np.minimum(1, hexc(pal["core"]) * .8 + .2 * bulb), smooth(.95, .55, d))

def disc(cv, x, y, r, col, a=1.):
    d = np.sqrt((XX - x) ** 2 + (YY - y) ** 2); over(cv, hexc(col) if isinstance(col, str) else col, smooth(r + .25, r - .25, d) * a)
def halo(cv, x, y, r, col, a=.6):
    d2 = ((XX - x) ** 2 + (YY - y) ** 2) / (r * r); over(cv, hexc(col) if isinstance(col, str) else col, np.exp(-d2) * a)

def rays(cv, x, y, turn, n, reach, col, a):
    """Soft beams of light around a point."""
    dx, dy = XX - x, (YY - y) * 1.3; r = np.sqrt(dx * dx + dy * dy); k = (.5 + .5 * np.cos(n * (np.arctan2(dy, dx) - turn))) ** 5
    over(cv, hexc(col), k * np.exp(-(r / reach) ** 2) * smooth(1, 5, r) * a)

def shrink(cv):
    """8x canvas -> 72x16 premultiplied float RGBA."""
    return cv.reshape(H, SS, W, SS, 4).mean((1, 3))
def px(im, x, y, col, a=1.):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < W and 0 <= y < H:
        c = hexc(col) if isinstance(col, str) else col
        im[y, x, :3] = c * a + im[y, x, :3] * (1 - a); im[y, x, 3] = a + im[y, x, 3] * (1 - a)
SPRITES = {
    "heart": (["#.#", "###", ".#."], {"#": "#FF4D7D"}), "bigheart": ([".#.#.", "#####", "#####", ".###.", "..#.."], {"#": "#FF3B6F"}),
    "note": (["..#", "..#", "###", "##."], {"#": "#FFE27A"}), "note2": ([".##", ".#.", "##.", "##."], {"#": "#7AE8FF"}),
    "z": (["####", "..#.", ".#..", "####"], {"#": "#B9C4FF"}), "star": ([".#.", "#o#", ".#."], {"#": "#FFD54A", "o": "#FFFFFF"}),
    "treat": ([".oo.", "o##o", "####", ".##."], {"#": "#FF9E2C", "o": "#FFE9A8"}), "bang": (["#", "#", ".", "#"], {"#": "#FFFFFF"}), "q": (["##.", "..#", ".#.", "...", ".#."], {"#": "#FFFFFF"}),
}
def sprite(im, name, x, y, a=1.):
    rows, cols = SPRITES[name]
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != ".": px(im, x + i, y + j, cols[ch], a)
EYES = dict(baby=(1, 1, 2), kid=(2, 1, 2), adult=(2, 2, 3))   # width, half the gap, height
def face(im, stage, cx, by, ry, pal, mood="open", look=0, up=0, mouth="smile", clip=99):
    """Symmetric about cx, which sits between two pixels. look slides the face sideways; clip hides what is round the back."""
    w, g, eh = EYES[stage]; c = int(round(cx)); ey = int(round(by - ry * 1.02 - eh / 2 + .3 + up)); eye = pal["eye"]
    def dot(x, y, col, a=1.):
        if abs(x + look) <= clip: px(im, c + x + look, y, col, a)
    # x runs outwards from the middle: 0 is the pixel beside it, on each side
    for side in (-1, 1):
        at = (lambda k: k) if side > 0 else (lambda k: -1 - k)
        if mood == "open":
            for i in range(w):
                for j in range(eh): dot(at(g + i), ey + j, eye)
            dot(at(g + (w - 1 if side < 0 else 0)), ey, "#FFFFFF")
        elif mood in ("blink", "sleep"):
            for i in range(w): dot(at(g + i), ey + eh - 1, eye)
        elif mood == "half":
            for i in range(w):
                for j in range(1, eh): dot(at(g + i), ey + j, eye)
        elif mood == "happy":
            if w == 1: dot(at(g), ey, eye); 
            else: dot(at(g + 1), ey + eh - 2, eye); dot(at(g), ey + eh - 1, eye); dot(at(g + 2), ey + eh - 1, eye)
        elif mood == "sad":
            if w == 1: dot(at(g), ey + 1, eye)
            else: dot(at(g), ey + eh - 2, eye); dot(at(g), ey + eh - 1, eye); dot(at(g + 1), ey + eh - 1, eye)
        if stage != "baby": dot(at(g + w), ey + eh, pal["cheek"], .6)
        my = ey + eh
        if mouth == "smile": dot(at(0), my, eye)
        elif mouth == "o": dot(at(0), my, eye); dot(at(0), my + 1, "#8A1238")
        elif mouth == "wide": dot(at(0), my, eye); dot(at(1), my, eye); dot(at(0), my + 1, "#FF5A7A")
def blank(): return np.zeros((H * SS, W * SS, 4))
def to8(im):
    a = im[..., 3:]; rgb = np.where(a > 1e-4, im[..., :3] / np.maximum(a, 1e-4), 0); a = np.where(a < .03, 0, a)
    return (np.clip(np.concatenate([rgb * (a > 0), a], -1), 0, 1) * 255 + .5).astype(np.uint8)
