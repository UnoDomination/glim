// The everyday things: today at a glance, how you feel, habits, a countdown, breathing, decisions, timers, a sign for the
// door, and the look of the place. Most of them end with a sentence that the language model writes about them.
import { random } from "./random.js";
import { twoLines } from "./widths.js";

const DAY = 86400000;
/** Days since 1970, by the clock on the wall. */
export const today = (at) => {
  const d = at ? new Date(at) : new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY);
};
const list = (t, n) => (t || "").split(",").map((x) => x.replace(/[^\x20-\x7E]/g, "").trim().slice(0, 14)).filter((x) => x).slice(0, n);
const clock = (s) => `${Math.floor(s / 60)}:${s % 60 < 10 ? "0" : ""}${s % 60}`;
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const YEAR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A list to turn through; `on(i)` is called for the chosen one. */
export function chooser(g, title, right, items, foot, on, moved, back) {
  let at = 0;
  const view = () => {
    const all = items();
    at = (at + all.length) % all.length;
    if (moved) moved(at, all[at]);
    else g.lines(title, all[at].name);
    g.list(title.toUpperCase(), right(), all, at, foot);
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "back") return back ? back() : g.leave();
      if (key === "encoder") at += turn;
      else if (on(at, key) === false) return;
      view();
    },
    redraw: view,
    stop() {},
  };
}

// ---------------------------------------------------------------- the day you count down to
export function countdown(settings) {
  const m = /^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})$/.exec((settings.event_date || "").trim());
  if (!m) return;
  const now = new Date();
  const at = (y) => today(new Date(y, m[2] - 1, +m[3], 12).getTime());
  let left = at(m[1] ? +m[1] : now.getFullYear()) - today();
  // A date without a year, or one gone by, comes round again: a birthday, a holiday.
  if (left < 0) left = at(now.getFullYear()) - today();
  if (left < 0) left = at(now.getFullYear() + 1) - today();
  return { left, name: list(settings.event_name, 1)[0] || "The day", text: left === 0 ? "today!" : left === 1 ? "tomorrow" : `${left} days` };
}
export function createCountdown(g) {
  const c = countdown(g.settings);
  const view = () => {
    if (!c) g.lines("Set a date", "in Set up");
    else g.lines(c.name, c.text);
    const e = [g.text("c.head", "COUNTDOWN", 2, 0, 15), g.box("c.rule", 0, 9, g.BACK_W, 1, 4), g.text("c.name", c ? c.name : "Menu: Glim, then Set up", 72, 16, 12, "top_mid"), g.big("c.n", c ? "" + c.left : "?", 72, 28), g.text("c.t", c ? (c.left === 1 ? "day to go" : "days to go") : "like 2026-12-25 or 12-25", 72, 50, 9, "top_mid")];
    // The last month, a mark for each day that is left.
    for (let i = 0; i < 28; i++) e.push(g.box(`c.d${i}`, 2 + i * 5, 63, 4, 4, c && i < c.left ? 11 : 2));
    e.push(g.text("c.foot", c ? "Start: what do you think?" : "Back: leave", 2, 72, 8));
    g.setView("count", e);
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key) {
      if (key === "encoder") return;
      g.leave(key === "back" || !c ? undefined : c.left <= 14 ? "soon" : "time");
    },
    redraw: view,
    stop() {},
  };
}

