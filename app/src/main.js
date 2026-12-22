// Glim: a pet with a brain. You give it a topic and it writes something new about it, with a language model that runs
// here on the bar (mind.js). A second, small network learns tricks from your treats.
import manifest from "./appmeta/manifest.json";
import { createMind, pick } from "./mind.js";
// The build puts what a module imports into the same file, and the bar loads no file over 250 KiB: so the parts of the
// brain are imported here and put together here.
import brain from "./voice/brain.js";
import brainOut from "./voice/brainout.js";
import brain0 from "./voice/brain0.js";
import brain1 from "./voice/brain1.js";
import TOPICS from "./voice/topics.js";
import { createFocus } from "./focus.js";
import { createReader, createTwenty } from "./games.js";
import * as daily from "./daily.js";
import { createClocks, createDoor, createWatch } from "./outside.js";
import { OUTFITS, createMoments, dressFor, dressNow } from "./moments.js";
import * as more from "./more.js";
import { random, stir } from "./random.js";
import * as setup from "./setup.js";
import { createSign } from "./signs.js";
import { widthOf } from "./widths.js";
import * as wordplay from "./words.js";

const APP = manifest.id;
const API = "http://localhost/api/";
const STAGES = ["baby", "kid", "adult"];
brain.blocks = [brain0, brain1];
brain.out = brainOut;
const GROW_AT = [25, 80];
const TRICKS = ["jump", "spin", "melt", "split", "sing", "rainbow"];
const RIGHT = 0;
const LEFT = 1;
const ALONE = 2;
/** Frames of each section of the pet's animations, 25 a second (art/make.py). */
const FRAMES = { happy: 48, eat: 62, no: 40, jump: 50, spin: 56, melt: 60, split: 66, rainbow: 60, sing: 62, left: 24, back: 24, grow: 70, tap: 24, crack: 24, hatch: 36 };
/** How far the pet stands to the left while it talks. */
const ASIDE = -24;
const TEXT_X = 22;
const TEXT_W = 49;
/** The bar keeps the right edge of its back display for its own symbols. */
const BACK_W = 144;
const LIGHT = { coral: "#FFE08AFF", aqua: "#E9FF9AFF", gold: "#FFE27AFF" };
const LED = { coral: "#FF3B7AFF", aqua: "#20E0D0FF", gold: "#FFA020FF" };

// ------------------------------------------------------------------------------------------------ the bar

// A timer that may be stopped at any time: the bar logs a warning when one that already ran is cleared.
function later(run, ms) {
  const timer = { id: 0 };
  timer.id = setTimeout(() => {
    timer.id = undefined;
    run();
  }, ms);
  return timer;
}
function cancel(timer) {
  if (!timer || timer.id === undefined) return;
  clearTimeout(timer.id);
  timer.id = undefined;
}

let queue = [];
let sending = false;
function pump() {
  if (sending || queue.length === 0) return;
  sending = true;
  const job = queue.shift();
  const body = job.drop
    ? { application_name: APP, element_ids: job.drop }
    : { application_name: APP, priority: 50, elements: job.draw };
  if (job.led) body.led_notification_color = job.led;
  fetch(API + "display/draw", { method: job.drop ? "DELETE" : "POST", body: JSON.stringify(body) })
    .then((r) => r.text())
    .catch((e) => console.error("draw: " + e))
    .then(() => {
      sending = false;
      pump();
    });
}
/** Draws elements. One that still waits to be sent is replaced by its newer self. */
function draw(elements, led) {
  const last = queue[queue.length - 1];
  if (last && last.draw && !led) {
    const ids = {};
    for (const e of elements) ids[e.id] = true;
    last.draw = last.draw.filter((e) => !ids[e.id]).concat(elements);
  } else queue.push({ draw: elements, led });
  pump();
}
const shown = {};
function drop(ids) {
  if (ids.indexOf("say0") >= 0) untype();
  const there = ids.filter((id) => shown[id]);
  for (const id of there) delete shown[id];
  if (there.length) queue.push({ drop: there });
  pump();
}
function show(elements, led) {
  for (const e of elements) shown[e.id] = true;
  draw(elements, led);
}
function sound(name) {
  if (!settings.sound) return;
  fetch(API + "audio/play", { method: "POST", body: JSON.stringify({ application_name: APP, path: `sounds/${name}.snd` }) })
    .then((r) => r.text())
    .catch(() => {});
}

// ------------------------------------------------------------------------------------------------ what it remembers

const settings = { name: "Glim", color: "aqua", personality: "dev", chatty: "normal", clock: true, sound: true, city: "", leave_at: "", weekdays: true, watch_name: "", watch_url: "", watch_path: "", watch_every: 120, watch_what: "own", meeting_rate: 60, currency: "$", background: "space", brightness: "normal", habits: "Water, Move, Read", event_name: "", event_date: "", choices: "", alarm: "", nudge: "off", sign: "", cities: "", aware: true, outfit: "auto" };
const pageSettings = {};
let pet = { v: 1, stage: -1, xp: 0, w: [[], [], []], liked: {}, last: 0, day: "", known: {} };
for (const w of pet.w) for (let i = 0; i < TRICKS.length; i++) w.push(0);

const sane = (p) => p && p.v === 1 && Array.isArray(p.w) && p.w.length === 3 && p.w.every((w) => w.length === TRICKS.length && w.every((n) => typeof n === "number" && isFinite(n)));
function remember() {
  // Two copies: if the power goes while one is written, the other one is whole. The newer one counts.
  for (const key of ["pet", "pet2"]) {
    try {
      const p = JSON.parse(localStorage.getItem(key) || "null");
      if (sane(p) && p.last >= pet.last) pet = p;
    } catch (e) {
      console.error(key + " is not readable: " + e);
    }
  }
}
/** What was chosen on the bar counts, until the same thing is changed on the settings page after that. */
function applyOwn() {
  for (const k of Object.keys(pet.own || {})) {
    const [value, was] = pet.own[k];
    if (settings[k] === was) settings[k] = value;
    else delete pet.own[k];
  }
}
let saveTimer;
let copy = 0;
function save(soon) {
  cancel(saveTimer);
  // Every write goes to flash, so a few changes go together.
  saveTimer = later(() => {
    pet.last = Date.now();
    try {
      localStorage.setItem(copy++ % 2 ? "pet2" : "pet", JSON.stringify(pet));
      if (copy === 1) localStorage.setItem("pet2", JSON.stringify(pet));
    } catch (e) {
      console.error("not saved: " + e);
    }
  }, soon ? 100 : 5000);
}

// ------------------------------------------------------------------------------------------------ the world

let mode = "boot";
const mind = createMind(brain);
let scene = "";
let veil = "";
let minute = "";
let aside = false;
let touched = Date.now();
let after;

