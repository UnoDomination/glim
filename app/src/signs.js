// A sign for people who walk by: the whole front display in one color, letters as large as fit, and a small Glim that acts
// it out. Now and then the language model writes a line on it for whoever stands there.
import { pick } from "./mind.js";
import { widthOf } from "./widths.js";

const X = 17;
const WIDE = 54;
/** The picture of the letters and of the ground, the name, what the model writes about, the light at the back. */
const SIGNS = [
  ["oncall", "On a call", "oncall", "#FF2030FF"],
  ["quiet", "Do not disturb", "quiet", "#B030FFFF"],
  ["deep", "Deep work", "quiet", "#2060FFFF"],
  ["soon", "Back soon", "backsoon", "#FF9000FF"],
  ["lunch", "At lunch", "backsoon", "#20D070FF"],
  ["hi", "Say hello!", "come", "#FF4C94FF"],
  ["free", "Free to talk", "come", "#00D0B0FF"],
];
const PAUSE = { calm: 180, normal: 50, lively: 18 };

/** Your own words: one line of large letters, two of bold ones, or, if they are longer, one that rolls by. */
export function layout(words) {
  const all = words.toUpperCase();
  if (widthOf(all, "extra_large") <= WIDE) return [{ text: all, font: "extra_large", y: 1 }];
  const parts = all.split(" ");
  let best;
  for (let i = 1; i < parts.length; i++) {
    const two = [parts.slice(0, i).join(" "), parts.slice(i).join(" ")];
    const w = Math.max(widthOf(two[0], "bold"), widthOf(two[1], "bold"));
    if (w <= WIDE && (!best || w < best.w)) best = { w, two };
  }
  if (best) return best.two.map((text, i) => ({ text, font: "bold", y: 8 * i - 2 }));
  return [{ text: all, font: "extra_large", y: 1, roll: true }];
}