// ---------------------------------------------------------------- how are you?
const MOODS = [["Great", "happy", 5], ["Fine", "happy", 4], ["Bored", "bored", 3], ["Lazy", "lazy", 3], ["Tired", "tired", 2], ["Nervous", "nervous", 2], ["Stuck", "stuck", 2], ["Stressed", "stressed", 1], ["Sad", "sad", 1]];
export const moodToday = (pet) => {
  const m = pet.moods && pet.moods[pet.moods.length - 1];
  return m && m[0] === today() ? MOODS[m[1]][0] : undefined;
};
export function createCheckIn(g) {
  const pet = g.pet();
  if (!Array.isArray(pet.moods)) pet.moods = [];
  let timer;
  let topic;
  const pickOne = chooser(g, "I feel", () => `${pet.moods.length} days`, () => MOODS.map((m) => ({ name: m[0] })), "Turn: choose   Start: that", (i) => {
    const now = today();
    const last = pet.moods[pet.moods.length - 1];
    if (last && last[0] === now) last[1] = i;
    else {
      pet.moods.push([now, i]);
      pet.xp += 2;
    }
    if (pet.moods.length > 60) pet.moods.shift();
    g.save();
    topic = MOODS[i][1];
    chart();
    timer = g.later(() => g.leave(topic), 3500);
    return false;
  });
  function chart() {
    const now = today();
    const days = {};
    for (const [d, m] of pet.moods) days[d] = MOODS[m][2];
    const e = [g.text("d.head", "YOUR LAST 14 DAYS", 2, 0, 15), g.box("d.rule", 0, 9, g.BACK_W, 1, 4)];
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 14; i++) {
      const v = days[now - 13 + i] || 0;
      if (v) {
        sum += v;
        n++;
      }
      e.push(g.box(`d.b${i}`, 3 + i * 10, 58 - (v ? v * 9 : 1), 8, v ? v * 9 : 1, i === 13 ? 15 : v ? 8 : 3));
    }
    e.push(g.text("d.t", n < 3 ? "Come back tomorrow." : sum / n >= 3.5 ? "Mostly good days." : sum / n >= 2.4 ? "Up and down." : "A hard stretch. Go easy.", 2, 61, 12), g.text("d.foot", "Start: go on", 2, 72, 8));
    g.lines("Thanks", "I noted it");
    g.setView("moods", e);
  }
  return {
    start: pickOne.start,
    input(key, turn) {
      if (!topic) return pickOne.input(key, turn);
      if (key !== "encoder") g.leave(key === "back" ? undefined : topic);
    },
    redraw: () => (topic ? chart() : pickOne.redraw()),
    stop: () => g.cancel(timer),
  };
}

// ---------------------------------------------------------------- habits
export function habitsOf(g) {
  const pet = g.pet();
  if (!pet.habits) pet.habits = {};
  const now = today();
  return list(g.settings.habits, 6).map((name) => {
    const h = pet.habits[name] || (pet.habits[name] = { last: 0, streak: 0, best: 0 });
    return { name, h, done: h.last === now, streak: h.last >= now - 1 ? h.streak : 0 };
  });
}
export function createHabits(g) {
  let any = false;
  const pet = g.pet();
  const all = () => habitsOf(g);
  if (!all().length) return chooser(g, "Habits", () => "", () => [{ name: "in Set up" }], "Menu: Glim, then Set up", () => g.leave());
  return chooser(
    g, "Habits", () => `${all().filter((x) => x.done).length} of ${all().length} today`,
    () => all().map((x) => ({ name: (x.done ? "* " : "  ") + x.name, note: x.streak ? `${x.streak} day${x.streak === 1 ? "" : "s"}` : "-" })),
    "Start: done today   Back: leave",
    (i) => {
      const { h, done, streak, name } = all()[i];
      if (done) {
        h.last = h.was || 0;
        h.streak = Math.max(0, h.streak - 1);
      } else {
        h.was = h.last;
        h.last = today();
        h.streak = streak + 1;
        h.best = Math.max(h.best, h.streak);
        any = true;
        pet.xp += 2;
        g.sound("learned");
        g.act("happy", undefined, true);
        console.log(`habit ${name}: ${h.streak}`);
      }
      g.save();
      if (any && all().every((x) => x.done)) {
        g.leave("done");
        return false;
      }
    },
    (i, item) => g.lines(all()[i].done ? "Done!" : "Done?", item.name.slice(2)),
    () => g.leave(any ? "done" : undefined),
  );
}

// ---------------------------------------------------------------- breathing
const AIR = [["Calm", [5, 0, 5, 0]], ["Box", [4, 4, 4, 4]], ["Sleepy", [4, 7, 8, 0]]];
const STEPS = ["Breathe in", "Hold", "Breathe out", "Hold"];
export function createBreathe(g) {
  let timer;
  let going;
  const pick = chooser(g, "Breathe", () => "2 minutes", () => AIR.map(([name, s]) => ({ name, note: s.filter((x) => x).join("-") })), "Turn: choose   Start: go", (i) => {
    going = { s: AIR[i][1], step: 0, at: 0, end: Date.now() + 120000 };
    g.act("idle");
    beat();
    return false;
  });
  function beat() {
    const { s, step, at } = going;
    timer = g.later(beat, 1000);
    const part = (at + 1) / s[step];
    const full = step === 0 ? part : step === 1 ? 1 : step === 2 ? 1 - part : 0;
    g.lines(STEPS[step], "" + (s[step] - at));
    const r = Math.round(6 + 40 * full);
    g.setView("breathe", [g.text("r.head", "BREATHE", 2, 0, 15), g.text("r.left", clock(Math.max(0, Math.ceil((going.end - Date.now()) / 1000))), g.BACK_W, 0, 9, "top_right"), g.box("r.rule", 0, 9, g.BACK_W, 1, 4),
      g.box("r.o", 72 - r, 38 - Math.round(r * 0.56), 2 * r, Math.round(r * 1.12), 3), g.box("r.i", 72 - (r >> 1), 38 - Math.round(r * 0.28), r, Math.round(r * 0.56), 9, 4), g.text("r.t", STEPS[step], 72, 64, 15, "top_mid"), g.text("r.foot", "Back: stop", 2, 72, 8)]);
    if (++going.at < s[step]) return;
    going.at = 0;
    do going.step = (going.step + 1) % 4;
    while (!s[going.step]);
    if (going.step === 0 && Date.now() >= going.end) {
      g.pet().xp += 3;
      g.pet().calm = (g.pet().calm || 0) + 1;
      g.save();
      g.cancel(timer);
      timer = g.later(() => g.leave("breathe"), 900);
    }
  }
  return {
    start: pick.start,
    input(key, turn) {
      if (!going) return pick.input(key, turn);
      if (key === "back") g.leave();
    },
    redraw: () => going || pick.redraw(),
    stop: () => g.cancel(timer),
  };
}

