// Glim's voice: a small transformer, run in the bar's own JavaScript with no float matrix work.
//
// JerryScript interprets each step in microseconds, too slow for a hundred thousand multiplications one by one. Its
// BigInt multiplication is native, though. So a column of a weight matrix goes into a BigInt with a 16-bit slot for each
// row, and `sum += x[j] * column[j]` does a whole column at a time. Training keeps every row's sum inside its slot.
import { random } from "./random.js";

const XS = 16;
const XMAX = 63;
const SMALL = [];
for (let i = -128; i <= 128; i++) SMALL.push(BigInt(i));

// Not BigInt.asUintN: the bar's engine loses the top bit there.
const PIECE = (1n << 1024n) - 1n;

const bias = {};
function biasOf(rows) {
  if (!bias[rows]) {
    // Doubled, not grown slot by slot: each step copies the whole number.
    let b = 0x8000n;
    let have = 1;
    while (have * 2 <= rows) {
      b += b << BigInt(16 * have);
      have *= 2;
    }
    bias[rows] = have === rows ? b : b + (biasOf(rows - have) << BigInt(16 * have));
  }
  return bias[rows];
}

/** matrix * x, x a list of small integers. Leaves the rows in `into`, 16 bits each, 0x8000 for zero. */
function mul(m, x, into) {
  let sum = biasOf(m.r);
  const w = m.w;
  const n = m.c;
  for (let j = 0; j < n; j++) {
    const v = x[j];
    if (v !== 0) sum += SMALL[v + 128] * w[j];
  }
  slots(sum, m.r >> 2, into, 0);
}

/**
 * The same for the words, half of all weights: two columns in each number, 8 bits to a weight and 128 added to each. That
 * is half the memory, for a third more time, so the smaller matrices are left as they are. With
 * `low` for the first column of a pair P, and `high` for the second, P = low + 256 high. So a low + b high is
 * ((256 a - b) low + b P) / 256, one mask and two multiplications, and the division comes once at the end.
 */
const lows = {};
function mulPairs(m, x, into, from) {
  const ones = biasOf(m.r) >> 15n;
  const low = lows[m.r] || (lows[m.r] = ones * 255n);
  const p = m.p;
  let sum = 0n;
  let all = 0;
  for (let j = 0; j < p.length; j++) {
    const a = x[2 * j];
    const b = x[2 * j + 1];
    all += a + b;
    const k = 256 * a - b;
    if (k !== 0) sum += BigInt(k) * (p[j] & low);
    if (b !== 0) sum += SMALL[b + 128] * p[j];
  }
  slots((sum >> 8n) + BigInt(0x8000 - 128 * all) * ones, m.r >> 2, into, from);
}

function slots(sum, quads, into, from) {
  // Taken off in pieces of 16, since every shift copies all that is left.
  for (let i = 0; i < quads; i += 16) {
    let piece = quads > 16 ? sum & PIECE : sum;
    const end = Math.min(quads, i + 16);
    for (let k = i; k < end; k++) {
      into[from + k] = piece;
      piece >>= 64n;
    }
    if (end < quads) sum >>= 1024n;
  }
}

const clampRound = (v, lo) => {
  const r = Math.floor(v + 0.5);
  return r > XMAX ? XMAX : r < lo ? lo : r;
};