const pad = (n) => (n < 10 ? "0" + n : "" + n);
const hour = () => new Date().getHours();
const partOfDay = (h) => (h < 5 || h >= 21 ? "night" : h < 9 ? "dawn" : h < 17 ? "day" : "dusk");
const nightTime = () => hour() >= 22 || hour() < 6;

const VEIL = { darker: "#000000A0", lighter: "#FFFFFF58" };
const BRIGHT = ["meadow", "snow", "sakura", "pastel"]; // where the clock is dark
let trying; // a background that is only being looked at
/** The background: the one in the settings, unless another was chosen here on the bar after that. */
function look() {
  const mine = pet.look;
  const set = { background: settings.background, brightness: settings.brightness };
  return mine && mine.was === set.background + set.brightness ? mine : set;
}
function world(force) {
  const seen = trying || look();
  const now = seen.background === "auto" ? partOfDay(hour()) : seen.background;
  if (now !== scene || seen.brightness !== veil) minute = "";
  if (now !== scene) {
    scene = now;
    show([{ id: "world", type: "animation", path: `animations/scene_${scene}.anim`, section: scene, loop: true, x: 0, y: 0, z_index: 0 }]);
  }
  if (seen.brightness !== veil) {
    veil = seen.brightness;
    if (VEIL[veil]) show([{ id: "veil", type: "rectangle", x: 0, y: 0, width: 72, height: 16, fill: "solid", fill_colors: [VEIL[veil]], border_width: 0, z_index: 1 }]);
    else drop(["veil"]);
  }
  const d = new Date();
  const text = pad(d.getHours()) + ":" + pad(d.getMinutes());
  if (!settings.clock || aside || pet.stage < 0) {
    minute = "";
    drop(["clock", "clockshade"]);
  } else if (text !== minute || force) {
    minute = text;
    const bright = veil !== "darker" && BRIGHT.indexOf(scene) >= 0;
    show([
      { id: "clockshade", type: "text", text, font: "small", color: bright ? "#FFFFFF80" : "#00000099", x: 2, y: 1, z_index: 4 },
      { id: "clock", type: "text", text, font: "small", color: bright ? "#241848F0" : "#FFFFFFE0", x: 1, y: 0, z_index: 5 },
    ]);
  }
}

// What it wears is an animation of its own that moves as the body does (art/wear.py). Tricks are done without clothes.
const WORN = ["idle", "think", "talk", "happy", "left", "back", "eat", "no"];
let dressed; // what goes with what it is doing or talking about
let pose = "";
function outfit() {
  if (settings.outfit !== "auto") return settings.outfit === "none" ? undefined : settings.outfit;
  return dressed || (mode === "sleep" ? "nightcap" : dressNow(door && door.sky()));
}
const clothes = (section, x, more) => {
  const o = pet.stage < 0 ? undefined : outfit();
  if (!o || (WORN.indexOf(section) < 0 && !(o === "nightcap" && section === "sleep"))) return [];
  return [Object.assign({ id: "wear", type: "animation", path: `animations/wear_${STAGES[pet.stage]}.anim`, section: `${o}_${section}`, loop: !FRAMES[section], x, y: 0, z_index: 4 }, more)];
};
function dress(o) {
  if (o === dressed) return;
  dressed = o;
  if (pose === "idle") act("idle");
}

/** Plays a section of the pet. A section that does not loop is followed by `then`. */
function act(section, then, led) {
  cancel(after);
  pose = section;
  const file = pet.stage < 0 ? `egg_${settings.color}` : `glim_${settings.color}_${STAGES[pet.stage]}`;
  const once = FRAMES[section];
  const x = aside && section !== "left" && section !== "back" ? ASIDE : 0;
  show([{ id: "glim", type: "animation", path: `animations/${file}.anim`, section, loop: !once, x, y: 0, z_index: 3 }].concat(clothes(section, x)), led);
  const wears = clothes(section, x).length > 0;
  if (!wears) drop(["wear"]);
  if (once) {
    // The bar's player stops for good when a section ends. So a loop is lined up behind each one; the two hops have a
    // tail of their own for that, since the pet stands elsewhere after them.
    const loop = section === "tap" ? "egg" : section === "crack" ? "cracked" : section === "hatch" || section === "left" || section === "back" ? "" : "idle";
    if (loop) queue.push({ draw: [{ id: "glim", type: "animation", path: `animations/${file}.anim`, section: loop, loop: true, await_previous_end: true, x, y: 0, z_index: 3 }].concat(wears ? clothes(loop, x, { await_previous_end: true }) : []) });
    pump();
    if (then) after = later(then, once * 40 + 40);
  }
}

// ------------------------------------------------------------------------------------------------ the back display

const G = (level) => { const h = "0123456789ABCDEF"[level]; return `#${h}${h}${h}${h}${h}${h}FF`; };
const back = (e) => ((e.display = "back"), e);
const text = (id, t, x, y, level, align) => back({ id, type: "text", text: t, font: "small", color: G(level), x, y, align: align || "top_left", z_index: 5 });
const box = (id, x, y, w, h, level, z) => back({ id, type: "rectangle", x, y, width: Math.max(1, w), height: h, fill: "solid", fill_colors: [G(level)], border_width: 0, z_index: z || 3 });
let view = "";
let viewIds = [];
function setView(name, elements) {
  if (view !== name) {
    const next = {};
    for (const e of elements) next[e.id] = true;
    drop(viewIds.filter((id) => !next[id]));
    view = name;
    viewIds = [];
  }
  for (const e of elements) if (viewIds.indexOf(e.id) < 0) viewIds.push(e.id);
  show(elements);
}

/** Six rows of a list, the one at `at` lit. */
function listView(title, right, items, at, footer) {
  const e = [text("n.head", title, 2, 0, 15), text("n.age", right || " ", BACK_W, 0, 9, "top_right"), box("n.rule", 0, 9, BACK_W, 1, 4)];
  const from = Math.max(0, Math.min(items.length - 6, at - 2));
  for (let i = 0; i < 6; i++) {
    const it = items[from + i];
    const on = it && from + i === at;
    e.push(box(`n.on${i}`, 0, 11 + 10 * i, BACK_W, 10, on ? 15 : 0), text(`n.t${i}`, (it && it.name) || " ", 3, 11 + 10 * i, on ? 0 : 11), text(`n.n${i}`, (it && it.note) || " ", BACK_W - 2, 11 + 10 * i, on ? 0 : 7, "top_right"));
  }
  e.push(text("n.foot", footer, 2, 72, 8));
  setView("list", e);
}

function chances(cue) {
  const w = pet.w[cue];
  let top = -1e9;
  for (const v of w) if (v > top) top = v;
  const p = w.map((v) => Math.exp(v - top));
  let sum = 0;
  for (const v of p) sum += v;
  return p.map((v) => v / sum);
}

