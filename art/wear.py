"""What Glim wears. Drawn alone, on nothing, and moved exactly as the body moves in each animation: so one set of clothes
fits all three colors, and the app lays it over the pet (app/src/main.js, dress)."""
import numpy as np
from jelly import px, sprite, EYES
RED, DRED, WHITE, GREY, DARK, GOLD, DGOLD = "#F0384C", "#A01838", "#FFFFFF", "#C4CCE0", "#1C1838", "#FFD24A", "#C88410"
NAMES = ["phones", "headset", "scarf", "umbrella", "shades", "nightcap", "santa", "party", "witch", "chef", "wizard", "glasses", "band", "crown"]
def draw(im, name, stage, cx, by, rx, ry, look, u):
    """cx, by: the middle and the bottom of the body; u: how far into the animation, 0 to 1."""
    if ry < 2.6: return
    w, g, eh = EYES[stage]; c = int(round(cx)); ey = int(round(by - ry * 1.02 - eh / 2 + .3)); top = int(round(by - 1.8 * ry)); R = int(round(rx)); big = stage == "adult"; base = int(round(by))
    # x counts from the middle outwards and is mirrored: 0 is the pixel beside the middle, on each side
    def two(x, y, col, a=1., dx=0):
        for s in (x, -1 - x): px(im, c + s + dx, y, col, a)
    def row(n, y, col, dx=0):
        for x in range(n): two(x, y, col, 1., dx)
    if name in ("phones", "headset"):
        a, b = (GOLD, DGOLD) if name == "phones" else (WHITE, GREY); n = R - 2
        row(n - 1, top - 1, a); two(n - 1, top, a); two(n, top + 1, a); two(n + 1, top + 2, b) if big else None
        for y in range(ey - (1 if big else 0), ey + 3): two(R - 1, y, b); two(R, y, a)
        if name == "headset":
            s = -R; px(im, c + s, ey + 3, WHITE); px(im, c + s + 1, ey + 4, WHITE); px(im, c + s + 2, ey + 4, WHITE); px(im, c + s + 3, ey + 4, "#FF4040" if int(u * 8) % 2 else "#FFB0B0")
    elif name == "scarf":
        y = min(base - 3, ey + eh + 1); row(R - (0 if big else 0), y, RED); row(R - 1, y + 1, DRED)
        for x in range(-R, R, 3): px(im, c + x, y, WHITE)
        s = c + R - 3; sw = 1 if int(u * 6) % 2 else 0; px(im, s, y + 2, RED); px(im, s + 1, y + 2, RED); px(im, s + sw, y + 3, WHITE); px(im, s + 1 + sw, y + 3, RED)
    elif name == "umbrella":
        n = R + (2 if big else 1); y = max(0, top - (3 if stage != "adult" else 4)); row(1, y, WHITE)
        for k, m in ((1, n - 4), (2, n - 1), (3, n)):
            for x in range(m): two(x, y + k, (RED if (x // 2) % 2 == 0 else "#FFF0F0"))
        for x in range(0, n, 2): two(x, y + 4, DRED if (x // 2) % 2 == 0 else GREY, .9)
        for yy in range(y + 4, base - 2): px(im, c + R, yy, GREY)
        px(im, c + R + 1, base - 2, GREY)
        for k in range(3): v = (u * 4 + k * .37) % 1; px(im, c + (-n - 1, n + 1, -n - 2)[k], 4 + 11 * v, "#90D8FF", .9)
    elif name == "shades":
        n = w + 1 + (1 if big else 0)
        for x in range(g): two(x, ey, DARK, 1., look)
        for x in range(g - (1 if big else 0), g + n):
            for y in range(ey, ey + eh + (0 if big else 0)): (y == ey + eh - 1 and big and x in (g - 1, g + n - 1)) or two(x, y, DARK, 1., look)
        for s in (g, -g - n + 1): px(im, c + look + s, ey + eh - 2, WHITE); big and px(im, c + look + s + 1, ey, "#7AA0FF")
    elif name == "glasses":
        for s in (1, -1):
            f = (lambda k: k) if s > 0 else (lambda k: -1 - k)
            for x in range(g - 1, g + w + 1):
                for y in range(ey - 1, ey + eh + 1):
                    if x in (g - 1, g + w) or y in (ey - 1, ey + eh):
                        if not (x in (g - 1, g + w) and y in (ey - 1, ey + eh)): px(im, c + look + f(x), y, WHITE)
        for x in range(max(1, g - 1)): two(x, ey, WHITE, 1., look)
    elif name == "band":
        y = ey - 2; row(R - 1, y, WHITE); row(R - 1, y - 1, RED); px(im, c + R - 1, y + 1, RED); px(im, c + R, y + (2 if int(u * 6) % 2 else 1), WHITE)
        v = (u * 3) % 1; px(im, c - R, ey - 2 + 5 * v, "#90E8FF", 1 - v)
    elif name in ("nightcap", "santa"):
        a, b = ("#5C6CF8", "#3844B8") if name == "nightcap" else (RED, DRED); n = 5 if big else 4 if stage == "kid" else 3; y = top + 1
        row(n, y, WHITE); row(n - 1, y - 1, a)
        for x in range(-n + 2, n): px(im, c + x, y - 2, a if x < n - 1 else b)
        for x in range(0, n + 1): px(im, c + x, y - 3, a if x < n else b)
        px(im, c + n + 1, y - 2, b); px(im, c + n + 2, y - 1, WHITE if name == "santa" else GOLD); px(im, c + n + 1, y - 1, WHITE if name == "santa" else GOLD); px(im, c + n + 2, y, GREY if name == "santa" else DGOLD); px(im, c + n + 1, y, WHITE if name == "santa" else GOLD)
        if name == "nightcap": px(im, c - 2, y - 1, GOLD); px(im, c + 1, y - 2, WHITE)
    elif name in ("party", "wizard", "witch"):
        y = top + 1; cols = dict(party=("#FF5CA8", "#FFE060"), wizard=("#5038D8", "#8068FF"), witch=("#7038B8", "#9A5CE8"))[name]; n = 4 if big else 3
        if name == "party":
            for k in range(5): row(max(1, n - 1 - k * (n - 1) // 4), y - k, cols[1] if (k + int(u * 4)) % 2 else cols[0])
            row(1, max(0, y - 5), WHITE)
        else:
            row(n + 2, y, cols[0]); row(n, y - 1, GOLD if name == "wizard" else "#FF8A1C")
            for k in range(2, 5):
                m = max(1, n - k + 1)
                for x in range(-m, m): px(im, c + x + (k - 2 if k > 3 else 0), y - k, cols[1] if x < 0 else cols[0])
            if name == "wizard": px(im, c + (-2 if int(u * 4) % 2 else 1), y - 2, "#FFFFFF"); two(R, y - 3 + int(u * 4) % 2 * 2, GOLD, .9)
    elif name == "chef":
        n = 4 if big else 3; y = top + 1; row(n, y, GREY); row(n, y - 1, WHITE); row(n + 1, y - 2, WHITE); row(n + 1, y - 3, WHITE); row(n - 1, y - 4, WHITE); px(im, c - n + 1, y - 2, GREY); px(im, c + 1, y - 2, GREY)
    elif name == "crown":
        n = 4 if big else 3; y = top + 1; row(n, y, DGOLD); row(n, y - 1, GOLD)
        for x in range(-n, n): px(im, c + x, y - 2, GOLD if (x + n) % 3 != 1 else "#00000000"[:7], 1. if (x + n) % 3 != 1 else 0.)
        for x in (-n, 0 if n % 2 else -1, n - 1): px(im, c + x, y - 3, GOLD)
        two(0, y - 1, "#FF3B6F"); two(n - 1, y - 1, "#38D0FF"); k = int(u * 6) % 3; px(im, c + (-n, 0, n - 1)[k], y - 3, WHITE)