export function createMind(brain) {
  const { d, h, ff, T, words, out, blocks } = brain;
  const dh = d / h;
  // Where each word begins in the text of all words.
  let total = 0;
  for (const block of out) total += block.r;
  const starts = new Uint16Array(total + 1);
  for (let i = 0, at = 1; i <= total; i++) {
    starts[i] = at;
    at = words.indexOf(" ", at) + 1;
  }
  const wordOf = (id) => words.slice(starts[id], starts[id + 1] - 1);
  function idOf(word) {
    const at = words.indexOf(" " + word + " ") + 1;
    if (!at) return -1;
    let lo = 0;
    let hi = total;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] < at) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  const pos = new Int16Array(T * d);
  for (let i = 0; i < pos.length; i++) pos[i] = parseInt(brain.pos.slice(2 * i, 2 * i + 2), 36) - 647;
  const posScale = brain.posTop / 647;
  const most = Math.max(3 * d, ff, total);
  const per = out[0].r;
  const wide = new BigUint64Array((most >> 2) + 1);
  const u16 = new Uint16Array(wide.buffer);
  const unsaid = [];
  for (let i = 1; i < total; i++) if (words[starts[i]] === "<") unsaid.push(i);
  const embScale = out[0].s * Math.sqrt(d);
  let state;

  function reset() {
    // For each block and head: what each past word offers (keys, one list for each dimension) and says (values, packed).
    state = { t: 0, past: blocks.map(() => ({ keys: [], values: [] })) };
  }

  /** The root-mean-square norm and the rounding to integers, in one pass. */
  function normed(x) {
    let s = 0;
    for (let i = 0; i < d; i++) s += x[i] * x[i];
    const k = XS / Math.sqrt(s / d + 1e-5);
    const q = [];
    for (let i = 0; i < d; i++) q.push(clampRound(x[i] * k, -XMAX));
    return q;
  }

  const two = new BigUint64Array(16);
  const u32 = new Uint32Array(two.buffer);
  const i16 = new Uint16Array(two.buffer);

  /**
   * Attention of block b for the newest word, in two pieces. `job` holds what goes from one piece of the work to the next:
   * the pieces are short, so that the letters on the display keep coming while it thinks.
   */
  function look(b, x) {
    mul(blocks[b].qkv, normed(x), wide);
  }
  function attend(b, x) {
    const block = blocks[b];
    const past = state.past[b];
    const t = state.t;
    const k = block.qkv.s;
    const mixed = [];
    for (let head = 0; head < h; head++) {
      if (!past.keys[head]) {
        past.keys[head] = [];
        past.values[head] = [];
        for (let i = 0; i < dh; i++) past.keys[head].push(0n);
      }
      const keys = past.keys[head];
      const at = head * dh;
      let score = 0n;
      let value = 0n;
      const shift = BigInt(32 * t);
      // Scores of all past words at once: a 32-bit slot for each, offset so that they stay positive.
      for (let i = 0; i < dh; i++) {
        const q = clampRound((u16[at + i] - 0x8000) * k, -XMAX);
        keys[i] += SMALL[clampRound((u16[d + at + i] - 0x8000) * k, -XMAX) + 128] << shift;
        score += SMALL[q + 128] * keys[i];
      }
      for (let i = dh - 1; i >= 0; i--) value = (value << 16n) + SMALL[clampRound((u16[2 * d + at + i] - 0x8000) * k, -XMAX) + 128];
      past.values[head].push(value);
      let offset = 0n;
      for (let i = 0; i <= t; i++) offset = (offset << 32n) + 0x100000n;
      score += offset;
      for (let i = 0; i * 2 <= t; i++) {
        two[i] = score;
        score >>= 64n;
      }
      const e = [];
      let top = -1e9;
      const f = 1 / (XS * XS * Math.sqrt(dh));
      for (let i = 0; i <= t; i++) {
        const s = (u32[i] - 0x100000) * f;
        e.push(s);
        if (s > top) top = s;
      }
      let sum = 0;
      for (let i = 0; i <= t; i++) sum += e[i] = Math.exp(e[i] - top);
      let mix = biasOf(dh);
      for (let i = 0; i <= t; i++) {
        const a = Math.floor((e[i] / sum) * 64 + 0.5);
        if (a) mix += SMALL[a + 128] * past.values[head][i];
      }
      for (let i = 0; i < dh; i += 4) {
        two[i >> 2] = mix;
        mix >>= 64n;
      }
      for (let i = 0; i < dh; i++) mixed.push(clampRound((i16[i] - 0x8000) / 64, -XMAX));
    }
    mul(block.o, mixed, wide);
    const s = block.o.s / XS;
    for (let i = 0; i < d; i++) x[i] += (u16[i] - 0x8000) * s;
  }

  function widen(b, x, job) {
    const block = blocks[b];
    mul(block.up, normed(x), wide);
    const k = block.up.s;
    job.hidden = [];
    for (let i = 0; i < ff; i++) {
      const v = clampRound((u16[i] - 0x8000) * k, 0);
      if (v) job.lit++;
      job.hidden.push(v);
    }
  }
  function narrow(b, x, job) {
    const block = blocks[b];
    mul(block.down, job.hidden, wide);
    const s = block.down.s / XS;
    for (let i = 0; i < d; i++) x[i] += (u16[i] - 0x8000) * s;
  }

  /** The likeliest next words, best first: [{ id, p }]. `nudge` maps a word to what the owner's treats added to it. */
  function guesses(count, temperature, nudge) {
    const s = (out[0].s / XS) * brain.gain;
    // Words that are never said drop out, and what was taught is added, before the search: so that the loop over all
    // the words can pass over nearly every one of them after a single comparison.
    for (const i of unsaid) u16[i] = 0;
    for (const w of Object.keys(nudge)) {
      const id = idOf(w);
      if (id > 0) u16[id] = Math.max(0, Math.min(65535, u16[id] + Math.round(nudge[w] / s)));
    }
    const best = [];
    let floor = 0;
    const n = total;
    for (let i = 0; i < n; i++) {
      const raw = u16[i];
      if (raw <= floor) continue;
      let at = best.length;
      while (at > 0 && best[at - 1].score < raw - 0x8000) at--;
      best.splice(at, 0, { id: i, score: raw - 0x8000, p: 0 });
      if (best.length > count) best.pop();
      if (best.length === count) floor = best[count - 1].score + 0x8000;
    }
    let sum = 0;
    for (const g of best) sum += g.p = Math.exp(((g.score - best[0].score) * s) / temperature);
    for (const g of best) g.p /= sum;
    return best;
  }

  reset();
  return {
    word: wordOf,
    id: idOf,
    size: brain.size,
    reset,
    full: () => state.t >= T,
    /**
     * Reads one word and calls `then(guesses, lit)` with what may follow it. The work is cut into pieces with a timer
     * between them, so that the buttons and the wheel are answered while it thinks. Returns a function that stops it.
     */
    read(id, options, then) {
      const x = [];
      // The word's own weights are its slots in the columns that also score words: no second copy in memory.
      const p = state.t * d;
      const table = out[Math.floor(id / per)].p;
      const shift = BigInt(16 * (id % per));
      for (let i = 0; i < d; i += 2) {
        two[0] = table[i >> 1] >> shift;
        x.push(((i16[0] & 255) - 128) * embScale + pos[p + i] * posScale, ((i16[0] >> 8) - 128) * embScale + pos[p + i + 1] * posScale);
      }
      const job = { lit: 0 };
      const work = [];
      blocks.forEach((_, b) => work.push(() => look(b, x), () => attend(b, x), () => widen(b, x, job), () => narrow(b, x, job)));
      if (!options.silent) {
        work.push(() => (job.q = normed(x)));
        out.forEach((block, i) => work.push(() => mulPairs(block, job.q, wide, (i * per) >> 2)));
      }
      let at = 0;
      let stopped = false;
      const step = () => {
        if (stopped) return;
        if (at === work.length) {
          state.t++;
          then(options.silent ? [] : guesses(options.count, options.temperature, options.nudge), job.lit);
          return;
        }
        work[at++]();
        if (options.now) step();
        else setTimeout(step, 0);
      };
      if (options.now) step();
      else setTimeout(step, 0);
      return () => {
        stopped = true;
      };
    },
  };
}

/** Picks one of the guesses by their chances. */
export function pick(guesses) {
  let r = random();
  for (const g of guesses) if ((r -= g.p) <= 0) return g;
  return guesses[0];
}