/** The trick brain: two cues on the left, six tricks on the right, each wire as bright as the habit is strong. */
function brainView(cue, trick, line) {
  const e = [];
  const fresh = view !== "brain";
  const next = GROW_AT[pet.stage];
  e.push(text("b.name", settings.name.toUpperCase(), 2, 0, 15), text("b.age", STAGES[pet.stage].toUpperCase() + (next ? ` ${pet.xp}/${next}` : ""), BACK_W, 0, 9, "top_right"));
  if (fresh) {
    e.push(box("b.rule", 0, 9, BACK_W, 1, 4));
    e.push(back({ id: "b.cue0", type: "image", path: "images/cue0.png", x: 4, y: 19, z_index: 4 }), back({ id: "b.cue1", type: "image", path: "images/cue1.png", x: 4, y: 47, z_index: 4 }));
  }
  for (let c = 0; c < 2; c++) {
    const p = chances(c);
    for (let t = 0; t < TRICKS.length; t++) {
      const y0 = c ? 56 : 28;
      const y1 = 17 + 10 * t;
      e.push(back({ id: `b.w${c}${t}`, type: "image", path: `images/wire${c}${t}.png`, x: 25, y: Math.min(y0, y1) - 2, opacity: cue === undefined || cue === c ? Math.round(5 + 95 * p[t] * p[t] ** 0.2) : 5, z_index: 2 }));
    }
  }
  for (let t = 0; t < TRICKS.length; t++) {
    const on = trick === t;
    e.push(back({ id: `b.n${t}`, type: "image", path: on ? "images/node_on.png" : "images/node.png", x: 95, y: 14 + 10 * t, z_index: 4 }));
    e.push(text(`b.t${t}`, TRICKS[t], 106, 13 + 10 * t, on ? 15 : trick === undefined ? 11 : 6));
  }
  if (line) e.push(text("b.line", line, 2, 72, 15));
  else e.push(text("b.line", "Start: menu   Turn: trick", 2, 72, 8));
  setView("brain", e);
}

/** The voice brain: the words it may say next and how likely each is. */
function voiceView(guesses, at, lit, steering, head, footer) {
  const e = [text("v.head", head ? head.toUpperCase() : steering ? "YOU PICK" : speech && speech.why ? speech.why.toUpperCase() : speech && speech.asked ? speech.ctx.toUpperCase() : "NEXT WORD", 2, 0, 15), text("v.size", `${Math.round(mind.size / 1000)}k weights`, BACK_W, 0, 9, "top_right"), box("v.rule", 0, 9, BACK_W, 1, 4)];
  for (let i = 0; i < 6; i++) {
    const g = guesses[i];
    const y = 11 + 10 * i;
    const on = i === at;
    const word = g ? (g.id === 0 ? "(end)" : mind.word(g.id)) : " ";
    const p = g ? g.p : 0;
    e.push(box(`v.on${i}`, 0, y, BACK_W, 10, on ? 15 : 0));
    e.push(text(`v.w${i}`, word, 3, y, on ? 0 : 12));
    const bar = box(`v.b${i}`, 60, y + 3, Math.round(58 * p) + 1, 4, on ? 0 : g ? 9 : 0);
    bar.z_index = 6;
    e.push(bar, text(`v.p${i}`, g ? Math.round(p * 100) + "%" : " ", BACK_W - 2, y, on ? 0 : 9, "top_right"));
  }
  e.push(text("v.foot", footer || (steering ? "OK: say it" : lit ? `${lit} cells lit   Wheel: steer` : "Thinking..."), 2, 72, 8));
  setView("voice", e);
}

// ------------------------------------------------------------------------------------------------ talking

let speech; // { ctx, why, words, guesses, at, steering, stop, timer }

/** The words as people write them: no space before a full stop, capitals after one. */
function pieces(words) {
  let capital = true;
  return words.map((w, i) => {
    const mark = ".,!?:".indexOf(w) >= 0;
    let t = w === "i" ? "I" : capital && !mark ? w[0].toUpperCase() + w.slice(1) : w;
    if (!mark) capital = false;
    if (".!?".indexOf(w) >= 0) capital = true;
    return { t: mark || i === 0 ? t : " " + t, mark };
  });
}
/** Two lines beside the pet; older lines roll off the top. The word being chosen glows. */
function speechText(candidate, words, hidden) {
  const all = pieces(candidate ? words.concat(candidate) : words);
  const lines = [{ t: "", w: 0 }];
  let glow;
  all.forEach((p, i) => {
    let line = lines[lines.length - 1];
    let t = p.t;
    if (line.w + widthOf(t) > TEXT_W && !p.mark) {
      line = { t: "", w: 0 };
      lines.push(line);
      if (t[0] === " ") t = t.slice(1);
    }
    if (candidate && i === all.length - 1) glow = { t: t[0] === " " ? t.slice(1) : t, x: line.w + (t[0] === " " ? widthOf(" ") : 0), line: lines.length - 1 };
    else line.t += t;
    line.w += widthOf(t);
  });
  // The place of a word is known before its first letter shows, so that it never jumps to the next line half typed.
  const end = lines[lines.length - 1];
  if (hidden) end.t = end.t.slice(0, -hidden);
  const from = Math.max(0, lines.length - 2);
  const alone = lines.length === 1;
  const e = [];
  for (let i = 0; i < 2; i++) {
    const line = lines[from + i];
    e.push({ id: `say${i}`, type: "text", text: (line && line.t) || " ", font: "small", color: "#FFFFFFFF", x: TEXT_X, y: alone ? 3 : 8 * i - 1, z_index: 6 });
  }
  e.push({ id: "pickword", type: "text", text: (glow && glow.t) || " ", font: "small", color: LIGHT[settings.color], x: TEXT_X + (glow ? glow.x : 0), y: alone ? 3 : glow ? 8 * (glow.line - from) - 1 : 0, z_index: 7 });
  if (hidden !== undefined) typing.at = { x: Math.min(70, TEXT_X + widthOf(end.t) + (end.t ? 1 : 0)), y: alone ? 3 : 8 * (lines.length - 1 - from) - 1 };
  return e;
}

