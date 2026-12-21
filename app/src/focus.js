// Focus with Glim: a timer that learns when you do your best work, and creatures that evolve only while you work.
import { today } from "./daily.js";
import { random } from "./random.js";

// ---- the creatures: ten of them, each a brain of ten weights. Food and poison are pulled or pushed by what they evolve.
const MANY = 10;
const LIFE = 60;
const W = 72;
const H = 54;
const near = (a, b) => Math.abs(a.x - b.x) < 5 && Math.abs(a.y - b.y) < 5;
const place = () => ({ x: Math.floor(random() * (W - 6)), y: Math.floor(random() * (H - 6)) });
const unit = (v) => (v > 2 ? 1 : v < -2 ? -1 : 0);

function life(genes) {
  return { genes, me: place(), food: place(), bad: place(), score: 0 };
}
function step(l) {
  const { genes: g, me, food, bad } = l;
  const fx = unit(food.x - me.x);
  const fy = unit(food.y - me.y);
  const bx = Math.abs(bad.x - me.x) < 14 ? unit(bad.x - me.x) : 0;
  const by = Math.abs(bad.y - me.y) < 14 ? unit(bad.y - me.y) : 0;
  const vx = g[0] * fx + g[1] * fy + g[2] * bx + g[3] * by + g[4];
  const vy = g[5] * fx + g[6] * fy + g[7] * bx + g[8] * by + g[9];
  me.x = Math.max(0, Math.min(W - 6, Math.round(me.x + Math.max(-4, Math.min(4, vx * 2)))));
  me.y = Math.max(0, Math.min(H - 6, Math.round(me.y + Math.max(-4, Math.min(4, vy * 2)))));
  if (near(me, food)) {
    l.score++;
    l.food = place();
  }
  if (near(me, bad)) {
    l.score--;
    l.bad = place();
  }
}
export function createEvolution(saved) {
  const gene = () => Math.round((random() * 2 - 1) * 100) / 100;
  const born = () => {
    const g = [];
    for (let i = 0; i < 10; i++) g.push(gene());
    return g;
  };
  // Nudged copies of the best brain so far, and a stranger or two.
  const child = (g) => g.map((v) => (random() < 0.3 ? Math.round(Math.max(-3, Math.min(3, v + (random() - 0.5) * 1.6)) * 100) / 100 : v));
  let { gen, best, score } = saved || { gen: 0, best: born(), score: -9 };
  let at = 0;
  let round = [];
  let live = life(best);
  return {
    get live() {
      return live;
    },
    saved: () => ({ gen, best, score }),
    /** One creature lives its whole life. After ten of them, the best one's children are next. */
    turn() {
      const genes = at === 0 ? best : at < 8 ? child(best) : born();
      const l = life(genes);
      for (let i = 0; i < LIFE * 2; i++) step(l);
      round.push({ genes, score: l.score });
      if (++at < MANY) return;
      let top = round[0];
      for (const r of round) if (r.score > top.score) top = r;
      if (top !== round[0]) best = top.genes;
      score = top.score;
      gen++;
      at = 0;
      round = [];
      live = life(best);
    },
    move() {
      step(live);
    },
  };
}

// ---- the coach
const EMPTY = () => {
  const h = [];
  for (let i = 0; i < 24; i++) h.push([0, 0]);
  return h;
};
/** How likely you are to finish a session begun at this hour; the hours beside it count a little. */
function odds(hours, h) {
  let done = 1;
  let all = 2;
  for (const [d, w] of [[0, 1], [1, 0.4], [23, 0.4]]) {
    const [a, b] = hours[(h + d) % 24];
    done += a * w;
    all += (a + b) * w;
  }
  return done / all;
}
export function advice(pet) {
  const hours = pet.hours || EMPTY();
  let n = 0;
  for (const [a, b] of hours) n += a + b;
  if (n < 3) return { n, text: `Learning your day: ${n} of 3` };
  let best = 0;
  for (let h = 1; h < 24; h++) if (hours[h][0] && odds(hours, h) * Math.min(3, hours[h][0] + 1) > odds(hours, best) * Math.min(3, hours[best][0] + 1)) best = h;
  return { n, best, text: `Best work: ${best}:00, ${Math.round(odds(hours, best) * 100)}%` };
}

