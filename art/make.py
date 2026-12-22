"""Draws every animation of the app.   FIRMWARE=<busybar-firmware> python make.py [sheet folder]"""
import json, os, sys, tempfile, random
from math import sin, cos, pi, exp
from multiprocessing import Pool
from pathlib import Path
from PIL import Image
from jelly import *
import signs, wear
WEARS = None                 # while clothes are drawn: which
OUT = Path(__file__).parent.parent / "app/src/animations"; FPS = 25; CX = 36
ease = lambda u: u * u * (3 - 2 * u)
hop = lambda u: 4 * u * (1 - u)
def ring(u, k=3, d=4): return sin(u * k * 2 * pi) * exp(-u * d)          # a jelly settling

class Shot:
    """One frame: body first at 8x, then the pixel-exact parts."""
    def __init__(s, pal, stage): s.p = PALETTES[pal]; s.k = STAGES[stage]; s.stage = stage; s.cv = blank(); s.top = []
    def glim(s, x=CX, y=0., sq=0., lean=0., wob=0., ph=0., glow=.6, bulb=.5, sway=1.0, hue=None, dim=1., scale=1., mood="open", look=0, up=0, mouth="smile", face_on=True, clip=99, ant=True, sh=True):
        if WEARS:
            ry = s.k["ry"] * (1 + sq) * scale; rx = s.k["rx"] * (1 - sq * .55) * scale; s.top.append(lambda im: wear.draw(im, WEARS, s.stage, x + lean, GROUND - y, rx, ry, look, s.u)); return s
        rx = s.k["rx"] * (1 - sq * .55) * scale; ry = s.k["ry"] * (1 + sq) * scale; by = GROUND - y
        if sh: shadow(s.cv, x, rx, y, s.p)
        if ant: antenna(s.cv, x + lean * 2, by - 1.76 * ry, s.k["ant"] * scale, sway + lean * 2.4, s.p, bulb)
        body(s.cv, [(x, by, rx, ry)], s.p, lean, wob, ph, glow, hue, dim)
        if face_on: s.top.append(lambda im: face(im, s.stage, x + lean, by, ry, s.p, mood, look, up, mouth, clip))
        return s
    def add(s, name, x, y, a=1.):
        if WEARS: return s
        s.top.append(lambda im: sprite(im, name, x, y, a)); return s
    def done(s):
        im = shrink(s.cv)
        for f in s.top: f(im)
        return to8(im)

WORN = ("idle", "think", "talk", "happy", "left", "back", "eat", "no")
def clothes(stage):
    global WEARS
    out = {}
    for n in wear.NAMES:
        WEARS = n; out.update({f"{n}_{k}": v for k, v in sections("aqua", stage).items()})
    WEARS = None
    return out