// It types: a word comes letter by letter, at the pace at which the next one is being thought of, behind a cursor.
const typing = { words: "", left: 0, since: 0 };
const PACE = 1150; // about what a word takes
const cursor = (on) => ({ id: "cursor", type: "rectangle", x: typing.at.x, y: typing.at.y + 1, width: 2, height: 6, fill: "solid", fill_colors: [on ? LIGHT[settings.color] : "#00000000"], border_width: 0, z_index: 7 });
/** Shows the words; a new last one is typed. With `more` the cursor stays and waits for the next one. */
function type(words, more) {
  const now = words.join(" ");
  const fresh = now !== typing.words;
  const before = words.slice(0, -1).join(" ");
  const next = fresh && words.length > 0 && before === typing.words;
  if (fresh) {
    const all = pieces(words);
    typing.left = next ? all[all.length - 1].t.length : 0;
    typing.pace = Math.max(45, Math.min(170, PACE / (typing.left + 1)));
    typing.since = Date.now() - typing.pace;
  }
  typing.words = now;
  typing.more = more;
  cancel(typing.timer);
  typing.timer = undefined;
  const tick = () => {
    // By the clock, not by the tick: a letter that is late takes the next one with it.
    const hidden = Math.max(0, typing.left - Math.floor((Date.now() - typing.since) / typing.pace));
    const text = speechText(undefined, words, hidden);
    if (hidden || typing.more) {
      show(text.concat(cursor(hidden > 0 || Math.floor((Date.now() - typing.since) / 400) % 2 === 0)));
      typing.timer = later(tick, hidden ? typing.pace : 400);
    } else {
      show(text);
      drop(["cursor"]);
    }
  };
  tick();
}
/** A word that may be next, in its light, all of it at once. If it is taken, it is there already. */
function offer(words, word) {
  untype();
  show(speechText(word, words));
  typing.words = words.concat(word).join(" ");
  typing.left = 0;
  typing.since = Date.now();
}
/** Something else goes to the front display. */
function untype() {
  cancel(typing.timer);
  typing.timer = undefined;
  typing.words = "";
  if (shown.cursor) drop(["cursor"]);
}

/** Moves the pet to the left and darkens the sky behind the words. */
function stepAside(then) {
  if (aside) return then();
  aside = true;
  world();
  show([
    { id: "shade", type: "rectangle", x: 12, y: 0, width: 16, height: 16, fill: "gradient_h", fill_colors: ["#08041A00", "#08041AB8"], border_width: 0, z_index: 2 },
    { id: "shade2", type: "rectangle", x: 28, y: 0, width: 44, height: 16, fill: "solid", fill_colors: ["#08041AB8"], border_width: 0, z_index: 2 },
  ]);
  act("left", then);
}

/** Writes about a subject. `asked`: you wanted it. `why`: what made it think of that, for the back display. */
function speak(ctx, asked, why) {
  if (speech || mode === "grow" || pet.stage < 0) return;
  mode = "talk";
  dressed = dressFor(ctx);
  speech = { ctx, asked, why, words: [], guesses: [], at: 0, steering: false, nudge: tastes(ctx) };
  const me = speech;
  stepAside(() => {
    act(me.words.length ? "talk" : "think");
    if (speech === me && !me.words.length && !me.steering) type([], true);
  });
  drop(["pickword", "say0", "say1"]);
  voiceView([], -1, 0, false);
  mind.reset();
  const start = [`<${settings.personality}>`, `<${ctx}>`];
  const read = (i) => {
    const last = i === start.length - 1;
    me.stop = mind.read(mind.id(start[i]), thinking(!last), (g, lit) => (last ? choose(g, lit) : read(i + 1)));
  };
  read(0);
}
const thinking = (silent) => ({ silent, count: 6, temperature: 0.7, nudge: speech.nudge });

function choose(guesses, lit) {
  const me = speech;
  if (!me) return;
  me.stop = undefined;
  me.guesses = guesses;
  me.lit = lit;
  me.steering = false;
  // It does not stop before it has said something.
  let g = pick(guesses);
  if (g.id === 0 && me.words.length < 2) g = guesses.find((x) => x.id !== 0) || g;
  me.at = guesses.indexOf(g);
  voiceView(guesses, me.at, lit, false);
  me.timer = later(commit, 260);
}
function steer(delta) {
  const me = speech;
  if (!me.guesses.length || me.stop || me.done) return;
  me.steering = true;
  me.steered = true;
  cancel(me.timer);
  me.at = (me.at + delta + me.guesses.length) % me.guesses.length;
  const g = me.guesses[me.at];
  voiceView(me.guesses, me.at, me.lit, true);
  offer(me.words, g.id === 0 ? "..." : mind.word(g.id));
  me.timer = later(commit, 2200);
}
function commit() {
  const me = speech;
  if (!me || me.stop || me.done) return;
  cancel(me.timer);
  const id = me.guesses[me.at].id;
  if (id !== 0) {
    if (me.words.length === 0) {
      sound(STAGES[pet.stage]);
      act("talk");
    }
    me.words.push(mind.word(id));
  }
  const last = id === 0 || mind.full();
  type(me.words, !last);
  if (last) return said();
  me.guesses = [];
  me.stop = mind.read(id, thinking(false), choose);
}
/** The line is out. It waits for a treat, then goes back to the middle. */
function said() {
  const me = speech;
  me.done = true;
  pet.xp++;
  pet.said = (pet.said || 0) + 1;
  console.log(`${STAGES[pet.stage]} <${me.ctx}>${me.steered ? " (steered)" : ""}: ${me.words.join(" ")}`);
  act("idle");
  foot(me.asked ? `Start: again   Turn: ${me.asked === "write" ? "other" : "topic"}` : "OK: more   Back: less");
  me.timer = later(hush, (me.asked ? 9000 : 2600) + 260 * me.words.length);
  save();
}
const foot = (t) => show([text("v.foot", t, 2, 72, 15)]);
/** Lets go of the sentence, but stays at the side. */
function endSpeech() {
  if (speech.stop) speech.stop();
  cancel(speech.timer);
  speech = undefined;
}
function hush() {
  if (!speech && mode !== "ask") return;
  if (speech) endSpeech();
  goHome();
}
/** Back to the middle, whatever it was doing at the side. */
function goHome() {
  if (ask) cancel(ask.timer);
  ask = undefined;
  mode = "talk";
  drop(["say0", "say1", "pickword", "shade", "shade2"]);
  aside = false;
  act("back", rest);
}

// ------------------------------------------------------------------------------------------------ being asked

let ask; // { timer } while a topic is being chosen
let chosen = 0;

/** What it knows about. Each age adds a dozen topics. */
function known() {
  let all = [];
  for (let i = 0; i <= pet.stage; i++) all = all.concat(TOPICS[i]);
  return all;
}
function openAsk(turn) {
  if (speech) endSpeech();
  if (trial) cancel(trial.timer);
  trial = undefined;
  mode = "ask";
  if (ask) cancel(ask.timer);
  ask = { timer: later(hush, 20000) };
  const all = known();
  chosen = (chosen + turn + all.length) % all.length;
  stepAside(() => mode === "ask" && act("idle"));
  dress(dressFor(all[chosen]));
  show([
    { id: "say0", type: "text", text: "Ask about", font: "small", color: "#FFFFFFB0", x: TEXT_X, y: -1, z_index: 6 },
    { id: "say1", type: "text", text: " ", font: "small", color: "#FFFFFFFF", x: TEXT_X, y: 7, z_index: 6 },
    { id: "pickword", type: "text", text: all[chosen], font: "small", color: LIGHT[settings.color], x: TEXT_X, y: 7, z_index: 7 },
  ]);
  const count = (t) => Object.keys(pet.liked).filter((k) => k.indexOf(t + "/") === 0).length;
  const from = Math.max(0, chosen - 5);
  listView("ASK ME ABOUT", `${all.length} topics`, all.map((name, i) => ({ name, note: i >= from && i < from + 11 && count(name) ? `${count(name)} taught` : "" })), chosen, "Turn: choose   Start: go");
}
function askNow() {
  cancel(ask.timer);
  ask = undefined;
  speak(known()[chosen], true);
}

