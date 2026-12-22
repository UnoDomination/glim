"""The signs: the whole front display, full of color, with letters as large as fit and a small Glim that acts it out.
Three layers, so that Glim can also write on them: a ground, the letters and the actor (app/src/signs.js)."""
from math import sin, cos, pi, exp
from jelly import *
# 5x7 capitals with two-pixel stems, stretched to the height that is free: the middle rows repeat, the corners stay.
GLYPH = {
 "A": [".###.", "##.##", "##.##", "#####", "##.##", "##.##", "##.##"], "B": ["####.", "##.##", "##.##", "####.", "##.##", "##.##", "####."],
 "C": [".####", "##...", "##...", "##...", "##...", "##...", ".####"], "D": ["####.", "##.##", "##.##", "##.##", "##.##", "##.##", "####."],
 "E": ["#####", "##...", "##...", "####.", "##...", "##...", "#####"], "F": ["#####", "##...", "##...", "####.", "##...", "##...", "##..."],
 "H": ["##.##", "##.##", "##.##", "#####", "##.##", "##.##", "##.##"], "I": ["##", "##", "##", "##", "##", "##", "##"],
 "K": ["##.##", "##.##", "####.", "###..", "####.", "##.##", "##.##"], "L": ["##..", "##..", "##..", "##..", "##..", "##..", "####"],
 "M": ["##...##", "###.###", "#######", "##.#.##", "##...##", "##...##", "##...##"], "N": ["##..##", "###.##", "######", "##.###", "##..##", "##..##", "##..##"],
 "O": [".###.", "##.##", "##.##", "##.##", "##.##", "##.##", ".###."], "P": ["####.", "##.##", "##.##", "####.", "##...", "##...", "##..."],
 "R": ["####.", "##.##", "##.##", "####.", "##.##", "##.##", "##.##"], "S": [".####", "##...", "##...", ".###.", "...##", "...##", "####."],
 "T": ["######", "..##..", "..##..", "..##..", "..##..", "..##..", "..##.."], "U": ["##.##", "##.##", "##.##", "##.##", "##.##", "##.##", ".###."],
 "W": ["##...##", "##...##", "##...##", "##.#.##", "#######", "###.###", "##...##"], "Y": ["##.##", "##.##", "##.##", ".###.", "..#..", "..#..", "..#.."],
 "!": ["##", "##", "##", "##", "##", "..", "##"], " ": ["..", "..", "..", "..", "..", "..", ".."],
}
def tall(rows, h):
    """Stretches a letter: rows that are the same as a neighbour, or stems, are repeated; bars are not."""
    out = list(rows)
    spots = [1, 5] if rows != GLYPH["!"] else [1, 2]
    while len(out) < h:
        k = len(out) - 7
        at = 1 if k % 2 == 0 else len(out) - 2
        out.insert(at, out[at])
    return out[:h]
def spread(text, room):
    """Pixels between letters: two if that still fits."""
    return 2 if width(text) + len(text) - 1 <= room else 1
def write(im, text, x, y, h, col, shade, gap=1):
    for dx, dy, c in ((1, 1, shade), (0, 0, col)):
        at = x
        for ch in text:
            g = tall(GLYPH[ch], h)
            for j, row in enumerate(g):
                for i, p in enumerate(row):
                    if p == "#": px(im, at + i + dx, y + j + dy, c, .75 if dx else 1.)
            at += len(g[0]) + gap
width = lambda t: sum(len(GLYPH[c][0]) + 1 for c in t) - 1