export function createSign(g) {
  const pet = g.pet();
  const own = (g.settings.sign || "").replace(/[^\x20-\x7E]/g, "").trim();
  const signs = own ? [["own", own, "quiet", "#6050FFFF"]].concat(SIGNS) : SIGNS;
  let at = Math.max(0, signs.findIndex((s) => s[0] === pet.sign));
  let up = false;
  let since = 0;
  let stop; // what ends the thinking
  let timer;
  let clock;
  let writing = false;
  let words = [];

  const letters = (id, text, font, x, y, color, z, more) => Object.assign({ id, type: "text", text: text || " ", font, color, x, y, z_index: z }, more);
  function big() {
    g.drop(["zl0", "zl1", "zs0", "zs1", "zcur"]);
    const [id, name] = signs[at];
    if (id !== "own") return g.show([{ id: "zword", type: "image", path: `images/word_${id}.png`, x: 0, y: 0, z_index: 12 }]);
    g.drop(["zword"]);
    const lines = layout(name);
    const e = [];
    lines.forEach((l, i) => {
      const x = l.roll ? X : X + Math.floor((WIDE - widthOf(l.text, l.font)) / 2);
      const more = l.roll ? { width: WIDE, scroll_rate: 1500, scroll_start_delay: 800, scroll_repeat_delay: 900 } : {};
      e.push(letters(`zs${i}`, l.text, l.font, x + 1, l.y + 1, "#100C4AC0", 11, more), letters(`zl${i}`, l.text, l.font, x, l.y, "#FFFFFFFF", 12, more));
    });
    g.show(e);
  }
  function put() {
    const [id, , , light] = signs[at];
    hushed();
    since = Date.now();
    pet.sign = id;
    g.show([
      { id: "zground", type: "animation", path: `animations/sign_${id}.anim`, section: id, loop: true, x: 0, y: 0, z_index: 10 },
      { id: "zactor", type: "animation", path: `animations/signer_${g.settings.color}.anim`, section: id, loop: true, x: 0, y: 0, z_index: 13 },
    ], light);
    big();
    view();
    later(7);
  }
  function view() {
    g.cancel(clock);
    if (!up || writing) return;
    clock = g.later(view, 20000);
    const m = Math.floor((Date.now() - since) / 60000);
    g.list("SIGN", m ? `up ${m} min` : "it is up", signs.map((s) => ({ name: s[1].slice(0, 26) })), at, "Turn: other   Start: I write");
  }

  // ---- the line the model writes
  /** What it said, in rows of bold capitals. A full stop never gets a row of its own. */
  function rowsOf() {
    const rows = [""];
    for (const t of g.pieces(words)) {
      const add = t.toUpperCase();
      const row = rows[rows.length - 1];
      const wide = widthOf(row + add, "bold") > WIDE;
      if (wide && row && /^[^A-Z0-9]$/.test(add)) continue;
      if (row && wide) rows.push(add.trim());
      else rows[rows.length - 1] = row + (row ? add : add.trim());
    }
    return rows;
  }
  /** Two rows of it: the last ones while it types. */
  function lineView(two, last) {
    const alone = two.length === 1;
    const e = [];
    for (let i = 0; i < 2; i++) {
      const y = alone ? 2 : 8 * i - 2;
      e.push(letters(`zs${i}`, two[i], "bold", X + 1, y + 1, "#00000080", 11), letters(`zl${i}`, two[i], "bold", X, y, "#FFFFFFFF", 12));
    }
    const end = two[two.length - 1];
    if (!last) e.push({ id: "zcur", type: "rectangle", x: Math.min(70, X + widthOf(end, "bold") + 1), y: alone ? 4 : 8 * (two.length - 1), width: 2, height: 7, fill: "solid", fill_colors: [g.light()], border_width: 0, z_index: 12 });
    else g.drop(["zcur"]);
    g.show(e);
  }
  function hushed() {
    if (stop) stop();
    stop = undefined;
    writing = false;
    g.cancel(timer);
  }
  function later(s) {
    timer = g.later(write, s * 1000);
  }
  function write() {
    hushed();
    if (!up) return;
    writing = true;
    words = [];
    const next = (guesses) => {
      stop = undefined;
      let w = pick(guesses);
      if (w.id === 0 && words.length < 2) w = guesses.find((x) => x.id !== 0) || w;
      g.guesses("FOR THE VISITOR", guesses, guesses.indexOf(w), "Turn: other sign   Back: leave");
      const over = w.id === 0 || g.full();
      if (!over) words.push(g.word(w.id));
      if (words.length === 1) g.drop(["zword"]);
      const rows = rowsOf();
      lineView(rows.slice(-2), over);
      if (!over) return (stop = g.more(w.id, next));
      console.log(`sign <${signs[at][2]}>: ${words.join(" ")}`);
      // Then all of it once more, two rows at a time, for who came late.
      let page = rows.length > 2 ? 0 : rows.length;
      const turnPage = () => {
        if (page < rows.length) {
          lineView(rows.slice(page, page + 2), true);
          page += 2;
          timer = g.later(turnPage, 2200);
          return;
        }
        writing = false;
        big();
        view();
        later(PAUSE[g.settings.chatty] || 50);
      };
      timer = g.later(turnPage, rows.length > 2 ? 1500 : 4500);
    };
    stop = g.think(signs[at][2], next);
  }
  return {
    centred: true,
    /** Break reminders and the weather wait while it is up: it is there for others. */
    quiet: true,
    start() {
      up = true;
      g.drop(["glim", "wear", "clock", "clockshade"]);
      put();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      if (key === "encoder") {
        at = (at + turn + signs.length) % signs.length;
        return put();
      }
      if (!writing) write();
    },
    stop() {
      up = false;
      hushed();
      g.cancel(clock);
      g.save();
      g.drop(["zground", "zactor", "zword", "zl0", "zl1", "zs0", "zs1", "zcur"]);
    },
  };
}