// ---------------------------------------------------------------- decisions
export function createDecide(g) {
  let timer;
  let rolling = 0;
  const mine = list(g.settings.choices, 12);
  const kinds = [
    { name: "Yes or no", note: "it says why", faces: ["Yes", "No"] },
    { name: "Coin", note: "heads, tails", faces: ["Heads", "Tails"] },
    { name: "Dice", note: "1 to 6", faces: ["1", "2", "3", "4", "5", "6"] },
    { name: "My list", note: mine.length ? `${mine.length} things` : "set up", faces: mine.length ? mine : ["in Set up"] },
  ];
  let kind;
  let face = "";
  const pick = chooser(g, "Decide", () => "", () => kinds, "Turn: choose   Start: go", (i) => {
    kind = kinds[i];
    rolling = 9;
    g.sound("spin");
    g.act("think");
    roll();
    return false;
  });
  function show() {
    const [a, b] = twoLines(face);
    if (b) g.lines(a, b);
    else g.lines(rolling ? "Hmm..." : kind.name === "Yes or no" ? "I say" : "It is", a);
    g.setView("decide", [g.text("x.head", "DECIDE", 2, 0, 15), g.text("x.k", kind.name, g.BACK_W, 0, 9, "top_right"), g.box("x.rule", 0, 9, g.BACK_W, 1, 4), g.big("x.f", face, 72, 32), g.text("x.foot", rolling ? " " : "Start: again   Back: leave", 2, 72, 8)]);
  }
  function roll() {
    const next = kind.faces[Math.floor(random() * kind.faces.length)];
    face = next;
    rolling--;
    show();
    if (rolling) {
      timer = g.later(roll, 60 + 25 * (9 - rolling));
      return;
    }
    g.sound("learned");
    console.log(`decided: ${kind.name}, ${face}`);
    if (kind.faces[0] === "Yes") timer = g.later(() => g.leave(face === "Yes" ? "yes" : "nope"), 1400);
    else g.act("happy", () => g.act("idle"));
  }
  return {
    start: pick.start,
    input(key, turn) {
      if (!kind) return pick.input(key, turn);
      if (key === "back") return g.leave();
      if (rolling || key === "encoder" || kind.faces[0] === "Yes") return;
      rolling = 9;
      g.act("think");
      roll();
    },
    redraw: () => (kind ? show() : pick.redraw()),
    stop: () => g.cancel(timer),
  };
}