# name: dark edge, middle, bright edge of the ground; letters; their shadow; the lines
SIGNS = {
 "oncall": (("#7A0016", "#D8102C", "#FF4A3C"), "#FFFFFF", "#5A0010", ["ON A CALL"]),
 "quiet": (("#4A0A6E", "#8A1CC8", "#D848E8"), "#FFFFFF", "#33064E", ["DO NOT", "DISTURB"]),
 "deep": (("#0A1C78", "#1C48D8", "#38A0FF"), "#FFFFFF", "#081454", ["DEEP WORK"]),
 "soon": (("#8A3A00", "#F08000", "#FFC02C"), "#2A0E00", "#FFE08A", ["BACK SOON"]),
 "lunch": (("#0A5A3A", "#12A860", "#7CE05C"), "#FFFFFF", "#06402A", ["AT LUNCH"]),
 "hi": (("#B01060", "#FF4C94", "#FFA05C"), "#FFFFFF", "#7A0A44", ["SAY HELLO!"]),
 "free": (("#006A70", "#00A89C", "#5CD88C"), "#FFFFFF", "#00484E", ["FREE", "TO TALK"]),
 "own": (("#1A1470", "#4A38E0", "#8C6CFF"), "#FFFFFF", "#100C4A", []),
}
WIDE = 18   # of the actor's picture
def ground(name, n=100):
    """A gradient that leans, with a slow band of light through it."""
    cols = SIGNS[name][0]; out = []
    for i in range(n):
        u = i / n; w = 2 * pi * u; cv = blank(); t = np.clip((XX / 72) * .85 + (1 - YY / 16) * .25 + .05 * np.sin(XX * .09 + w), 0, 1)
        cv[..., :3] = ramp([hexc(c) for c in cols], t); cv[..., 3] = 1
        over(cv, hexc("#FFFFFF"), np.exp(-(((XX + .7 * YY) - (-14 + 116 * u)) / 5.) ** 2) * .20)
        over(cv, hexc(cols[0]), smooth(14.4, 16, YY) * .5); over(cv, hexc("#FFFFFF"), smooth(1.2, 0, YY) * .22); out.append(to8(shrink(cv)))
    return out