// ------------------------------------------------------------------------------------------------ the menu and what is in it

let activity; // what is going on at the side: { start, input, redraw, stop }
let door;
let watcher;
let moments;
let timers;
let notice; // a reminder on the front display: { timer }

let aloud = ["", ""]; // what the activity shows on the front, for after a reminder
/** Two lines beside the pet, the second one in its light. */
function lines(a, b, color) {
  untype();
  const line = (id, t, y, color, z) => ({ id, type: "text", text: t || " ", font: "small", color, x: TEXT_X, y, z_index: z });
  show([line("say0", a, -1, "#FFFFFFFF", 6), line("say1", " ", 7, "#FFFFFFFF", 6), line("pickword", b, 7, color || LIGHT[settings.color], 7)]);
}
/** What the activities in the other files may use of this one. */
const host = {
  BACK_W,
  pet: () => pet,
  settings,
  name: () => settings.name,
  voice: () => STAGES[pet.stage],
  light: () => LIGHT[settings.color],
  alerting: () => !!notice,
  text,
  box,
  show,
  drop,
  setView,
  lines(a, b, color) {
    aloud = [a, b, color];
    if (!notice) lines(a, b, color);
  },
  list: listView,
  /** Large letters if they fit. */
  big: (id, t, x, y) => ((t = text(id, t, x, y, 15, "top_mid")), (t.font = t.text.length < 9 ? "large" : "small"), t),
  /** Puts the pet somewhere on the front display, for a game. */
  stand: (x) => show([{ id: "glim", type: "animation", path: `animations/glim_${settings.color}_${STAGES[pet.stage]}.anim`, section: "idle", loop: true, x, y: 0, z_index: 3 }].concat(clothes("idle", x))),
  dress,
  // the language model
  topics: known,
  word: (id) => mind.word(id),
  full: () => mind.full(),
  pieces: (words) => pieces(words).map((p) => p.t),
  width: widthOf,
  /** The words so far, and one that may be next; or with `more`, a cursor that waits. */
  say(words, candidate, more) {
    if (notice) return;
    if (candidate) offer(words, candidate);
    else type(words, more);
  },
  guesses: (head, guesses, at, footer) => voiceView(guesses, at, 0, false, head, footer),
  think(topic, then) {
    const nudge = tastes(topic);
    let stop;
    mind.reset();
    stop = mind.read(mind.id(`<${settings.personality}>`), { silent: true, count: 6, temperature: 0.7, nudge }, () => {
      stop = mind.read(mind.id(`<${topic}>`), { count: 6, temperature: 0.7, nudge }, then);
    });
    return () => stop && stop();
  },
  more: (id, then) => mind.read(id, { count: 6, temperature: 0.7, nudge: {} }, then),
  /** Keeps a choice made here on the bar. */
  set(key, value) {
    const page = pageSettings[key];
    if (!pet.own) pet.own = {};
    if (value === page) delete pet.own[key];
    else pet.own[key] = [value, page];
    settings[key] = value;
    if (key === "city" || key === "leave_at" || key === "weekdays") door = createDoor(host);
    if (key === "watch_what") watcher = createWatch(host);
    save();
    console.log(`chosen: ${key}`);
  },
  open,
  /** To the middle of the front display. */
  centre(then) {
    drop(["say0", "say1", "pickword", "shade", "shade2"]);
    const there = () => {
      aside = false;
      trying = trying || look();
      world(true);
      act("idle");
      then();
    };
    const away = aside;
    // At once, not after the hop: who presses something on the way gets the dark ground behind the words again.
    aside = false;
    if (away) act("back", there);
    else there();
  },
  /** A word being typed, its next letter lit. */
  type(label, typed, letter) {
    let t = typed;
    while (widthOf(t) > 42) t = t.slice(1);
    lines(label, " ");
    show([
      { id: "say1", type: "text", text: t || " ", font: "small", color: "#FFFFFFFF", x: TEXT_X, y: 7, z_index: 6 },
      { id: "pickword", type: "text", text: letter || " ", font: "small", color: LIGHT[settings.color], x: TEXT_X + widthOf(t), y: 7, z_index: 7 },
    ]);
  },
  /** The clock beside the pet, now. */
  clock: () => world(),
  // the background
  look,
  setLook(background, brightness) {
    trying = { background, brightness };
    world();
  },
  keepLook(background, brightness) {
    pet.look = { background, brightness, was: settings.background + settings.brightness };
    save(true);
    console.log(`background: ${background}, ${brightness}`);
  },
  sound,
  save,
  later,
  cancel,
  aside: stepAside,
  act: (section, then, led) => act(section, then, led ? LED[settings.color] : undefined),
  /** Ends the activity; the pet may say something about it. */
  leave(topic) {
    if (activity) activity.stop();
    activity = undefined;
    if (notice) cancel(notice.timer);
    notice = undefined;
    trying = undefined;
    if (!topic) return aside ? goHome() : rest();
    drop(["say0", "say1", "pickword"]);
    // A subject, or a subject and what made it think of that.
    if (Array.isArray(topic)) speak(topic[0], false, topic[1]);
    else speak(topic);
  },
};
function open(next) {
  if (speech) endSpeech();
  if (trial) cancel(trial.timer);
  trial = undefined;
  if (activity) activity.stop();
  mode = "activity";
  activity = next;
  next.start();
}
const MENU = [
  ["Talk", 0, [
    ["Ask me", () => `${known().length} topics`, () => ((activity = undefined), openAsk(0))],
    ["Write me", () => "9 things", () => open(createOrders())],
    ["Write with me", () => "you pick", () => open(wordplay.createWriter(host))],
    ["Mind meld", () => (pet.meld ? `best ${pet.meld}` : "game"), () => open(wordplay.createMeld(host))],
    ["Notebook", () => `${(pet.notes || []).length} lines`, () => open(wordplay.createNotebook(host))],
  ]],
  ["My day", 0, [
    ["Today", () => "", () => open(daily.createToday(host, door.sky(), moments))],
    ["Check in", () => daily.moodToday(pet) || "how are you", () => open(daily.createCheckIn(host))],
    ["Habits", () => { const h = daily.habitsOf(host); return `${h.filter((x) => x.done).length} of ${h.length}`; }, () => need("habits", settings.habits, () => open(daily.createHabits(host)))],
    ["Countdown", () => { const c = daily.countdown(settings); return c ? c.text : "set up"; }, () => need("countdown", settings.event_date, () => open(daily.createCountdown(host)))],
    ["Out the door", () => settings.leave_at || "set up", () => need("city", settings.city, () => need("leave", settings.leave_at, () => open(door)))],
    ["World clock", () => (settings.cities ? "" : "set up"), () => need("cities", settings.cities, () => open(createClocks(host)))],
    ["News", () => "Hacker News", () => open(more.createNews(host))],
  ]],
  ["Work", 0, [
    ["Focus", () => `${pet.len || 25} min`, () => open(createFocus(host))],
    ["Timer", () => timers.note(), () => open(timers)],
    ["Breathe", () => "2 min", () => open(daily.createBreathe(host))],
    ["Sign", () => "7 and yours", () => openCentred(createSign(host))],
    ["Watch", () => watcher.note(), () => need("watch", settings.watch_url || settings.watch_what !== "own", () => open(watcher))],
    ["Meeting cost", () => "", () => open(more.createMeeting(host))],
  ]],
  ["Play", 0, [
    ["Decide", () => "yes, no, dice", () => open(daily.createDecide(host))],
    ["Mind reader", () => (pet.mr && pet.mr.all ? `${Math.round((100 * pet.mr.right) / pet.mr.all)}%` : "game"), () => open(createReader(host))],
    ["20 questions", () => "game", () => open(createTwenty(host))],
    ["Quick hands", () => (pet.quick ? `${pet.quick} ms` : "game"), () => open(wordplay.createQuick(host))],
    ["Snack rain", () => (pet.snacks ? `best ${pet.snacks}` : "game"), () => openCentred(more.createSnacks(host))],
    ["Copy me", () => (pet.copy ? `best ${pet.copy}` : "game"), () => open(more.createCopy(host))],
    ["Score board", () => "", () => open(more.createScore(host))],
  ]],
  ["Glim", 0, [
    ["Background", () => (daily.PLACES.find((p) => p[0] === look().background) || ["", ""])[1], () => openCentred(daily.createPlace(host))],
    ["Outfit", () => OUTFITS.find((o) => o[0] === settings.outfit)[1], () => open(createWardrobe())],
    ["Set up", () => "everything", () => open(setup.createChoices(host))],
    ["Badges", () => `${daily.badges(host).filter((b) => b.got).length} got`, () => open(daily.createBadges(host))],
  ]],
];
/** What it wears while you use a thing, and already while the menu points at it. */
const DRESS = { "Write me": "glasses", "Write with me": "glasses", "Mind meld": "wizard", Notebook: "glasses", Habits: "band", Countdown: "party", "World clock": "shades", News: "glasses", Focus: "phones", Timer: "band", Sign: "headset", Watch: "crown", "Meeting cost": "headset", Decide: "wizard", "Mind reader": "wizard", "20 questions": "glasses", "Quick hands": "band", "Snack rain": "chef", "Copy me": "party", "Score board": "crown", Badges: "crown" };