// ---------------------------------------------------------------- timer, stopwatch, alarm and the little nudges: they go on whatever Glim does
const NUDGES = [["Drink some", "water", "water"], ["Stand up,", "stretch", "exercise"], ["Look out", "a window", "breathe"], ["Take a", "short walk", "walk"]];
export function createTimers(g) {
  let minutes = 5;
  let end = 0; // the timer
  let from = 0; // the stopwatch
  let tick;
  let nudged = Date.now();
  let turn = 0;
  let open = false;
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const wake = () => {
    const m = /^(\d{1,2}):(\d\d)$/.exec((g.settings.alarm || "").trim());
    return m ? +m[1] * 60 + +m[2] : -1;
  };
  function view() {
    g.cancel(tick);
    const run = end || from;
    const t = end ? clock(left()) : from ? clock(Math.floor((Date.now() - from) / 1000)) : minutes ? `${minutes} min` : "Stopwatch";
    g.lines(end ? "Timer" : from ? "Stopwatch" : minutes ? "Timer" : "Count up:", t);
    g.setView("timer", [g.text("t.head", "TIMER", 2, 0, 15), g.text("t.a", wake() < 0 ? "no alarm" : `alarm ${g.settings.alarm}`, g.BACK_W, 0, 9, "top_right"), g.box("t.rule", 0, 9, g.BACK_W, 1, 4), g.big("t.t", t, 72, 26),
      g.box("t.b0", 2, 54, 140, 4, 3), g.box("t.b1", 2, 54, end ? Math.round(140 * (left() / (minutes * 60))) : 1, 4, 13), g.text("t.n", run ? "It goes on if you leave." : "Turn to 0 for a stopwatch.", 2, 61, 9), g.text("t.foot", run ? "Start: stop   Back: leave" : "Turn: length   Start: go", 2, 72, 8)]);
    if (run && open) tick = g.later(view, 1000);
  }
  return {
    note: () => (end ? clock(left()) : from ? "running" : wake() < 0 ? "5 min" : g.settings.alarm),
    start() {
      open = true;
      g.aside(() => open && g.act("idle"));
      view();
    },
    input(key, by) {
      if (key === "back") return g.leave();
      if (key === "encoder") {
        if (end || from) return;
        minutes = Math.max(0, Math.min(120, minutes + (minutes > 20 || (minutes === 20 && by > 0) ? 5 : 1) * by));
      } else if (end || from) {
        end = from = 0;
        g.sound("no");
      } else {
        if (minutes) end = Date.now() + minutes * 60000;
        else from = Date.now();
        g.sound("tap");
      }
      view();
    },
    redraw: view,
    stop() {
      open = false;
      g.cancel(tick);
    },
    /** True when something must be said now, even over a sentence. */
    due: () => (end && Date.now() >= end) || false,
    check() {
      if (end && Date.now() >= end) {
        end = 0;
        g.pet().timers = (g.pet().timers || 0) + 1;
        return ["Time is up!", `${minutes} min`, "done", true];
      }
      const pet = g.pet();
      const d = new Date();
      const m = d.getHours() * 60 + d.getMinutes();
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      if (wake() >= 0 && m >= wake() && m < wake() + 5 && pet.woke !== today() && !(g.settings.weekdays && weekend)) {
        pet.woke = today();
        g.save(true);
        return ["Wake up!", g.settings.alarm, "morning", true];
      }
      const c = countdown(g.settings);
      if (c && c.left === 0 && m >= 540 && pet.partied !== today()) {
        pet.partied = today();
        g.save();
        return [c.name, "is today!", "birthday"];
      }
      const every = +g.settings.nudge * 60000;
      if (!every || Date.now() - nudged < every) return;
      nudged = Date.now();
      if (d.getHours() < 9 || d.getHours() >= 18) return;
      return NUDGES[turn++ % NUDGES.length];
    },
  };
}

// ---------------------------------------------------------------- a sign for people who walk by
export function createSign(g) {
  const signs = [["On a call", "#FF2020FF"], ["Do not disturb", "#FF2020FF"], ["Deep work", "#FF8000FF"], ["Back soon", "#FFC000FF"], ["At lunch", "#FFC000FF"], ["Come say hi", "#20FF60FF"], ["Free to talk", "#20FF60FF"]];
  const own = (g.settings.sign || "").replace(/[^\x20-\x7E]/g, "").trim();
  if (own) signs.unshift([own, "#40A0FFFF"]);
  let up;
  const pick = chooser(g, "Sign", () => "", () => signs.map((s) => ({ name: s[0].slice(0, 26) })), "Turn: choose   Start: put up", (i) => {
    up = signs[i];
    show();
    g.act("happy", () => up && g.act("idle"));
    return false;
  }, (i) => g.lines.apply(null, twoLines(signs[i][0])));
  const show = () => {
    const [a, b] = twoLines(up[0]);
    if (b) g.lines(a, b, up[1]);
    else g.lines(" ", a, up[1]);
    g.setView("sign", [g.box("z.a", 0, 0, g.BACK_W, 80, 15), g.text("z.t", up[0].slice(0, 26), 72, 32, 0, "top_mid"), g.text("z.f", "Back: take it down", 72, 62, 6, "top_mid")]);
  };
  return { start: pick.start, input: (key, turn) => (!up ? pick.input(key, turn) : key === "back" ? g.leave() : undefined), redraw: () => (up ? show() : pick.redraw()), stop() {} };
}

