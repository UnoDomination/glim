// Writes the tables of src/widths.js from the font maps of @busy-app/busy-lib.   node make-widths.mjs
import fs from "node:fs";
const table = (font) => {
  const f = JSON.parse(fs.readFileSync(`node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`)).fonts[font]; let end = f.firstCode; const out = {};
  for (let i = 0; i < f.runs.length; i += 5) { const a = end + f.runs[i], b = a + f.runs[i + 1]; for (let c = a; c <= b && c < 127; c++) out[c] = f.runs[i + 2]; end = b; }
  let s = ""; for (let c = 32; c < 127; c++) s += (out[c] ?? f.fallback[0]).toString(36);
  return s;
};
const at = "src/widths.js";
let text = fs.readFileSync(at, "utf8");
for (const [name, font] of [["W", "small"], ["BOLD", "bold"], ["HUGE", "extra_large"]]) text = text.replace(new RegExp(`const ${name} = ".*";`), `const ${name} = "${table(font)}";`);
fs.writeFileSync(at, text);