const ORDERS = [["Excuse", "excuse"], ["Fortune", "fortune"], ["Commit message", "commit"], ["Tiny story", "story"], ["Pep talk", "pep"], ["Compliment", "compliment"], ["Roast", "roast"], ["Icebreaker", "icebreak"], ["Rubber duck", "duck"]];
let ordered = 0;
/** Things it writes when you ask: an excuse, a fortune, a commit message. */
function createOrders() {
  const c = daily.chooser(host, "Write me", () => "all new", () => ORDERS.map((o) => ({ name: o[0] })), "Turn: choose   Start: write", (i) => {
    ordered = i;
    activity.stop();
    activity = undefined;
    drop(["say0", "say1", "pickword"]);
    speak(ORDERS[i][1], "write", ORDERS[i][0]);
    return false;
  }, (i) => {
    const name = ORDERS[i][0].replace(" message", "");
    host.lines(name === "Rubber duck" ? "Be my" : /^[EI]/.test(name) ? "Write me an" : "Write me a", name);
    dress(dressFor(ORDERS[i][1]));
  });
  return Object.assign({}, c, { start: () => (c.start(), ordered && c.input("encoder", ordered)) });
}
/** The wardrobe: it tries on what you turn to. */
function createWardrobe() {
  const had = settings.outfit;
  const c = daily.chooser(host, "Outfit", () => `${OUTFITS.length - 2} to wear`, () => OUTFITS.map((o) => ({ name: o[1], note: o[0] === had ? "now" : o[0] === "auto" ? "work, weather, day" : "" })), "Turn: try on   Start: wear it", (i) => {
    settings.outfit = had;
    host.set("outfit", OUTFITS[i][0]);
    sound("learned");
    host.leave();
    return false;
  }, (i) => {
    settings.outfit = OUTFITS[i][0];
    host.lines(i ? "How about" : "I choose:", OUTFITS[i][1]);
    if (pose === "idle") act("idle");
  }, () => {
    settings.outfit = had;
    host.leave();
  });
  const at = OUTFITS.findIndex((o) => o[0] === had);
  return Object.assign({}, c, { start: () => (c.start(), at > 0 && c.input("encoder", at)), stop: () => activity && settings.outfit !== had && !(pet.own && pet.own.outfit && pet.own.outfit[0] === settings.outfit) && (settings.outfit = had) });
}
/** What is not set up yet is set up on the way. If it still is not, that is fine too. */
function need(step, has, go) {
  if (has) go();
  else open(setup.createStep(host, step, go));
}
let group = 0;
const picked = MENU.map(() => 0);
function menu() {
  let timer;
  let inside = false;
  function view() {
    cancel(timer);
    timer = later(() => host.leave(), 20000);
    const items = MENU[group][2];
    const title = (g) => (g[0] === "Glim" ? settings.name : g[0]);
    dress(inside ? DRESS[items[picked[group]][0]] : undefined);
    if (inside) {
      host.lines(title(MENU[group]), items[picked[group]][0]);
      listView(title(MENU[group]).toUpperCase(), " ", items.map((m) => ({ name: m[0], note: m[1]().slice(0, 13) })), picked[group], "Start: go   Back: menu");
    } else {
      host.lines("Let's see:", title(MENU[group]));
      listView(settings.name.toUpperCase(), STAGES[pet.stage].toUpperCase(), MENU.map((g) => ({ name: title(g), note: g[2].slice(0, 2).map((m) => m[0]).join(", ") })), group, "Turn: choose   Start: open");
    }
  }
  return {
    start() {
      stepAside(() => mode === "activity" && act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "encoder") {
        if (inside) picked[group] = (picked[group] + turn + MENU[group][2].length) % MENU[group][2].length;
        else group = (group + turn + MENU.length) % MENU.length;
        return view();
      }
      if (key === "back") {
        if (!inside) return host.leave();
        inside = false;
        return view();
      }
      if (!inside) {
        inside = true;
        return view();
      }
      cancel(timer);
      MENU[group][2][picked[group]][2]();
    },
    redraw: view,
    stop: () => cancel(timer),
  };
}
/** For what needs the whole front display: the pet goes back to the middle first. */
function openCentred(next) {
  activity.stop();
  activity = { input() {}, stop() {}, redraw() {} };
  host.centre(() => open(next));
}