export function createFocus(g) {
  const pet = g.pet();
  if (!Array.isArray(pet.hours) || pet.hours.length !== 24) pet.hours = EMPTY();
  let minutes = pet.len || 25;
  let state = "pick";
  let end = 0;
  let begun = 0;
  let evo;
  let timer;
  let beat = 0;

  function pickView() {
    g.lines("Focus for", `${minutes} min`);
    const now = new Date().getHours();
    const e = [g.text("f.head", "FOCUS COACH", 2, 0, 15), g.text("f.n", `${advice(pet).n} session${advice(pet).n === 1 ? "" : "s"}`, g.BACK_W, 0, 9, "top_right"), g.box("f.rule", 0, 9, g.BACK_W, 1, 4)];
    for (let h = 0; h < 24; h++) {
      const [a, b] = pet.hours[h];
      const tall = a + b ? Math.round(34 * odds(pet.hours, h)) : 1;
      e.push(g.box(`f.h${h}`, 6 * h, 54 - tall, 5, tall, h === now ? 15 : a + b ? 9 : 4));
    }
    e.push(g.text("f.t0", "0", 0, 55, 7), g.text("f.t1", "12", 70, 55, 7), g.text("f.t2", "23", g.BACK_W, 55, 7, "top_right"));
    e.push(g.text("f.advice", advice(pet).text, 2, 63, 15), g.text("f.foot", "Turn: length   Start: go", 2, 72, 8));
    g.setView("focus", e);
  }
  const clock = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const m = Math.floor(s / 60);
    return `${m}:${s % 60 < 10 ? "0" : ""}${s % 60}`;
  };
  function frontClock() {
    if (g.alerting()) return;
    const done = Math.min(1, 1 - (end - Date.now()) / (minutes * 60000));
    g.show([
      { id: "big", type: "text", text: clock(), font: "large", color: "#FFFFFFFF", x: 47, y: 1, align: "top_mid", z_index: 6 },
      { id: "bar0", type: "rectangle", x: 24, y: 14, width: 46, height: 1, fill: "solid", fill_colors: ["#FFFFFF30"], border_width: 0, z_index: 6 },
      { id: "bar1", type: "rectangle", x: 24, y: 14, width: Math.max(1, Math.round(46 * done)), height: 1, fill: "solid", fill_colors: [g.light()], border_width: 0, z_index: 7 },
    ]);
  }
  function world() {
    const { live } = evo;
    const s = evo.saved();
    const e = [
      g.text("e.head", "WHILE YOU WORK", 2, 0, 15), g.text("e.time", clock(), g.BACK_W, 0, 15, "top_right"), g.box("e.rule", 0, 9, g.BACK_W, 1, 4),
      g.box("e.edge", W + 1, 11, 1, H + 1, 4),
      g.box("e.food", live.food.x + 1, 11 + live.food.y + 1, 3, 3, 9),
      g.box("e.bad0", live.bad.x, 11 + live.bad.y + 2, 5, 1, 6), g.box("e.bad1", live.bad.x + 2, 11 + live.bad.y, 1, 5, 6),
      g.box("e.me", live.me.x, 11 + live.me.y, 5, 5, 15),
      g.text("e.gen", `Generation ${s.gen}`, 78, 14, 11), g.text("e.score", `Best ate ${Math.max(0, s.score)}`, 78, 25, 11),
      g.text("e.k0", "White: eater", 78, 42, 7), g.text("e.k1", "Cross: poison", 78, 52, 7),
      g.text("e.foot", state === "sure" ? "OK: give up   Start: go on" : "They evolve while you focus", 2, 72, 8),
    ];
    g.setView("evolve", e);
  }
  function tick() {
    if (state !== "run" && state !== "sure") return;
    if (Date.now() >= end) return finish(true);
    timer = g.later(tick, 1000);
    beat++;
    evo.turn();
    evo.move();
    evo.move();
    if (state === "run") frontClock();
    world();
    if (beat % 300 === 0) {
      pet.evo = evo.saved();
      g.save();
    }
  }
  function finish(good) {
    g.cancel(timer);
    state = "over";
    pet.evo = evo.saved();
    const went = Math.round((Date.now() - begun) / 60000);
    // A session given up in its first two minutes says nothing about you.
    if (good || went >= 2) pet.hours[new Date(begun).getHours()][good ? 0 : 1]++;
    if (good) pet.len = Math.min(90, pet.len && pet.won ? minutes + 5 : minutes);
    else if (went >= 2) pet.len = Math.max(10, Math.round(went / 5) * 5);
    pet.won = good;
    console.log(`focus ${good ? "done" : "given up"} after ${went} of ${minutes} min, generation ${pet.evo.gen}`);
    g.drop(["big", "bar0", "bar1"]);
    if (!good) {
      g.save();
      g.sound("no");
      return g.leave("focus");
    }
    pet.xp += Math.max(1, Math.round(minutes / 5));
    pet.focused = (pet.focused || 0) + minutes;
    pet.mins = [today(), (pet.mins && pet.mins[0] === today() ? pet.mins[1] : 0) + minutes];
    g.save(true);
    g.sound("grow");
    g.lines("Done!", `+${Math.max(1, Math.round(minutes / 5))} grown`);
    g.act("happy", () => g.leave("happy"), true);
  }
  return {
    start() {
      g.aside(() => state === "pick" && g.act("idle"));
      pickView();
    },
    input(key, turn) {
      if (state === "pick") {
        if (key === "encoder") {
          minutes = Math.max(5, Math.min(90, minutes + 5 * turn));
          return pickView();
        }
        if (key === "back") return g.leave();
        state = "run";
        begun = Date.now();
        end = begun + minutes * 60000;
        evo = createEvolution(pet.evo);
        g.drop(["say0", "say1", "pickword"]);
        g.sound("learned");
        g.act("think");
        return tick();
      }
      if (state === "run") {
        if (key !== "back") return;
        state = "sure";
        g.drop(["big", "bar0", "bar1"]);
        g.lines("Give up?", "OK = yes");
        return world();
      }
      if (state === "sure") {
        if (key === "ok") return finish(false);
        state = "run";
        g.drop(["say0", "say1", "pickword"]);
        frontClock();
        world();
      }
    },
    redraw() {
      if (state === "pick") return pickView();
      if (state === "sure") g.lines("Give up?", "OK = yes");
      if (state !== "run") return;
      g.act("think");
      frontClock();
    },
    stop() {
      g.cancel(timer);
      g.drop(["big", "bar0", "bar1"]);
    },
  };
}