def letters(name):
    _, ink, shade, lines = SIGNS[name]; im = np.zeros((H, W, 4))
    for k, l in enumerate(lines):
        g = spread(l, 53); w = width(l) + (len(l) - 1) * (g - 1); write(im, l, 17 + (54 - w) // 2, 2 if len(lines) == 1 else 8 * k, 12 if len(lines) == 1 else 7, ink, shade, g)
    return to8(im)
def actor(name, pal, n=100):
    """Glim, 18 pixels wide, doing what the sign says."""
    p = PALETTES[pal]; out = []
    for i in range(n):
        u = i / n; w = 2 * pi * u; blink = i in (40, 41, 42, 86, 87); k = dict(mood="blink" if blink else "open", mouth="smile", look=0, y=0., sq=.04 * sin(w * 4), lean=0., bulb=.6, sway=.8, ph=w * 4, glow=.7); q = []
        if name == "oncall":
            k.update(sq=.05 * sin(w * 8), mouth="o" if (i // 5) % 2 and i % 50 < 34 else "smile")
            q += [(x, 6 if 5 < x < 10 else 7, "#FFFFFF", 1) for x in (3, 4, 5, 10, 11, 12)] + [(x, 5, "#FFFFFF", 1) for x in range(5, 11)] + [(x, y, "#FFFFFF", 1) for x in (1, 14) for y in (8, 9, 10)] + [(2, y, "#28203C", 1) for y in (8, 9, 10)] + [(13, y, "#28203C", 1) for y in (8, 9, 10)] + [(2, 12, "#FFFFFF", 1), (3, 13, "#FFFFFF", 1), (4, 14, "#FF4040" if (i // 12) % 2 else "#FFD0D0", 1)]
        elif name == "quiet":
            k.update(sq=-.10 + .05 * sin(w * 2), mood="sleep", sway=2., bulb=.1, glow=.3)
        elif name == "deep":
            k.update(lean=.07 * sin(w * 4), sq=.05 * sin(w * 8), mood="happy", glow=.9)
            q += [(x, 6, "#FFD24A", 1) for x in (3, 4, 11, 12)] + [(x, 5, "#FFD24A", 1) for x in range(5, 11)] + [(x, y, c, 1) for x, c in ((1, "#FFD24A"), (2, "#B87800"), (13, "#B87800"), (14, "#FFD24A")) for y in (8, 9, 10)]
        elif name == "soon":
            k.update(y=1.4 * abs(sin(w * 6)), sq=.08 * sin(w * 12), lean=.10, look=1, sway=-1.4)
            q += [(x, y, "#FFFFFF", .8 * abs(sin(w * 6 + j))) for j, (x, y) in enumerate(((0, 14), (0, 11), (1, 8)))]
        elif name == "lunch":
            k.update(mood="happy", mouth="wide" if (i // 5) % 2 else "smile", sq=.06 * sin(w * 10))
            bite = int(3 * u); q += [(12 + x - (j in (0, 4)), 10 + j, c, 1) for j, c in enumerate(("#E8A040", "#58C840", "#F04838", "#FFD868", "#E8A040")) for x in range(5 + (j in (0, 4)) - bite)]
        elif name == "hi":
            h = abs(sin(w * 4)); k.update(y=2. * h, sq=.12 * h - .06, mood="happy", mouth="wide", bulb=1, sway=1.4 * sin(w * 8))
        elif name == "free": k.update(mouth="o" if (i // 6) % 2 and i % 50 < 30 else "smile", look=1)
        else: k.update(mood="happy" if i % 50 < 20 else k["mood"], sq=.05 * sin(w * 6))
        cx = 8; ry = 5.0 * (1 + k["sq"]); rx = 5.9 * (1 - k["sq"] * .55); by = 15.4 - k["y"]; cv = blank()
        over(cv, hexc("#000018"), np.exp(-(((XX - cx) / (rx * 1.25)) ** 2 + ((YY - 15.4) / 1.1) ** 2) * 1.3) * .5)
        m = blank(); antenna(m, cx + k["lean"] * 2, by - 1.76 * ry, 1.8, k["sway"], p, k["bulb"]); body(m, [(cx, by, rx, ry)], p, k["lean"], .5, k["ph"], k["glow"])
        # a dark line around it, so that it stands out on every color
        big = np.maximum.reduce([np.roll(np.roll(m[..., 3], a, 0), b, 1) for a, b in ((5, 0), (-5, 0), (0, 5), (0, -5), (4, 4), (-4, 4), (4, -4), (-4, -4))])
        over(cv, hexc("#0A0428"), big * .55); cv = m + cv * (1 - m[..., 3:]); im = shrink(cv)
        face(im, "kid", cx + k["lean"], by, ry, p, k["mood"], k["look"], 0, k["mouth"])
        for x, y, c, a in q: px(im, x, y, c, a)
        if name == "quiet":
            for t0 in (0, .5): t = (u * 2 + t0) % 1; sprite(im, "z", 12 + 1.5 * t, 8 - 9 * t, min(1, 3 * (1 - t)) * min(1, 6 * t))
        if name == "hi":
            for x, t0 in ((0, 0.), (13, .33), (12, .83)):
                t = (u * 2 + t0) % 1
                for j, row in enumerate(("#.#", "###", ".#.")):
                    for e, ch in enumerate(row): ch == "#" and px(im, x + e, 8 - 9 * t + j, "#FFFFFF", min(1, 3 * (1 - t)))
        if name == "free":
            for e in range(3): px(im, 13 + e * 2, 3, "#FFFFFF", 1. if (i // 8) % 4 > e else .3)
        out.append(to8(im)[:, :WIDE])
    return out
if __name__ == "__main__":   # a picture of them all:   python signs.py <file> [color]
    import sys; from multiprocessing import Pool; from PIL import Image
    pal = sys.argv[2] if len(sys.argv) > 2 else "aqua"
    with Pool(6) as pool: gs = pool.starmap(ground, [(k, 4) for k in SIGNS]); ac = pool.starmap(actor, [(k, pal, 20) for k in SIGNS])
    o = Image.new("RGB", (72 * 8 * 2 + 10, len(SIGNS) * 138), (30, 30, 30))
    for r, k in enumerate(SIGNS):
        for c, (a, b) in enumerate(((1, 3), (2, 13))):
            im = Image.fromarray(gs[r][a]); im.alpha_composite(Image.fromarray(ac[r][b].copy())); im.alpha_composite(Image.fromarray(letters(k))); o.paste(im.convert("RGB").resize((576, 128), 0), (c * 586, r * 138))
    o.save(sys.argv[1])