/** A reminder comes over whatever is there, except a sentence or a trick, and gives it back after a while. A timer that
 * ran out does not wait for the end of a sentence. */
function remind() {
  if (!door || notice) return;
  if (activity && activity.quiet && !timers.due()) return;
  if (timers.due() && (speech || mode === "ask")) {
    if (speech) endSpeech();
    if (ask) cancel(ask.timer);
    ask = undefined;
    mode = "idle";
  }
  if (speech || (mode !== "idle" && mode !== "sleep" && mode !== "activity")) return;
  const news = timers.check() || door.check() || watcher.check();
  if (!news) return;
  const [a, b, ctx, loud] = news;
  console.log(`reminder: ${a} ${b}`);
  mode = "activity";
  const me = { ctx, timer: later(() => unremind(ctx), loud ? 30000 : 12000) };
  notice = me;
  const ring = (n) => {
    if (notice !== me || !n) return;
    sound("grow");
    me.ring = later(() => ring(n - 1), 3000);
  };
  ring(loud ? 9 : 1);
  if (activity && activity.quiet) activity.stop();
  drop(["big", "bar0", "bar1"]);
  if (ctx) dressed = dressFor(ctx);
  stepAside(() => {});
  lines(a, b);
  act("happy", undefined, LED[settings.color]);
}
function unremind(topic) {
  cancel(notice.timer);
  cancel(notice.ring);
  notice = undefined;
  drop(["say0", "say1", "pickword"]);
  if (activity && activity.quiet) return host.centre(() => activity && activity.start());
  if (activity && activity.centred) return host.leave();
  if (!activity) return topic ? speak(topic) : goHome();
  if (activity.redraw) return activity.redraw();
  lines(aloud[0], aloud[1], aloud[2]);
  act("idle");
}

/** What your treats taught it about a topic: words that became likelier or rarer there. */
function tastes(ctx) {
  const mine = {};
  for (const k of Object.keys(pet.liked)) if (k.indexOf(ctx + "/") === 0) mine[k.slice(ctx.length + 1)] = pet.liked[k];
  return mine;
}
/** A treat after a line makes its words likelier on this topic, a no makes them rarer. */
function taste(good) {
  const me = speech;
  for (const w of me.words) {
    if (w.length < 4) continue;
    const key = me.ctx + "/" + w;
    const v = Math.max(-2.5, Math.min(1.5, (pet.liked[key] || 0) + (good ? 0.5 : -0.9)));
    if (Math.abs(v) < 0.05) delete pet.liked[key];
    else pet.liked[key] = Math.round(v * 100) / 100;
  }
  const all = Object.keys(pet.liked);
  for (let i = 0; i < all.length - 160; i++) delete pet.liked[all[i]];
  if (good) wordplay.note(pet, me.words);
  pet.xp += good ? 2 : 1;
  cancel(me.timer);
  me.tasted = true;
  sound(good ? "eat" : "no");
  foot(good ? "Taught: more like that" : "Taught: less like that");
  act(good ? "eat" : "no", hush, good ? LED[settings.color] : undefined);
  save();
}

// ------------------------------------------------------------------------------------------------ tricks and treats

let trial; // { cue, trick, timer }: what it just did, and may be rewarded for

function choice(p) {
  let r = random();
  for (let i = 0; i < p.length; i++) if ((r -= p[i]) <= 0) return i;
  return 0;
}
function perform(cue) {
  if (trial) cancel(trial.timer);
  const trick = choice(chances(cue));
  mode = "trick";
  trial = { cue, trick };
  const me = trial;
  sound(TRICKS[trick]);
  act(TRICKS[trick], () => {
    if (trial === me) act("idle");
  });
  brainView(cue === ALONE ? undefined : cue, trick, "OK: treat   Back: no");
  me.timer = later(() => {
    trial = undefined;
    rest();
  }, FRAMES[TRICKS[trick]] * 40 + 3500);
}
/** One step of policy-gradient learning: a treat strengthens the wire that was used and weakens the others. */
function judge(good) {
  const { cue, trick, timer } = trial;
  cancel(timer);
  mode = "eating";
  trial = undefined;
  const p = chances(cue);
  const rate = good ? 1.5 : -1.2;
  const w = pet.w[cue];
  for (let i = 0; i < w.length; i++) w[i] = Math.max(-4, Math.min(4, w[i] + rate * ((i === trick ? 1 : 0) - p[i])));
  const now = chances(cue)[trick];
  const key = cue + "." + trick;
  const learned = good && now > 0.8 && !pet.known[key] && cue !== ALONE;
  if (learned) pet.known[key] = 1;
  if (now < 0.5) delete pet.known[key];
  pet.xp += good ? 2 : 1;
  console.log(`${good ? "treat" : "no"}: cue ${cue}, ${TRICKS[trick]} now ${Math.round(now * 100)}%`);
  sound(learned ? "learned" : good ? "eat" : "no");
  brainView(cue === ALONE ? undefined : cue, trick, learned ? `Learned: ${TRICKS[trick]}!` : `${TRICKS[trick]} is now ${Math.round(now * 100)}%`);
  act(good ? "eat" : "no", () => (learned ? act("happy", rest, LED[settings.color]) : rest()), good ? LED[settings.color] : undefined);
  save();
}

// ------------------------------------------------------------------------------------------------ its day

