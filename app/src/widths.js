// How wide each letter of the bar's "small" font is, from space to ~, one base-36 digit each (from @busy-app/busy-lib).
const W = "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245";
// The bold and the extra large font, for signs.
const BOLD = "54489982444734467777777777235757a777766775676a877777778b777464755666666665565866665666787665456";
const HUGE = "436a9ba3557734368588888888335757c88887788578798888887899887464855888877885787988888878998876368";
export function widthOf(text, font) {
  const table = font === "bold" ? BOLD : font === "extra_large" ? HUGE : W;
  let w = 0;
  for (let i = 0; i < text.length; i++) w += parseInt(table[text.charCodeAt(i) - 32] || "5", 36);
  return w;
}
/** Splits a text over the two lines beside the pet; what does not fit is cut. */
export function twoLines(text) {
  const out = ["", ""];
  let at = 0;
  for (const word of text.split(" ")) {
    const next = out[at] ? out[at] + " " + word : word;
    if (widthOf(next) <= 50) out[at] = next;
    else if (at === 0 && out[0]) out[(at = 1)] = word;
    else break;
  }
  while (widthOf(out[at]) > 50) out[at] = out[at].slice(0, -1);
  return out;
}