// ---------------------------------------------------------------- today at a glance
/** What there is to say about this day: the subject the model gets when it speaks of its own accord. */
export function subject(g, sky) {
  const all = [];
  const c = countdown(g.settings);
  if (c && c.left > 0 && c.left <= 7) all.push("soon");
  if (sky) all.push(sky.wet >= 50 ? "wet" : sky.low <= 8 ? "cold" : sky.high >= 27 ? "hot" : "clear");
  if (new Date().getHours() >= 17 && habitsOf(g).some((x) => !x.done)) all.push("habits");
  return all.length ? all[Math.floor(random() * all.length)] : undefined;
}
export function createToday(g, sky) {
  const pet = g.pet();
  const d = new Date();
  const h = habitsOf(g);
  const c = countdown(g.settings);
  const m = pet.mins && pet.mins[0] === today() ? pet.mins[1] : 0;
  const rows = [
    ["Weather", sky ? `${sky.now}C, rain ${sky.wet}%` : g.settings.city ? "no answer yet" : "set a city"],
    ["Habits", h.length ? `${h.filter((x) => x.done).length} of ${h.length} done` : "set them up"],
    ["Focus", m ? `${m} min` : "not yet"],
    ["You feel", moodToday(pet) || "check in"],
    [c ? c.name : "Countdown", c ? c.text : "set a date"],
    [g.name(), `${pet.xp} points`],
  ];
  const view = () => {
    g.lines(`${WEEK[d.getDay()]} ${d.getDate()} ${YEAR[d.getMonth()]}`, sky ? `${sky.now}C now` : c ? `${c.left} to go` : "Hello!");
    g.list("TODAY", `${WEEK[d.getDay()]} ${d.getDate()} ${YEAR[d.getMonth()]}`, rows.map((r) => ({ name: r[0], note: r[1] })), -1, "Start: a thought   Back: leave");
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key) {
      if (key !== "encoder") g.leave(key === "back" ? undefined : subject(g, sky) || (d.getHours() < 11 ? "morning" : "time"));
    },
    redraw: view,
    stop() {},
  };
}

// ---------------------------------------------------------------- the place it lives in
export const PLACES = [["auto", "Time of day"], ["forest", "Forest"], ["meadow", "Meadow"], ["ocean", "Ocean"], ["space", "Space"], ["city", "City night"], ["rain", "Rain"], ["snow", "Snow"], ["sakura", "Sakura"], ["code", "Green code"], ["pastel", "Pastel"], ["black", "Black"], ["dawn", "Dawn"], ["day", "Day"], ["dusk", "Dusk"], ["night", "Night"]];
const LIGHTS = ["normal", "darker", "lighter"];
export function createPlace(g) {
  const had = g.look();
  let { background: bg, brightness: light } = had;
  let at = Math.max(0, PLACES.findIndex((p) => p[0] === bg));
  const view = () => g.list("BACKGROUND", light, PLACES.map((p) => ({ name: p[1], note: p[0] === had.background ? "now" : "" })), at, "Start: light   OK: keep");
  return {
    centred: true,
    start: view,
    input(key, turn) {
      if (key === "back") {
        g.setLook(had.background, had.brightness);
        return g.leave();
      }
      if (key === "ok") {
        g.keepLook(bg, light);
        g.sound("learned");
        return g.leave();
      }
      if (key === "encoder") at = (at + turn + PLACES.length) % PLACES.length;
      else light = LIGHTS[(LIGHTS.indexOf(light) + 1) % 3];
      bg = PLACES[at][0];
      g.setLook(bg, light);
      view();
    },
    stop() {},
  };
}

// ---------------------------------------------------------------- badges
export function badges(g) {
  const p = g.pet();
  const best = Object.keys(p.habits || {}).reduce((n, k) => Math.max(n, p.habits[k].best || 0), 0);
  return [
    ["First words", p.said || 0, 1], ["Chatterbox", p.said || 0, 100], ["Teacher", Object.keys(p.liked).length, 50], ["Trick master", Object.keys(p.known).length, 2], ["Focused", p.focused || 0, 60], ["Deep worker", p.focused || 0, 1000],
    ["Week of habit", best, 7], ["Month of habit", best, 30], ["Know thyself", (p.moods || []).length, 14], ["Calm", p.calm || 0, 5], ["Poet", (p.notes || []).length, 5], ["Mind meld", p.meld || 0, 5], ["Quick hands", p.quick ? 600 - Math.min(599, p.quick) : 0, 300], ["All grown up", p.stage, 2], ["All set", p.setup || 0, 1],
  ].map(([name, have, need]) => ({ name, note: have >= need ? "got it" : `${Math.floor((100 * have) / need)}%`, got: have >= need }));
}
export const createBadges = (g) => chooser(g, "Badges", () => `${badges(g).filter((b) => b.got).length} of ${badges(g).length}`, () => badges(g), "Back: leave", () => {}, (i, b) => g.lines.apply(null, [b.got ? "You have" : "Not yet:", b.name].map((x) => x.slice(0, 13))));