let nextIdea = 0;
let snack = 0;
const PAUSE = { calm: 240, normal: 90, lively: 35 };
function plan() {
  nextIdea = Date.now() + PAUSE[settings.chatty] * 1000 * (0.6 + 0.8 * random());
}
/** Back to the middle, with nothing to do. */
function rest() {
  if (pet.stage < 2 && pet.xp >= GROW_AT[pet.stage]) return grow();
  mode = "idle";
  aside = false;
  dressed = undefined;
  world(true);
  act("idle");
  brainView();
  plan();
  if (!pet.ready) open(setup.createSetup(host));
}
function grow() {
  mode = "grow";
  pet.stage++;
  save(true);
  sound(pet.stage ? "grow" : "hatch");
  brainView(undefined, undefined, pet.stage ? `${TOPICS[pet.stage].length} new topics!` : `Brain: ${Math.round(mind.size / 1000)}k weights`);
  act("grow", () => {
    mode = "idle";
    // A newborn is set up first; it has its say in there.
    if (!pet.ready) return rest();
    speak("hello");
  }, LED[settings.color]);
}
function sleep() {
  mode = "sleep";
  dressed = undefined;
  act("sleep");
  brainView(undefined, undefined, "Asleep");
  plan();
}
function topic() {
  const h = hour();
  const r = random();
  // What this day is like comes first, if there is something to say about it.
  const now = r < 0.3 && daily.subject(host, door.sky());
  if (now) return now;
  if (r < 0.5) {
    const all = known();
    return all[Math.floor(random() * all.length)];
  }
  if (r < 0.6) return "hungry";
  if (nightTime() && r < 0.8) return "night";
  if (h >= 6 && h < 10 && r < 0.75) return "morning";
  return "idle";
}
function tick() {
  if (pet.stage < 0) return world();
  if (mode !== "boot" && mode !== "grow") remind();
  if (mode === "idle" || mode === "sleep") world();
  if (mode === "idle" && pet.ready) {
    const seen = moments.check(door.sky(), (Date.now() - touched) / 60000);
    if (seen) return speak(seen[0], false, seen[1]);
  }
  if (mode === "idle" && nightTime() && Date.now() - touched > 180000) return sleep();
  if (mode === "sleep" && !nightTime()) return rest();
  if (Date.now() < nextIdea) return;
  if (mode === "sleep") speak("dream");
  else if (mode === "idle") random() < 0.4 ? perform(ALONE) : speak(topic());
}

// ------------------------------------------------------------------------------------------------ the egg

let taps = 0;
function hint(t) {
  show([{ id: "hint", type: "text", text: t, font: "small", color: "#FFFFFFE0", x: 71, y: 3, align: "top_right", z_index: 6 }]);
}
function tapEgg() {
  if (mode !== "egg") return;
  taps++;
  if (taps < 3) {
    mode = "egg-busy";
    sound(taps === 1 ? "tap" : "crack");
    hint(taps === 1 ? "Again" : "More!");
    act(taps === 1 ? "tap" : "crack", () => {
      mode = "egg";
      act(taps === 1 ? "egg" : "cracked");
    });
    return;
  }
  mode = "egg-busy";
  sound("crack");
  drop(["hint"]);
  act("hatch", grow, LED[settings.color]);
}

// ------------------------------------------------------------------------------------------------ hands

function onInput(event) {
  touched = Date.now();
  stir(touched);
  const { action } = event;
  const turn = action === "clockwise" ? 1 : action === "counterclockwise" ? -1 : 0;
  if (!turn && action !== "short") return;
  // Pressing the wheel is the same as OK.
  const key = turn ? "encoder" : event.key === "encoder" ? "ok" : event.key;
  if (mode === "egg" && turn) {
    // The first choice: which egg.
    if (taps) return;
    const all = setup.TINTS;
    host.set("color", all[(all.indexOf(settings.color) + turn + all.length) % all.length]);
    return act("egg");
  }
  if (mode === "egg") return tapEgg();
  if (mode === "egg-busy" || mode === "grow" || mode === "boot") return;
  if (mode === "sleep") {
    mode = "idle";
    return speak(nightTime() ? (random() < 0.6 ? "late" : "night") : "morning");
  }
  if (notice) return unremind(key === "start" || key === "ok" ? notice.ctx : undefined);
  if (activity) return activity.input(key, turn);
  if (mode === "ask") {
    if (key === "encoder") return openAsk(turn);
    return key === "back" ? hush() : askNow();
  }
  if (speech) {
    if (speech.done && speech.asked && !speech.tasted) {
      if (key === "encoder") return speech.asked === "write" ? open(createOrders()) : openAsk(turn);
      if (key === "start") {
        const { ctx, asked, why } = speech;
        endSpeech();
        return speak(ctx, asked, why);
      }
    }
    if (speech.tasted) return;
    if (speech.done && key === "start") return open(menu());
    if (key === "encoder") return steer(turn);
    if (key === "ok") return speech.done ? taste(true) : speech.steering ? commit() : undefined;
    if (key === "back") return speech.done ? taste(false) : hush();
    return hush();
  }
  if (key === "encoder") {
    // One turn sends many clicks. Only the first one asks for a trick.
    if (Date.now() - asked < 900) return;
    asked = Date.now();
    return perform(turn > 0 ? RIGHT : LEFT);
  }
  if (mode === "eating") return;
  if (key === "start") return open(menu());
  if (trial) return judge(key === "ok");
  if (key === "ok") {
    // A snack for nothing. It only counts now and then.
    mode = "eating";
    if (Date.now() - snack > 60000) {
      snack = Date.now();
      pet.xp++;
      save();
    }
    sound("eat");
    return act("eat", () => (random() < 0.3 ? ((mode = "idle"), speak("treat")) : rest()));
  }
  mode = "eating";
  sound("no");
  act("no", rest);
}
let asked = 0;

async function main() {
  listen("input", onInput);
  try {
    const r = await fetch(`${API}apps/settings?app_id=${APP}`);
    const values = (await r.json()).values || {};
    for (const k of Object.keys(settings)) if (typeof values[k] === typeof settings[k]) settings[k] = values[k];
    if (!LIGHT[settings.color]) settings.color = "aqua";
    settings.name = settings.name.replace(/[^\x20-\x7E]/g, "").trim().slice(0, 10) || "Glim";
  } catch (e) {
    console.error("settings: " + e);
  }
  for (const k of Object.keys(settings)) pageSettings[k] = settings[k];
  remember();
  applyOwn();
  timers = daily.createTimers(host);
  door = createDoor(host);
  watcher = createWatch(host);
  moments = createMoments(host);
  if (!OUTFITS.some((o) => o[0] === settings.outfit)) settings.outfit = "auto";
  world();
  if (pet.stage < 0) {
    mode = "egg";
    act("egg");
    hint("Press");
    setView("egg", [text("e.1", "Something is in here.", 72, 24, 15, "top_mid"), text("e.2", "Turn the wheel: which color?", 72, 38, 9, "top_mid"), text("e.3", "Press any button: hello?", 72, 50, 9, "top_mid")]);
  } else {
    const gone = Date.now() - pet.last;
    const day = new Date().toDateString();
    const fresh = pet.day !== day && hour() >= 5 && hour() < 11;
    pet.day = day;
    rest();
    if (pet.ready) speak(gone > 4 * 3600000 ? (fresh ? "morning" : "away") : "hello");
  }
  setInterval(tick, 2000);
  setInterval(() => save(), 15 * 60000);
}
main();
