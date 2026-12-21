// Writes src/widths.js from the font maps of @busy-app/busy-lib.   node make-widths.mjs
import fs from "node:fs";
const f = JSON.parse(fs.readFileSync("node_modules/@busy-app/busy-lib/dist/Utils/font/maps/small.json")).fonts.small; let end = f.firstCode; const out = {};
for (let i = 0; i < f.runs.length; i += 5) { const a = end + f.runs[i], b = a + f.runs[i + 1]; for (let c = a; c <= b && c < 127; c++) out[c] = f.runs[i + 2]; end = b; }
let s = ""; for (let c = 32; c < 127; c++) s += (out[c] ?? f.fallback[0]).toString(36);
fs.writeFileSync("src/widths.js", `// How wide each letter of the bar's "small" font is, from space to ~, one base-36 digit each (from @busy-app/busy-lib).\nconst W = "${s}";\nexport function widthOf(text) {\n  let w = 0;\n  for (let i = 0; i < text.length; i++) w += parseInt(W[text.charCodeAt(i) - 32] || "5", 36);\n  return w;\n}\n`);