def sections(pal, stage):
    k = STAGES[stage]; topy = GROUND - 1.8 * k["ry"]; R = k["rx"]; S = lambda: Shot(pal, stage); out = {}
    def add(name, n, f):
        if WEARS and name not in WORN and not (WEARS == "nightcap" and name == "sleep"): return
        shots = []
        for i in range(n): s = f(i / n, i); s.u = i / n; shots.append(s.done())
        out[name] = shots
    def idle(u, i):
        look = 1 if 58 <= i < 74 else -1 if 82 <= i < 94 else 0
        return S().glim(sq=.035 * sin(u * 6 * pi), wob=.5, ph=u * 4 * pi, glow=.55 + .15 * sin(u * 4 * pi), bulb=.45 + .3 * sin(u * 4 * pi), sway=1 + .7 * sin(u * 4 * pi), look=look, mood="blink" if i in (28, 29, 30, 76, 77, 78, 106, 107) else "open")
    add("idle", 125, idle)
    add("think", 50, lambda u, i: S().glim(sq=.05 * sin(u * 4 * pi), wob=.8, ph=u * 6 * pi, glow=.9 + .9 * sin(u * 4 * pi), bulb=.6 + .6 * sin(u * 4 * pi), sway=1 + sin(u * 2 * pi), up=-1 if stage != "baby" else 0, look=1 if u < .5 else -1, mouth="smile"))
    add("talk", 30, lambda u, i: S().glim(sq=.05 * sin(u * 6 * pi), wob=.7, ph=u * 6 * pi, glow=.8, bulb=.8, sway=1 + .9 * sin(u * 4 * pi), mouth="o" if (i // 4) % 2 == 0 else "smile", mood="blink" if i in (20, 21) else "open"))
    def happy(u, i):
        b = (u * 3) % 1; s = S().glim(y=3.2 * hop(b), sq=.20 * hop(b) - .22 * exp(-b * 9), wob=1, ph=u * 9, glow=1.1, bulb=1, sway=1 + 1.4 * sin(u * 8 * pi), mood="happy", mouth="wide")
        for dx, t0 in ((-R - 5, 0), (R + 2, .2), (-R - 2, .45), (R + 5, .55)):
            t = (u - t0) * 2.2
            if 0 < t < 1: s.add("heart", CX + dx, 9 - 9 * t, min(1, 3 * (1 - t)))
        return s
    add("happy", 48, happy)
    def eat(u, i):
        if u < .34:
            t = u / .34; ty = -4 + (topy + 5) * ease(t) if False else -4 + (GROUND - k["ry"] * .95 + 1) * t * t
            s = S().glim(sq=.10 * t, glow=.6 + .5 * t, bulb=1, up=-1 if stage != "baby" else 0, mouth="wide" if t > .4 else "o", look=0); return s.add("treat", CX - 2, ty)
        t = (u - .34) / .66; chew = sin(t * 7 * pi) * (1 - t)
        s = S().glim(sq=-.10 * abs(chew) + .16 * ring(t, 2, 5), wob=1.2, ph=t * 14, glow=.7 + 1.1 * exp(-(t - .5) ** 2 * 14), bulb=1, mood="happy", mouth="smile" if i % 6 < 3 else "o")
        for n, (dx, v) in enumerate(((-R - 1, -5), (R, 5), (-R + 2, -2), (R - 3, 3))):
            if t < .55: s.add("star", CX + dx + v * t * 1.4, topy + 2 - 6 * hop(min(1, t * 1.5)), 1 - t / .55)
        if t > .4: s.add("heart", CX + R + 1, 8 - 9 * (t - .4) / .6, min(1, 4 * (1 - t)))
        return s
    add("eat", 62, eat)
    add("no", 40, lambda u, i: S().glim(sq=-.16 * ease(min(1, u * 4)) * (1 - ease(max(0, u * 4 - 3))), lean=.18 * sin(u * 8 * pi) * (1 - u), glow=.15, bulb=0, sway=1 + 2.4 * ease(min(1, u * 3)), dim=1 - .25 * hop(u), mood="sad", look=round(1.4 * sin(u * 8 * pi) * (1 - u))))
    def sleep(u, i):
        s = S().glim(sq=-.20 + .05 * sin(u * 4 * pi), glow=.25 + .2 * sin(u * 4 * pi), bulb=.05 + .1 * max(0, sin(u * 4 * pi)), sway=2.4, dim=.80, mood="sleep", mouth="smile")
        for t0 in (0, .5):
            t = (u + t0) % 1; s.add("z", CX + R + 1 + 3 * t + sin(t * 8), 9 - 10 * t, .9 * hop(t))
        return s
    add("sleep", 125, sleep)
    # ---- the six tricks
    def jump(u, i):
        if u < .18: return S().glim(sq=-.30 * ease(u / .18), bulb=.8, sway=1 + 1.5 * u / .18, mood="half" if u > .06 and stage != "baby" else "open")
        if u < .62: t = (u - .18) / .44; return S().glim(y=(15.5 - 1.8 * k["ry"]) * hop(t), sq=.24 * (1 - 1.4 * hop(t)), glow=1, bulb=1, sway=1 - 2 * cos(t * pi), mood="happy" if .2 < t < .8 else "open", mouth="wide")
        t = (u - .62) / .38; s = S().glim(sq=-.34 * exp(-t * 6) + .20 * ring(t, 2, 4), wob=1.5 * (1 - t), ph=t * 16, bulb=.8, sway=1 + 2 * ring(t))
        for d in (-1, 1): s.add("star", CX + d * (R + 1 + 6 * t) - 1, 12 - 4 * hop(t), 1 - t)
        return s
    add("jump", 50, jump)
    def spin(u, i):
        a = 2 * pi * 2 * ease(u); off = sin(a); front = cos(a) > -.15; e = hop(u)
        s = S().glim(sq=.12 * e, wob=2 * e, ph=a * 1.5, glow=.9, bulb=1, sway=1 + 3.5 * sin(a) * e, look=round(off * (R - 2)) if e > .02 else 0, face_on=front, clip=R - 1.2, mood="happy" if e > .3 else "open")
        for n in range(4): b = a + n * pi / 2; s.add("star", CX - 1 + cos(b) * (R + 4), 7 + sin(b) * 4, .8 * e if cos(b * 1) > -.9 else .3)
        return s
    add("spin", 56, spin)
    def melt(u, i):
        q = ease(min(1, u * 3.2)) * (1 - ease(np.clip((u - .62) * 4, 0, 1))); t = max(0, u - .86) / .14
        s = S(); R2 = R * (1 + 1.15 * q); ry = k["ry"] * (1 - .66 * q) * (1 + .15 * ring(max(0, u - .72) * 3, 2, 3) * (u > .72))
        shadow(s.cv, CX, R2, 0, s.p); antenna(s.cv, CX, GROUND - 1.76 * ry, k["ant"] * (1 - .5 * q), 1 + 2 * q, s.p, .4)
        body(s.cv, [(CX, GROUND, R2, ry)], s.p, 0, 1.6 * q, u * 20, .5); s.top.append(lambda im: face(im, stage, CX, GROUND, max(ry, 2.6), s.p, "happy" if q < .5 else "blink", 0, 0, "smile" if q < .8 else "none"))
        return s
    add("melt", 60, melt)
    def split(u, i):
        o = ease(np.clip(u * 3.4 - .3, 0, 1)) * (1 - ease(np.clip(u * 3.6 - 2.5, 0, 1))); s = S(); d = (R * .5 + 3.6) * o; r = 1 - .30 * o; b1 = 2.2 * abs(sin(u * 5 * pi)) * o; b2 = 2.2 * abs(sin(u * 5 * pi + pi / 2)) * o
        two = "baby" if stage != "adult" else "kid"
        shadow(s.cv, CX - d, R * r, b1, s.p); shadow(s.cv, CX + d, R * r, b2, s.p)
        if o < .1: antenna(s.cv, CX, GROUND - 1.76 * k["ry"], k["ant"], 1, s.p, 1)
        body(s.cv, [(CX - d, GROUND - b1, R * r, k["ry"] * r), (CX + d, GROUND - b2, R * r, k["ry"] * r)] if o > .02 else [(CX, GROUND, R, k["ry"])], s.p, 0, 1, u * 20, .8 if o < .1 else .3)
        if o > .55: s.top += [lambda im: face(im, two, round(CX - d), GROUND - b1, k["ry"] * r, s.p, "happy"), lambda im: face(im, two, round(CX + d), GROUND - b2, k["ry"] * r, s.p, "open")]
        elif o < .25: s.top.append(lambda im: face(im, stage, CX, GROUND, k["ry"], s.p, "open", mouth="o" if o > .02 else "smile"))
        return s
    add("split", 66, split)
    add("rainbow", 60, lambda u, i: S().glim(y=1.6 * hop((u * 4) % 1) * hop(u), sq=.08 * sin(u * 8 * pi), wob=1, ph=u * 12, glow=1.0 * hop(u) + .4, bulb=1, sway=1 + 2 * sin(u * 8 * pi), hue=u * 2.0, mood="happy", mouth="wide"))
    def sing(u, i):
        s = S().glim(sq=.10 * sin(u * 8 * pi), lean=.13 * sin(u * 4 * pi), wob=.8, ph=u * 12, glow=1, bulb=.5 + .5 * sin(u * 8 * pi), sway=1 + 2 * sin(u * 4 * pi), mood="happy", mouth="o" if (i // 6) % 2 == 0 else "smile")
        for n, (t0, d) in enumerate(((0, 1), (.18, -1), (.36, 1), (.54, -1))):
            t = (u - t0) * 2.1
            if 0 < t < 1: s.add("note" if n % 2 else "note2", CX - 1 + d * (R + 2 + 7 * t), 9 - 8 * t + sin(t * 9), min(1, 4 * (1 - t)))
        return s
    add("sing", 62, sing)
    # ---- moving between the middle and the left, where it talks. The app moves the element by 24 pixels at the end.
    def go(u, i, back=False):
        t = ease(u); x = CX - 24 * (1 - t if back else t); b = (u * 3) % 1
        return S().glim(x=x, y=2.6 * hop(b), sq=.14 * hop(b) - .16 * exp(-b * 9), lean=(.14 if back else -.14) * hop(u), glow=.8, bulb=.8, sway=1 + (-2 if back else 2) * hop(u), look=1 if back else -1)
    # The bar's player stops for good when a section ends, so both have a tail in which the next section can take over.
    def hop_then_stand(u, i, back=False):
        if i < 24: return go((i + 1) / 24, i, back)
        k = i - 24; return S().glim(x=CX if back else CX - 24, sq=-.12 * exp(-k / 5) * cos(k * .9), sway=1.2 * exp(-k / 9) * cos(k * .7), look=1 if not back else 0, bulb=.6)
    add("left", 74, hop_then_stand); add("back", 74, lambda u, i: hop_then_stand(u, i, True))
    def grow(u, i):
        s = S(); n = hop(min(1, u * 1.15)); wh = max(0, 1 - u * 1.5)
        rays(s.cv, CX, 8, u * 1.6, 7, 10 + 20 * n, s.p["core"], .75 * n)
        halo(s.cv, CX, 8, 9 + 8 * n, s.p["core"], .8 * wh + .25 * n)
        s.glim(sq=.20 * ring(u, 3, 3), scale=.62 + .38 * ease(min(1, u * 1.8)), glow=.5 + 3 * wh, bulb=1, mood="happy" if u > .4 else "blink", mouth="wide" if u > .4 else "smile")
        for r in range(6): a = r / 6 * 2 * pi; s.add("star", CX - 1 + cos(a) * 30 * u, 7 + sin(a) * 12 * u, 1 - u)
        return s
    add("grow", 70, grow)
    return out

def egg(pal):
    p = PALETTES[pal]; out = {}
    def shot(rock=0., crack=0, glow=.4, burst=0., y=0.):
        cv = blank(); shadow(cv, CX, 5, y, p); by = GROUND - y
        if crack: halo(cv, CX, 8, 5 + 3 * glow, p["core"], .5 * glow)
        yy = (YY - (by - 5.8)) / 5.9; xx = (XX - CX - rock * (by - YY) * .5) / (4.9 * (1 - .20 * np.clip(-yy, -1, 1))); d = xx * xx + yy * yy
        ins = smooth(1.06, .94, d); h = np.sqrt(np.clip(1 - d, 0, 1)); lum = .50 - .22 * xx - .30 * yy + .28 * h + .22 * smooth(.3, 1, yy) * h
        cols = [hexc(c) for c in p["ramp"]]; rgb = ramp(cols, lum * .92 - .02)
        spots = sum(np.exp(-(((xx - a) * 1.2) ** 2 + (yy - b) ** 2) / r) for a, b, r in ((-.45, .25, .035), (.35, -.25, .03), (.10, .55, .03), (-.15, -.55, .018), (.62, .35, .02)))
        rgb = rgb * (1 - .75 * np.clip(spots, 0, 1)[..., None]) + cols[1] * .75 * np.clip(spots, 0, 1)[..., None]
        rgb = rgb + hexc(p["core"]) * (np.exp(-d * 2) * glow * .30)[..., None] + (np.exp(-((xx + .42) ** 2 + (yy + .48) ** 2) / .03) * .9)[..., None]
        over(cv, np.clip(rgb, 0, 1), ins * (1 - burst)); im = shrink(cv)
        path = [(-4, 8), (-3, 7), (-2, 8), (-1, 7), (0, 8), (1, 7), (2, 8), (3, 7), (1, 6), (-2, 9), (2, 9), (0, 9)]
        for x, yc in path[:crack]: px(im, CX + x, yc - y, "#FFFFFF" if glow > .8 else p["core"], .95)
        return to8(im)
    out["egg"] = [shot(rock=.10 * sin(i * .9) * exp(-((i - 60) / 9) ** 2) * 2, glow=.35 + .25 * sin(i / 100 * 4 * pi), y=0) for i in range(100)]
    out["tap"] = [shot(rock=.30 * sin(i * 1.1) * exp(-i / 8), glow=.5 + .8 * exp(-i / 6)) for i in range(24)]
    out["crack"] = [shot(rock=.34 * sin(i * 1.2) * exp(-i / 9), crack=7, glow=.7 + .5 * exp(-i / 6) + .1 * sin(i)) for i in range(24)]
    out["cracked"] = [shot(rock=.05 * sin(i * 1.3), crack=7, glow=.8 + .25 * sin(i / 50 * 6 * pi)) for i in range(50)]
    fr = []
    for i in range(36):                                                   # light floods out; the baby's own "grow" follows
        u = i / 36; cv = blank(); a = np.array(Image.fromarray(shot(rock=.12 * sin(i * 2.2), crack=12, glow=1 + 2.2 * u, burst=ease(max(0, u - .55) / .45)))).astype(float) / 255
        rays(cv, CX, 8, .3 + u * .8, 8, 4 + 30 * u, p["core"], .85 * u)
        halo(cv, CX, 8, 4 + 16 * u, "#FFFFFF", u); im = shrink(cv); e = np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], -1); im = e * (1 - im[..., 3:] * .8) + im * np.array([1, 1, 1, 1]); im[..., :] = np.clip(im, 0, 1); fr.append(to8(im))
    out["hatch"] = fr
    return out

# ---------------------------------------------------------------- the world: four times of day, full frame, 6 s loops
SKY = {
    "dawn": dict(sky=["#1B1440", "#4A2560", "#9A3F62", "#D9734F", "#F0A860"], far="#4A2A5E", near="#2A1E4A", ground=["#3E5A4A", "#15263A"], orb=(58, 9, 2.6, "#FFE2A0")),
    "day": dict(sky=["#0A3A78", "#0F5CA0", "#1C82B8", "#3FA6BE", "#7CC4B8"], far="#1F6A86", near="#14586A", ground=["#4FA04A", "#125040"], orb=(60, 3.5, 2.4, "#FFF2B0")),
    "dusk": dict(sky=["#120C38", "#331458", "#74205E", "#B83C50", "#E07A3C"], far="#3A1748", near="#1E1038", ground=["#33405A", "#0E1430"], orb=(12, 10.5, 3.0, "#FFB060")),
    "night": dict(sky=["#03041A", "#060A2C", "#0A1440", "#101E50", "#162A58"], far="#0C1840", near="#070F2A", ground=["#14404A", "#061420"], orb=(61, 4, 2.3, "#E8EEFF")),
}
def scene(name, n=150):
    c = SKY[name]; rnd = random.Random(4); fr = []; stars = [(rnd.randrange(72), rnd.randrange(9), rnd.random(), rnd.choice((1, 2, 3))) for _ in range(26)]
    flies = [(rnd.uniform(3, 69), rnd.uniform(8, 13), rnd.random(), rnd.choice((1, 2))) for _ in range(7)]
    clouds = [(rnd.uniform(0, 96), rnd.uniform(2, 6.5), rnd.uniform(6, 10), rnd.uniform(.9, 1.5)) for _ in range(5)]
    sky = ramp([hexc(x) for x in c["sky"]], YY / 14.5); tufts = [(x, rnd.uniform(.4, 1.6), rnd.random()) for x in np.arange(0, 72, 1.0)]
    far = 11.2 - 1.7 * np.sin(XX * .13 + 1) - .8 * np.sin(XX * .31); near = 12.8 - .9 * np.sin(XX * .10 + 3) - .5 * np.sin(XX * .27 + 2)
    for i in range(n):
        u = i / n; w = 2 * pi * u; cv = np.dstack([sky, np.ones_like(XX)]).copy(); ox, oy, r, oc = c["orb"]
        if name == "night":
            for k, (col, base, sp) in enumerate((("#1FE0A0", 3.4, 1), ("#8A4CFF", 5.2, -1), ("#28B8E8", 2.2, 1))):   # aurora
                y0 = base + 1.5 * np.sin(XX * .11 + sp * w + k * 2) + .8 * np.sin(XX * .23 - sp * w + k); d = YY - y0
                a = np.where(d < 0, np.exp(d * .9), np.exp(-d * 1.5)) * (.34 + .16 * np.sin(XX * .5 + 2 * sp * w + k)); over(cv, hexc(col), a * .75)
        halo(cv, ox, oy, r * 2.6, oc, .42 + .04 * sin(w)); disc(cv, ox, oy, r, oc, .96)
        if name == "night": disc(cv, ox + 1.1, oy - .6, r * .86, "#0A1238", .93)
        if name in ("day", "dawn", "dusk"):
            for x0, y0, rx, ry in clouds:
                x = (x0 + 96 * u) % 96 - 12; d = ((XX - x) / rx) ** 2 + ((YY - y0) / ry) ** 2; over(cv, hexc({"day": "#D8F0F4", "dawn": "#F0A0A0", "dusk": "#D0607A"}[name]), np.exp(-d * 1.6) * .42)
        over(cv, hexc(c["far"]), smooth(-.15, .15, YY - far) * .92); over(cv, hexc(c["near"]), smooth(-.15, .15, YY - near))
        blades = np.zeros_like(XX)
        for x, h, ph in tufts:
            s = .35 * sin(w * 2 + ph * 6 + x * .2); blades = np.maximum(blades, smooth(.55, .2, np.abs(XX - x - .5 - s * (14.6 - YY))) * smooth(14.2 - h - .3, 14.2 - h + .3, YY))
        gc = ramp([hexc(x) for x in (c["ground"][0], c["ground"][1])], (YY - 13) / 3); over(cv, gc, np.maximum(blades, smooth(13.9, 14.3, YY)))
        im = shrink(cv)
        if name in ("night", "dusk", "dawn"):
            for x, y, ph, f in stars: px(im, x, y, "#FFFFFF", (.75 if name == "night" else .28) * (.35 + .65 * (.5 + .5 * sin(w * f + ph * 6.28))))
        if name in ("night", "dusk"):
            for x, y, ph, f in flies:
                a = max(0, sin(w * f + ph * 6.28)); X, Y = x + 2.5 * sin(w + ph * 9), y + 1.2 * sin(w * 2 + ph * 5)
                px(im, X, Y, "#F4FF8A", .95 * a); [px(im, X + dx, Y + dy, "#C8E040", .22 * a) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        fr.append(to8(im))
    return {name: fr}

# ---------------------------------------------------------------- other places, for those who want another background
PLACES = ["forest", "meadow", "ocean", "space", "city", "rain", "snow", "sakura", "code", "pastel", "black"]
def fract(a): return a - np.floor(a)
def place(name, n=150):
    rnd = random.Random(sum(map(ord, name))); fr = []; bits = [(rnd.random(), rnd.random(), rnd.random(), rnd.choice((1, 1, 2))) for _ in range(40)]
    sky = lambda *c: np.dstack([ramp([hexc(x) for x in c], YY / 15.5), np.ones_like(XX)]).copy()
    hill = lambda cv, base, amp, f, ph, col, a=1.: over(cv, hexc(col), smooth(-.2, .2, YY - (base + amp * np.sin(XX * f + ph) + amp * .5 * np.sin(XX * f * 2.7 + ph * 2))) * a)
    def pines(cv, base, h, gap, seed, col):
        r = random.Random(seed); x = -2.
        while x < 74:
            t = h * r.uniform(.7, 1.2); w = np.clip((YY - (base - t)) / t, 0, 1) * (1.0 + t * .23); w = w * (.72 + .28 * fract((YY - base) * .5)); over(cv, hexc(col), smooth(.35, -.35, np.abs(XX - x) - w) * (YY > base - t) * (YY < base + 1)); x += gap * r.uniform(.7, 1.3)
    glyph = {(c, r): rnd.random() for c in range(24) for r in range(6)}
    houses = []; x = 0
    while x < 72: w = rnd.choice((4, 5, 6, 7)); houses.append((x, w, rnd.uniform(4, 11), rnd.random())); x += w + rnd.choice((0, 1))
    for i in range(n):
        u = i / n; w = 2 * pi * u; dots = []
        if name == "forest":
            cv = sky("#0E3B34", "#1F6B4A", "#58A860", "#B8D878"); halo(cv, 52, 3, 13, "#F8FFC0", .5 + .05 * sin(w))
            pines(cv, 13, 8.5, 5, 3, "#2F7A52"); over(cv, hexc("#C8F0A0"), np.clip(.5 + .5 * np.sin(XX * .22 + YY * .35 + .5 * sin(w)), 0, 1) ** 6 * .22 * (YY < 13)); pines(cv, 14.5, 11, 9, 8, "#124A38"); hill(cv, 13.6, .5, .3, 1, "#0B3024"); over(cv, hexc("#3E8A3A"), np.exp(-np.abs(YY - 13.6) * 2) * .5)
            dots = [(a * 72 + 3 * sin(w * f + c * 6), 5 + b * 9 + sin(w * f + a * 9), "#F0FF90", max(0, sin(w * f + c * 6.28))) for a, b, c, f in bits[:14]]
        elif name == "meadow":
            cv = sky("#6CC8F0", "#A0E0F0", "#D8F4E0", "#F4FAC8"); halo(cv, 12, 3, 8, "#FFFFE0", .7)
            for a, b, c, f in bits[:5]: xx = (a * 96 + 96 * u) % 96 - 12; over(cv, hexc("#FFFFFF"), np.exp(-(((XX - xx) / 7) ** 2 + ((YY - 2 - b * 4) / 1.3) ** 2) * 1.5) * .8)
            hill(cv, 10.6, 1.2, .10, 0, "#8FD468"); hill(cv, 12.2, .9, .13, 2, "#5CBC4C"); hill(cv, 14, .4, .2, 4, "#3A9A40")
            dots = [(a * 72, 11.8 + b * 3.6, ("#FFFFFF", "#FFE45C", "#FF8FB8", "#C8A0FF")[int(c * 4)], .95) for a, b, c, f in bits[:22]]
        elif name == "ocean":
            cv = sky("#1CA0B8", "#0E6E9C", "#0A4478", "#071F48"); r = np.clip(.5 + .5 * np.sin(XX * .28 + YY * .30 + sin(w)) * np.sin(XX * .11 - w + 1), 0, 1) ** 3; over(cv, hexc("#A8F8F0"), r * np.exp(-YY / 7) * .55)
            hill(cv, 14, .7, .16, 1, "#C8A870", .55)
            for a, b, c, f in bits[20:32]: hx = 72 * a; h = 3 + 5 * b; over(cv, hexc("#1E8A5C" if c < .6 else "#D8507A"), smooth(.9, .3, np.abs(XX - hx - .9 * np.sin(YY * .7 + w + c * 6))) * (YY > 15.5 - h) * .9)
            for a, b, c, f in bits[32:36]:
                xx = (a * 90 + 90 * u * f) % 90 - 9; yy = 3 + b * 7 + .6 * sin(w * 2 + c * 6); col = ("#FFB040", "#FFE070", "#FF7A6A")[int(c * 3)]; over(cv, hexc(col), smooth(1.15, .8, np.sqrt(((XX - xx) / 2.0) ** 2 + ((YY - yy) / 1.1) ** 2))); over(cv, hexc(col), smooth(.3, -.3, np.abs(YY - yy) - np.clip((xx - 1.6 - XX) * .9, 0, 1.5)) * (XX < xx - 1.4) * (XX > xx - 3.6) * .9)
            dots = [(a * 72 + .8 * sin(w * 2 + c * 6), 15 - 16 * fract(np.array(b + u * f)), "#D8FFFF", .55) for a, b, c, f in bits[:14]]
        elif name == "space":
            cv = sky("#05030F", "#0B0620", "#0A0A28", "#05030F")
            for k, (col, cx, cy, rx) in enumerate((("#7A2CC8", 22, 6, 16), ("#1C5CD0", 40, 10, 18), ("#D03C8C", 30, 12, 9))): over(cv, hexc(col), np.exp(-(((XX - cx - 2 * sin(w + k)) / rx) ** 2 + ((YY - cy - .16 * (XX - cx)) / 4.2) ** 2) * 1.4) * (.42 + .1 * np.sin(XX * .5 + YY * .7 + w + k)))
            halo(cv, 60, 6.5, 8, "#F0A860", .35); d = np.sqrt((XX - 60) ** 2 + (YY - 6.5) ** 2); over(cv, ramp([hexc("#FFE0A0"), hexc("#E08848"), hexc("#7A3048")], np.clip((XX + YY - 61) / 11 + .06 * np.sin(YY * 3), 0, 1)), smooth(4.3, 3.7, d))
            e = np.sqrt(((XX - 60) + .25 * (YY - 6.5)) ** 2 + (((YY - 6.5) + .22 * (XX - 60)) * 4) ** 2); over(cv, hexc("#F8DCA8"), smooth(1.0, .4, np.abs(e - 7.3)) * np.where((YY - 6.5 + .22 * (XX - 60) < 0) & (d < 4), 0, .85))
            dots = [(a * 72, b * 16, ("#FFFFFF", "#C0D8FF", "#FFE0C0")[int(c * 3)], .2 + .7 * (.5 + .5 * sin(w * f + c * 6.28))) for a, b, c, f in bits]
            if u < .16: k = u / .16; dots += [(8 + 44 * k - j * 1.4, 1 + 8 * k - j * .26, "#FFFFFF", (1 - j / 8) * sin(pi * k)) for j in range(8)]
        elif name == "city":
            cv = sky("#0A0A24", "#241248", "#5C1E68", "#C0406C"); halo(cv, 50, 12, 14, "#FF7A9C", .4); disc(cv, 60, 4, 2.2, "#FFE8D0", .95)
            for k, (hx, hw, hh, c) in enumerate(houses): over(cv, hexc("#3A1C58"), ((XX >= hx - 3) & (XX < hx - 3 + hw) & (YY > 15 - hh * 1.05)) * .8)
            for k, (hx, hw, hh, c) in enumerate(houses):
                hh *= .72; over(cv, hexc("#0E0A22"), ((XX >= hx) & (XX < hx + hw) & (YY > 15 - hh)) * 1.)
                for wx in range(hx + 1, hx + hw - 1, 2):
                    for wy in range(int(16 - hh) + 1, 15, 2):
                        q = random.Random(wx * 31 + wy).random()
                        if q < .6: dots.append((wx, wy, "#FFD070" if q < .42 else "#70E0FF", .85 if q > .06 or fract(np.array(u + q * 12)) < .6 else .1))
            for k in range(4): dots.append(((k * 19 + 72 * u * 2) % 76 - 2, 15, "#FF5050", .9)); dots.append((74 - (k * 23 + 72 * u) % 76, 15, "#FFFFFF", .9))
        elif name == "rain":
            cv = sky("#1A2634", "#2C4254", "#4A6474", "#5E7A84"); over(cv, hexc("#0E1822"), np.clip(.5 + .5 * np.sin(XX * .16 + w) * np.sin(XX * .07 + 2), 0, 1) * np.exp(-YY / 3) * .6); hill(cv, 11.5, 1.1, .11, 2, "#243A48"); hill(cv, 14, .3, .3, 1, "#15242E")
            for a, b, c, f in bits[:30]:
                y = 20 * fract(np.array(b + u * (5 + f))) - 3; dots += [(a * 76 - y * .22 - j * -.2, y - j, "#C0E4F4", .55 - .15 * j) for j in range(3) if y - j < 14]
            dots += [(a * 72 + dx * k * 2.2, 14.6, "#D8F0FF", .6 * (1 - k)) for a, b, c, f in bits[:16] for k in [float(fract(np.array(c + u * 6)))] for dx in (-1, 1)]
        elif name == "snow":
            cv = sky("#5C84B4", "#90B4D4", "#C4D8E8", "#ECF2F8"); hill(cv, 9.5, 1.6, .12, 1, "#A8C4DC"); pines(cv, 13, 6.5, 7, 5, "#4C7A8C"); pines(cv, 14.5, 8, 13, 9, "#2C5868"); hill(cv, 13.4, .6, .15, 3, "#FFFFFF"); over(cv, hexc("#B8D0EC"), smooth(14, 16, YY) * .5)
            dots = [((a * 72 + 2.2 * sin(w * f + c * 6)) % 72, 17 * fract(np.array(b + u * f)) - 1, "#FFFFFF", .6 + .4 * c) for a, b, c, f in bits[:34]]
        elif name == "sakura":
            cv = sky("#F0A8C8", "#F8C4D4", "#FCE0DC", "#FFF0DC"); halo(cv, 36, 13, 17, "#FFFFF0", .5); hill(cv, 11, 1.4, .10, 1, "#D8A0C4"); hill(cv, 14, .5, .2, 2, "#8CBC78")
            over(cv, hexc("#6A3C48"), smooth(.9, .2, np.abs(XX - 64 - 1.2 * np.sin(YY * .3))) * (YY > 4)); over(cv, hexc("#6A3C48"), smooth(.7, .1, np.abs(YY - 5 - (66 - XX) * .12)) * (XX > 52) * (XX < 65))
            for a, b, c, f in bits[:16]: over(cv, hexc(("#FF8CB4", "#FFB0CC", "#F46C9C")[int(c * 3)]), np.exp(-((XX - 50 - 24 * a - .2 * sin(w)) ** 2 + (YY - .5 - 5 * b) ** 2) / 2.6) * .9)
            dots = [((a * 80 - 40 * u * f + 2 * sin(w * 2 + c * 6)) % 80 - 4, 17 * fract(np.array(b + u * f)) - 1, ("#FF6C9C", "#FFFFFF", "#FF94B8")[int(c * 3)], .9) for a, b, c, f in bits[:20]]
        elif name == "code":
            cv = sky("#010603", "#021008", "#021408", "#010603")
            for col in range(24):
                a, b, c, f = bits[col]; head = 26 * float(fract(np.array(b + u * f)))
                for r in range(16):
                    k = head - r
                    if 0 <= k < 11 and random.Random(col * 97 + r).random() < .8: dots.append((col * 3 + (random.Random(r * 7 + col).random() > .5), r, "#E0FFE8" if k < 1 else "#20E060", 1. if k < 1 else (1 - k / 11) ** 1.4 * .75))
        elif name == "pastel":
            cv = sky("#F8E8F4", "#F0ECFC", "#E4F0FC", "#E8F8F0")
            for k, col in enumerate(("#FFC0D8", "#C4B8FF", "#A8DCFF", "#B4F0D0", "#FFE0A8")): over(cv, hexc(col), np.exp(-(((XX - 7 - 14.5 * k - 6 * sin(w + k * 2)) / 11) ** 2 + ((YY - 8 - 5 * sin(w + k * 1.7)) / 7) ** 2) * 1.5) * .85)
        else:
            cv = sky("#000000", "#000000"); over(cv, hexc("#20203A"), np.exp(-((YY - 15.8) ** 2) / 1.2) * .8)
        im = shrink(cv)
        for x, y, col, a in dots:
            if -1 < x < 73 and -1 < y < 16.5 and a > .01: px(im, float(x), float(y), col, float(min(1, a)))
        fr.append(to8(im))
    return {name: fr}

def pack(job):
    kind, *a = job; sys.path.insert(0, str(Path(os.environ["FIRMWARE"]) / "scripts")); from seq2anim import BSBAnimConverter
    sec = (place if a[0] in PLACES else scene)(a[0]) if kind == "scene" else egg(a[0]) if kind == "egg" else {a[0]: signs.ground(a[0])} if kind == "sign" else {k: signs.actor(k, a[0]) for k in signs.SIGNS} if kind == "signer" else clothes(a[0]) if kind == "wear" else sections(*a)
    name = "_".join([kind] + a); OUT.mkdir(parents=True, exist_ok=True); frames = [f for s in sec.values() for f in s]; meta = []; at = 0
    for k, v in sec.items(): meta.append(dict(name=k, start=at, end=at + len(v) - 1)); at += len(v)
    with tempfile.TemporaryDirectory() as t:
        for i, f in enumerate(frames): Image.fromarray(f, "RGBA").save(f"{t}/{i}.png", compress_level=1)
        Path(t, "meta.json").write_text(json.dumps(dict(fps=FPS, color_mode="rgb888" if kind in ("scene", "sign") else "argb8888", sections=meta))); BSBAnimConverter().convert_dir(Path(t), OUT / f"{name}.anim")
    if len(sys.argv) > 1: np.savez_compressed(f"{sys.argv[1]}/{name}.npz", **{k: np.stack(v) for k, v in sec.items()})
    return name, len(frames), (OUT / f"{name}.anim").stat().st_size, {k: len(v) for k, v in sec.items()}
if __name__ == "__main__":
    only = os.environ.get("ONLY"); jobs = [("scene", s) for s in list(SKY) + PLACES] + [("egg", p) for p in PALETTES] + [("glim", p, s) for p in PALETTES for s in STAGES] + [("sign", s) for s in signs.SIGNS] + [("signer", p) for p in PALETTES] + [("wear", s) for s in STAGES]
    jobs = [j for j in jobs if not only or only in "_".join(j)]
    for s in signs.SIGNS:
        if signs.SIGNS[s][3]: Image.fromarray(signs.letters(s)).save(OUT.parent / f"images/word_{s}.png", optimize=True)
    with Pool(8) as pool:
        for r in pool.imap_unordered(pack, jobs): print(r[0], r[1], "frames", r[2], "bytes", flush=True)
