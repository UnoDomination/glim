"""Trains Glim's brain with the exact integer arithmetic the bar uses, and exports it.

    python train.py brain 12000
"""
import sys, json, math, random, time
from pathlib import Path
import torch, torch.nn as nn, torch.nn.functional as F
import corpus
KIND = sys.argv[1]; STEPS = int(sys.argv[2])
CFG = dict(d=64, h=4, ff=128, L=2, T=28)
D, H, FFN, L, T = (CFG[k] for k in ("d", "h", "ff", "L", "T")); DH = D // H
WMAX, XMAX, XS = 15, 63, 16          # weights -15..15, activations -63..63, 16 steps to a unit
torch.manual_seed(7); rnd = random.Random(7)
dev = "mps"

def ste(x, q): return x + (q - x).detach()
def qx(x, lo=-XMAX): return ste(x, torch.clamp(torch.round(x * XS), lo, XMAX) / XS)
def rms(x): return x / torch.sqrt((x * x).mean(-1, keepdim=True) + 1e-5)

class QMat(nn.Module):
    def __init__(s, nin, nout):
        super().__init__(); s.w = nn.Parameter(torch.randn(nout, nin) * nin ** -.5)
    def ints(s):
        # One scale for the matrix. The largest row sum must fit a signed 16-bit slot: sum|w| * 63 < 32768.
        a = s.w.abs(); sc = torch.maximum(3.2 * s.w.pow(2).mean().sqrt() / WMAX, a.sum(1).max() / 505).detach()
        return torch.clamp(torch.round(s.w / sc), -WMAX, WMAX), sc
    def q(s):
        i, sc = s.ints(); return ste(s.w, i * sc)
    def forward(s, x): return F.linear(x, s.q())

class Block(nn.Module):
    def __init__(s):
        super().__init__(); s.qkv = QMat(D, 3 * D); s.o = QMat(D, D); s.up = QMat(D, FFN); s.down = QMat(FFN, D)
    def forward(s, x):
        B, N, _ = x.shape
        q, k, v = [qx(t).view(B, N, H, DH).transpose(1, 2) for t in s.qkv(qx(rms(x))).split(D, -1)]
        a = (q @ k.transpose(-1, -2)) / math.sqrt(DH)
        a = a.masked_fill(torch.triu(torch.ones(N, N, device=x.device, dtype=torch.bool), 1), -1e9).softmax(-1)
        a = ste(a, torch.round(a * 64) / 64)
        x = x + s.o(qx((a @ v).transpose(1, 2).reshape(B, N, D)))
        return x + s.down(qx(F.relu(s.up(qx(rms(x)))), 0))

class Voice(nn.Module):
    def __init__(s, V):
        super().__init__(); s.emb = QMat(D, V); s.pos = nn.Parameter(torch.randn(T, D) * .02); s.blocks = nn.ModuleList(Block() for _ in range(L)); s.gain = nn.Parameter(torch.tensor(1.0))
    def forward(s, t):
        e = s.emb.q()
        x = F.embedding(t, e) * math.sqrt(D) + s.pos[: t.shape[1]]
        for b in s.blocks: x = b(x)
        return F.linear(qx(rms(x)), e) * s.gain.exp()

words = corpus.vocab()
while len(words) % 4: words.append(f"<pad{len(words) % 4}>")
idx = {w: i for i, w in enumerate(words)}
gen = corpus.brain; N = 150000
def enc(line): 
    t = [idx[w] for w in line] + [0]; return t[: T + 1] + [-1] * (T + 1 - len(t))
