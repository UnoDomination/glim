"""Glim's sounds, synthesised: soft round bleeps with a little slide, like a jelly. Raw 16-bit mono at 44.1 kHz."""
import numpy as np; from pathlib import Path
R = 44100; OUT = Path(__file__).parent.parent / "app/src/sounds"; OUT.mkdir(parents=True, exist_ok=True)
def note(f0, f1, ms, vol=.5, vib=0., bright=.25, bend=1.):
    n = int(R * ms / 1000); t = np.arange(n) / R; u = np.linspace(0, 1, n) ** bend; f = f0 * (f1 / f0) ** u * (1 + vib * np.sin(2 * np.pi * 14 * t)); ph = 2 * np.pi * np.cumsum(f) / R
    env = np.minimum(1, np.arange(n) / (R * .006)) * np.exp(-3.2 * np.linspace(0, 1, n)) * np.minimum(1, (n - np.arange(n)) / (R * .008))
    return vol * env * (np.sin(ph) + bright * np.sin(2 * ph) + bright * .4 * np.sin(3 * ph)) / (1 + bright * 1.4)
def seq(*parts, gap=0):
    out = [];
    for p in parts: out += [p, np.zeros(int(R * gap / 1000))]
    return np.concatenate(out)
def save(name, x): (OUT / f"{name}.snd").write_bytes((np.clip(np.concatenate([x, np.zeros(R // 50)]), -1, 1) * 30000).astype("<i2").tobytes())
C, D, E, G, A, C2, E2, G2 = 523, 587, 659, 784, 880, 1047, 1319, 1568
save("tap", note(300, 210, 70, .6)); save("crack", seq(note(900, 200, 40, .6, bright=.9), note(1300, 260, 60, .5, bright=.9), gap=20))
save("hatch", seq(*[note(f, f * 1.03, 95, .5) for f in (C, E, G, C2)], note(E2, E2 * 1.06, 380, .5, .02)))
save("grow", seq(*[note(f, f * 1.02, 85, .5) for f in (G, A, C2, E2, G2)], note(2093, 2110, 480, .45, .02)))
save("eat", seq(note(420, 760, 80, .5), note(380, 700, 70, .5), note(460, 900, 110, .5), gap=45))
save("no", seq(note(420, 330, 130, .5), note(330, 220, 230, .5), gap=20)); save("learned", seq(note(G, G, 80), note(C2, C2, 80), note(E2, E2, 80), note(G2, G2 * 1.01, 300, .5, .015)))
save("baby", seq(note(900, 1250, 70, .4), note(1200, 960, 90, .4), gap=15)); save("kid", seq(note(640, 860, 70, .42), note(760, 980, 90, .42), gap=15)); save("adult", seq(note(470, 590, 75, .45), note(620, 540, 95, .45), gap=15))
save("jump", note(320, 1100, 230, .5, bend=.8)); save("spin", note(500, 900, 420, .42, .16)); save("melt", note(700, 170, 520, .5, .03)); save("split", seq(note(500, 1000, 90, .5), note(500, 1000, 90, .5), gap=60))
save("rainbow", seq(*[note(f, f, 60, .4) for f in (C, D, E, G, A, C2, E2)])); save("sing", seq(*[note(f, f * 1.005, d, .45, .012) for f, d in ((E, 150), (G, 150), (A, 150), (G, 150), (C2, 380))]))
