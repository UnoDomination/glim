// Compares the bar's engine (app/src/mind.js) with the PyTorch model: same words, same scores.   node voice/check.mjs
import fs from "node:fs"; import { BRAINS } from "./brains.mjs"; import { createMind } from "../app/src/mind.js";
let bad = 0;
for (const kind of ["brain"]) {
  const brain = BRAINS[kind]; const ref = JSON.parse(fs.readFileSync(new URL(`ref-${kind}.json`, import.meta.url))); const m = createMind(brain);
  for (const r of ref) {
    m.reset(); let g; const o = { count: 12, temperature: 1, nudge: {}, now: true }; const said = [...r.ctl];
    for (const c of r.ctl) m.read(m.id(c), o, (x) => (g = x));
    const s = (brain.out[0].s / 16) * brain.gain; const diff = Math.max(...r.top.map(([w, v]) => { const f = g.find((q) => m.word(q.id) === w); return f ? Math.abs(f.score * s - v) : 99; }));
    const py = r.greedy.split(' ').concat('<end>'); let gap = 0;
    while (g[0].id !== 0 && !m.full()) { if (!gap && m.word(g[0].id) !== py[said.length]) { const f = g.find((q) => m.word(q.id) === py[said.length]); gap = f ? (g[0].score - f.score) * s : 99; } said.push(m.word(g[0].id)); m.read(g[0].id, o, (x) => (g = x)); }
    const same = said.join(" ") === r.greedy; if (gap > .3 || diff > .3) bad++; console.log(kind, same ? "same words" : gap < .3 ? `same but for a tie (${gap.toFixed(2)} apart)` : `DIFFERENT\n  js ${said.join(" ")}\n  py ${r.greedy}`, "| largest score difference", diff.toFixed(4));
  }
}
process.exit(bad ? 1 : 0);