lines = [gen(rnd) for _ in range(N)]; known = {" ".join(l[2:]) for l in lines}
data = torch.tensor([enc(l) for l in lines]).to(dev)
m = Voice(len(words)).to(dev); opt = torch.optim.AdamW(m.parameters(), 3e-3, weight_decay=.01)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=STEPS, pct_start=.1)
nctl = 2; t0 = time.time()
for step in range(STEPS):
    b = data[torch.randint(0, N, (256,), device=dev)]; x = b[:, :-1].clamp(min=0); y = b[:, 1:].clone(); y[:, : nctl - 1] = -1
    loss = F.cross_entropy(m(x).flatten(0, 1), y.flatten(), ignore_index=-1)
    opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1); opt.step(); sched.step()
    if step % (STEPS // 6) == 0 or step == STEPS - 1: print(f"{KIND} step {step} loss {loss.item():.3f} {time.time()-t0:.0f}s", flush=True)
m = m.cpu().eval(); torch.save(m.state_dict(), f"{KIND}.pt")

@torch.no_grad()
def say(ctl, temp=1.0, k=16, greedy=False):
    t = [idx[c] for c in ctl]
    while len(t) < T:
        lo = m(torch.tensor([t]))[0, -1]; v, i = lo.topk(1 if greedy else k)
        n = i[torch.multinomial((v / temp).softmax(-1), 1)].item()
        if n == 0: break
        t.append(n)
    return " ".join(words[i] for i in t)
topics = [f"<{k}>" for k in corpus.T]; out = [say([f"<{rnd.choice(list(corpus.PERSONAS))}>", rnd.choice(topics)]) for _ in range(400)]
print(f"{sum(o.split(' ', 2)[2] not in known for o in out)/4:.0f}% of 400 answers are lines that were not in its training text"); print("\n".join("  " + o for o in out[:30]))
same = [say(["<dev>", "<coffee>"]) for _ in range(50)]
for c in corpus.EVENTS: print("   ", say([f"<{rnd.choice(list(corpus.PERSONAS))}>", f"<{c}>"], .7))
print("50 answers about coffee,", len(set(same)), "different")
@torch.no_grad()
def sure():
    ps = []
    for o in out[:200]:
        ids = [idx[w] for w in o.split()]; pr = m(torch.tensor([ids]))[0].softmax(-1).max(-1).values; ps += pr[1:].tolist()
    return sum(p < .9 for p in ps) / len(ps)
print(f"{100 * sure():.0f}% of its words are a real choice (best guess under 90%)")
Path(f"samples-{KIND}.txt").write_text("\n".join(out))

# --- export: one BigInt per column of each matrix, a 16-bit slot per row; negative weights borrow, as signed sums do.
# The words, half of all weights, go two columns to a BigInt: 8 bits to a weight with 128 added.
def pairs(w):
    assert len(w[0]) % 2 == 0 and all(-128 <= v <= 127 for r in w for v in r), "weight does not fit 8 bits"
    return [hex(sum((r[c] + 128 + 256 * (r[c + 1] + 128)) << (16 * i) for i, r in enumerate(w))) + "n" for c in range(0, len(w[0]), 2)]
def cols(q):
    w, sc = q.ints(); w = w.int().tolist(); R, C = len(w), len(w[0]); assert R % 4 == 0
    assert max(sum(map(abs, r)) for r in w) * XMAX < 32768, "slot overflow"
    return R, C, float(sc), [sum(w[r][c] << (16 * r) for r in range(R)) for c in range(C)]
lit = lambda n: ("-" if n < 0 else "") + hex(abs(n)) + "n"
def mat(name, q):
    R, C, sc, p = cols(q); return f'{name}:{{r:{R},c:{C},s:{sc:.8g},w:[{",".join(map(lit, p))}]}}'
dst = Path(__file__).parent.parent / "app/src/voice"; dst.mkdir(parents=True, exist_ok=True)
for li, b in enumerate(m.blocks):
    (dst / f"{KIND}{li}.js").write_text("// Made by voice/train.py. A BigInt is a column of weights, 16 bits to a weight.\nexport default {" + ",".join([mat("qkv", b.qkv), mat("o", b.o), mat("up", b.up), mat("down", b.down)]) + "};\n")
total = sum(p.numel() for p in m.parameters())
def b36(n): return "0123456789abcdefghijklmnopqrstuvwxyz"[n // 36] + "0123456789abcdefghijklmnopqrstuvwxyz"[n % 36]
flat = m.pos.flatten().tolist(); top = max(map(abs, flat)); pos = "".join(b36(round(v / top * 647) + 647) for v in flat)
(dst / f"{KIND}.js").write_text("// Made by voice/train.py.\n// Its blocks are in files of their own (the bar loads no file over 250 KiB); src/main.js puts them together. The words are\n// one text and the places are two base-36 digits each: a thousand strings and numbers would take 40 KiB more.\n" +
  f"export default {{name:\"{KIND}\",size:{total},d:{D},h:{H},T:{T},ff:{FFN},gain:{m.gain.exp().item():.6g},blocks:[],\nposTop:{top:.6g},pos:\"{pos}\",\nwords:\" {' '.join(words)} \"}};\n")
w, sc = m.emb.ints(); w = w.int().tolist(); B = 232; blocks = []
assert max(sum(map(abs, r)) for r in w) * XMAX < 32768, "slot overflow"
for at in range(0, len(w), B):
    part = w[at:at + B]; blocks.append(f"{{r:{len(part)},c:{D},s:{float(sc):.8g},p:[" + ",".join(pairs(part)) + "]}")
(dst / f"{KIND}out.js").write_text(f"// Made by voice/train.py. The words, as columns, two to a number with 8 bits to a weight. {B} words to a block, since the\n// bar reads very long numbers slowly.\nexport default [" + ",".join(blocks) + "];\n")
import topics
(dst / "topics.js").write_text("// Made by voice/train.py: what it can be asked about, by age.\nexport default " + json.dumps([topics.START, topics.GROWN, topics.OLD]) + ";\n")
ref = []
for c in [["<dev>", "<bugs>"], ["<sweet>", "<tired>"], ["<sassy>", "<coffee>"], ["<dev>", "<hello>"], ["<sweet>", "<late>"], ["<sassy>", "<hot>"]]:
    t = [idx[x] for x in c]; 
    with torch.no_grad(): lo = m(torch.tensor([t]))[0, -1]
    ref.append(dict(ctl=c, greedy=say(c, greedy=True), top=[[words[i], round(v, 3)] for v, i in zip(*[z.tolist() for z in lo.topk(5)])]))
Path(f"ref-{KIND}.json").write_text(json.dumps(ref, indent=1)); print("weights", total)
