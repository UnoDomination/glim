// The setup: everything that can be chosen, chosen on the bar itself, with the wheel. It runs after the egg hatches, a
// short way or all the way, and each step can be opened again from the menu.
import { PLACES, chooser, countdown } from "./daily.js";
import { pick } from "./mind.js";
import { READY, find, json } from "./outside.js";
import { random } from "./random.js";

const COLORS = [["aqua", "Aqua"], ["coral", "Coral"], ["gold", "Gold"]];
const NAMES = ["Glim", "Pip", "Mochi", "Bean", "Nova", "Pixel", "Biscuit", "Ziggy"];
const TEMPERS = [["sweet", "Sweet", "kind and warm"], ["sassy", "Sassy", "will judge you"], ["dev", "Developer", "ships it"]];
const SAMPLE = { sweet: ["You did", "so well!"], sassy: ["Oh. You", "again."], dev: ["It works", "on my bar"] };
const HABITS = ["Water", "Move", "Read", "Sleep early", "Stretch", "Walk", "No phone", "Fruit", "Meditate", "Tidy up", "Practice", "Call home"];
const CITIES = ["London", "New York", "San Francisco", "Tokyo", "Paris", "Berlin", "Sydney", "Singapore", "Dubai", "Mumbai", "Bangalore", "Hong Kong", "Seoul", "Toronto", "Chicago", "Sao Paulo", "Mexico City", "Madrid", "Amsterdam", "Istanbul", "Lagos", "Cairo", "Auckland", "Los Angeles"];
const DATES = [["Birthday", ""], ["Holiday", ""], ["Launch day", ""], ["Wedding", ""], ["Exam", ""], ["New Year", "01-01"], ["Halloween", "10-31"], ["Christmas", "12-25"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LONG = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ -.,!0123456789";
const two = (n) => (n < 10 ? "0" : "") + n;
const split = (t) => (t || "").split(",").map((x) => x.trim()).filter((x) => x);

/** During the first setup Back skips a step, and each step says so. */
let first = false;
const foot = () => (first ? "Start: that   Back: skip" : "Turn: choose   Start: that");

/** Lets the model write a line, word by word. Returns what stops it. */
function write(g, topic, head, then) {
  const words = [];
  let stop;
  const next = (guesses) => {
    let w = pick(guesses);
    if (w.id === 0 && words.length < 2) w = guesses.find((x) => x.id !== 0);
    g.guesses(head, guesses, guesses.indexOf(w), "It writes this now. Start: skip");
    if (w.id === 0 || g.full()) {
      g.say(words);
      return then(words);
    }
    words.push(g.word(w.id));
    g.say(words, undefined, true);
    stop = g.more(w.id, next);
  };
  g.act("think");
  g.say([], undefined, true);
  stop = g.think(topic, next);
  return () => stop && stop();
}

/** Typing with a wheel: turn for the letter, press it to take it. */
function typer(g, label, first, most, done, back) {
  let text = first;
  let at = 0;
  const cap = () => !text || text[text.length - 1] === " ";
  const letter = (i) => {
    const c = LETTERS[(i + LETTERS.length * 2) % LETTERS.length];
    return cap() ? c : c.toLowerCase();
  };
  const view = () => {
    const c = letter(at);
    g.type(label, text, text.length < most ? (c === " " ? "_" : c) : "");
    const e = [g.text("y.head", label.toUpperCase(), 2, 0, 15), g.text("y.n", `${text.length} of ${most}`, g.BACK_W, 0, 9, "top_right"), g.box("y.rule", 0, 9, g.BACK_W, 1, 4), g.text("y.t", text || "...", 72, 15, 15, "top_mid"), g.box("y.on", 63, 30, 18, 18, 15)];
    for (let i = -4; i <= 4; i++) {
      const l = letter(at + i);
      e.push(i ? g.text(`y.l${i + 4}`, l === " " ? "_" : l, 72 + i * 15, 35, Math.max(3, 12 - 2 * Math.abs(i)), "top_mid") : g.text("y.c", l === " " ? "space" : l, 72, 35, 0, "top_mid"));
    }
    e.push(g.text("y.h", "Press the wheel: take it", 2, 56, 9), g.text("y.f", text ? "Start: done   Back: erase" : "Start: skip   Back: go back", 2, 72, 8));
    g.setView("type", e);
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "encoder") at = (at + turn + LETTERS.length) % LETTERS.length;
      else if (key === "ok") {
        if (text.length < most) text += letter(at);
        g.sound("tap");
      } else if (key === "back") {
        if (!text) return back();
        text = text.slice(0, -1);
      } else return done(text.trim());
      view();
    },
    stop() {},
  };
}

/** A few wheels one after the other: hour and minute, month and day. */
function dials(g, title, parts, show, done, back) {
  let i = 0;
  const v = parts.map((p) => p.first);
  const view = () => {
    const [a, b] = show(v, i);
    g.lines(title, a);
    g.setView("dials", [g.text("j.head", title.toUpperCase(), 2, 0, 15), g.box("j.rule", 0, 9, g.BACK_W, 1, 4), g.text("j.w", parts[i].name, 72, 16, 9, "top_mid"), g.big("j.v", a, 72, 30), g.text("j.t", b || " ", 72, 54, 9, "top_mid"), g.text("j.f", "Turn: change   Start: next", 2, 72, 8)]);
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "encoder") {
        const n = parts[i].size(v);
        v[i] = (v[i] + turn + n) % n;
      } else if (key === "back") {
        if (i === 0) return back();
        i--;
      } else if (parts[i].last && parts[i].last(v)) return done(v);
      else if (++i === parts.length) return done(v);
      view();
    },
    stop() {},
  };
}

/** One out of a list; `live` shows it while you turn. */
function one(g, title, all, now, live, done, back) {
  let turned = false;
  const step = chooser(g, title, () => " ", () => all.map((x) => ({ name: x[1], note: x[2] || (x[0] === now ? "now" : "") })), foot(), (i) => {
    done(all[i][0]);
    return false;
  }, (i) => {
    // The preview comes with every turn, not only at the end. `turned` is false for the first look.
    if (!live || !live(all[i][0], turned)) g.lines(title, all[i][1].slice(0, 13));
    turned = true;
  }, back);
  // Begins on what is chosen now.
  const at = Math.max(0, all.findIndex((x) => x[0] === now));
  return { start: () => (step.start(), at && ((turned = false), step.input("encoder", at))), input: step.input, stop() {} };
}
/** Several out of a list, with a tick. */
function many(g, title, all, chosen, most, done, back, live) {
  return Object.assign(chooser(g, title, () => `${chosen.length} of ${most}`, () => all.map((name) => ({ name: (chosen.indexOf(name) < 0 ? "  " : "* ") + name })), "Press wheel: tick   Start: next", (i, key) => {
    if (key === "start") {
      done(chosen);
      return false;
    }
    const had = chosen.indexOf(all[i]);
    if (had >= 0) chosen.splice(had, 1);
    else if (chosen.length < most) chosen.push(all[i]);
    g.sound(had >= 0 ? "no" : "tap");
  }, (i) => {
    g.lines(chosen.indexOf(all[i]) < 0 ? title : "Yes:", all[i].slice(0, 13));
    if (live) live(all[i]);
  }, back));
}
const time = (g, title, key, first) => (done, back) => {
  const m = /^(\d{1,2}):(\d\d)$/.exec(g.settings[key] || "");
  return dials(g, title, [
    { name: "Hour, or off", size: () => 25, first: m ? +m[1] + 1 : first, last: (v) => v[0] === 0 },
    { name: "Minutes", size: () => 12, first: m ? Math.floor(+m[2] / 5) : 0 },
  ], (v, i) => (v[0] === 0 ? ["Off"] : [`${v[0] - 1}:${two(v[1] * 5)}`, i ? "Start: that" : "Start: minutes"]), (v) => {
    g.set(key, v[0] ? `${v[0] - 1}:${two(v[1] * 5)}` : "");
    done();
  }, back);
};
const enumOf = (g, title, key, all, live) => (done, back) => {
  const had = g.settings[key];
  return one(g, title, all, had, live, (v) => (g.set(key, v), done()), () => {
    if (live) live(had);
    back();
  });
};
/** A preview from the internet: only asked when the wheel rests, and only shown if it still rests there. */
function peeker(g) {
  const seen = {};
  let at;
  let timer;
  return {
    show(key, ask) {
      at = key;
      g.cancel(timer);
      if (seen[key]) return g.lines(seen[key][0], seen[key][1]);
      timer = g.later(() => ask().then((l) => {
        seen[key] = l;
        if (at === key) g.lines(l[0], l[1]);
      }, (e) => console.log(`no preview: ${e}`)), 500);
    },
    stop() {
      at = undefined;
      g.cancel(timer);
    },
  };
}
const ending = (step, stop) => Object.assign({}, step, { stop: () => (step.stop(), stop()) });
const clockOf = (off) => {
  const d = new Date(Date.now() + off * 1000);
  return `${d.getUTCHours()}:${two(d.getUTCMinutes())}`;
};
/** The time and the weather in a city. */
async function there(g, city) {
  const p = await find(g, city);
  const w = await json(`https://api.open-meteo.com/v1/forecast?current=temperature_2m&timezone=auto&latitude=${p.latitude}&longitude=${p.longitude}`);
  return [city.slice(0, 13), `${clockOf(w.utc_offset_seconds)} ${Math.round(w.current.temperature_2m)}C`];
}
/** One out of a list, with a last row for those who would rather type: `typed(again)` makes that step. */
function listOr(g, title, all, now, other, done, back, typed, live) {
  let step;
  const go = (x) => {
    step = x;
    step.start();
  };
  const list = () => go(one(g, title, all.map((x) => [x, x]).concat([["", other]]), now || undefined, (v) => {
    if (live) live(v);
  }, (v) => (v ? done(v) : go(typed(list))), back));
  return { start: list, input: (key, turn) => step.input(key, turn), stop: () => step && step.stop() };
}
const money = (v) => (v >= 1000 ? "" + Math.round(v) : "" + Math.round(v * 100) / 100);
const onOff = (yes, no) => [[true, "On", yes], [false, "Off", no]];

/** The town, with a look at which of that name is meant, and the weather there as a proof. */
function town(g, done, back) {
  let step;
  let gone = false;
  let timer;
  const swap = (s) => {
    step = s;
    step.start();
  };
  const type = () => swap(typer(g, "Your city", "", 16, (t) => (t ? search(t) : done()), back));
  const wait = (a, b, foot) => {
    g.lines(a, b);
    g.list("YOUR CITY", " ", [{ name: a + " " + b }], -1, foot);
    step = { start() {}, input: (key) => (key === "encoder" ? undefined : key === "back" ? type() : done()) };
  };
  async function search(t) {
    wait("Looking for", t.slice(0, 11), "Back: other name");
    g.act("think");
    let all;
    try {
      const r = await json("https://geocoding-api.open-meteo.com/v1/search?count=5&name=" + encodeURIComponent(t));
      all = (r.results || []).map((p) => ({ p, name: p.name.replace(/[^\x20-\x7E]/g, "").slice(0, 16) || t, where: `${(p.admin1 || "").replace(/[^\x20-\x7E]/g, "").slice(0, 8)} ${p.country_code || ""}` }));
    } catch (e) {
      console.error("city: " + e);
    }
    if (gone) return;
    g.act("idle");
    if (!all) {
      // No Wi-Fi yet: the name is kept, the weather comes when it can.
      g.set("city", t);
      return wait("Kept:", t.slice(0, 11), "No Wi-Fi now. Start: next");
    }
    if (!all.length) return wait("Never heard", "of it", "Back: try again   Start: skip");
    swap(one(g, "Which one?", all.map((x, i) => [i, x.name, x.where]), 0, undefined, async (i) => {
      const { p, name } = all[i];
      const key = i ? `${name} ${p.country_code}` : name;
      const pet = g.pet();
      pet.places = pet.places || {};
      pet.places[key] = [p.latitude, p.longitude, name];
      g.set("city", key);
      wait(name.slice(0, 11), "looking...", "Start: next");
      try {
        const w = await json(`https://api.open-meteo.com/v1/forecast?current=temperature_2m&latitude=${p.latitude}&longitude=${p.longitude}`);
        if (gone) return;
        wait(name.slice(0, 11), `${Math.round(w.current.temperature_2m)}C now`, "Start: next");
        g.act("happy", () => gone || g.act("idle"), true);
      } catch (e) {
        if (gone) return;
      }
      timer = g.later(() => gone || done(), 3000);
    }, type));
  }
  return {
    start: type,
    input: (key, turn) => {
      g.cancel(timer);
      step.input(key, turn);
    },
    stop() {
      gone = true;
      g.cancel(timer);
    },
  };
}

/** Everything there is to choose. `now` is what the list of all of them shows. */
export function steps(g) {
  const s = g.settings;
  const c = countdown(s);
  const label = (all, v) => (all.find((x) => x[0] === v) || ["", "?"])[1];
  const nudges = [["off", "Off", "leave me be"], ["30", "Every 30 min", "gentle"], ["60", "Every hour", "good"], ["90", "Every 90 min", "deep work"]];
  const chats = [["calm", "Calm", "now and then"], ["normal", "Normal", "every minute"], ["lively", "Lively", "never quiet"]];
  const watch = [["own", "Nothing"], ["bitcoin", "Bitcoin"], ["ethereum", "Ethereum"], ["euro", "Euro"], ["pound", "Pound"]];
  const text = (title, key, most) => (done, back) => typer(g, title, (s[key] || "").slice(0, most), most, (t) => (g.set(key, t), done()), back);
  return {
    name: {
      title: "Name", now: () => s.name,
      make: (done, back) => listOr(g, "My name is", (NAMES.indexOf(s.name) < 0 ? [s.name] : []).concat(NAMES), s.name, "Type my own", (v) => (g.set("name", v), done()), back, (again) => typer(g, "My name is", "", 10, (t) => (t ? (g.set("name", t), done()) : again()), again)),
    },
    color: { title: "Color", now: () => label(COLORS, s.color), make: enumOf(g, "My color", "color", COLORS, (v) => {
      s.color = v;
      g.act("idle");
    }) },
    personality: {
      title: "Personality", now: () => label(TEMPERS, s.personality),
      make(done, back) {
        let stop;
        let timer;
        const list = one(g, "I am", TEMPERS, s.personality, (v) => (g.lines(SAMPLE[v][0], SAMPLE[v][1]), true), (v) => {
          g.set("personality", v);
          // It says something in that voice at once.
          stop = write(g, "hello", v === "dev" ? "developer" : v, () => {
            g.act("idle");
            timer = g.later(done, 2200);
          });
        }, back);
        const end = () => {
          if (stop) stop();
          g.cancel(timer);
        };
        return { start: list.start, input: (key, turn) => (!stop ? list.input(key, turn) : key === "encoder" ? undefined : (end(), done())), stop: end };
      },
    },
    background: {
      title: "Background", now: () => label(PLACES, g.look().background),
      make(done, back) {
        const had = g.look();
        const lights = ["normal", "darker", "lighter"];
        let at = Math.max(0, PLACES.findIndex((p) => p[0] === had.background));
        let light = had.brightness;
        let there = false;
        const view = () => {
          g.setLook(PLACES[at][0], light);
          g.list("MY HOME", `wheel press: ${light}`, PLACES.map((p) => ({ name: p[1] })), at, first ? "Start: here   Back: skip" : "Turn: choose   Start: here");
        };
        return {
          start: () => g.centre(() => ((there = true), view())),
          input(key, turn) {
            if (!there) return;
            if (key === "back") {
              g.setLook(had.background, had.brightness);
              return back();
            }
            if (key === "start") {
              g.keepLook(PLACES[at][0], light);
              return done();
            }
            if (key === "ok") light = lights[(lights.indexOf(light) + 1) % 3];
            else at = (at + turn + PLACES.length) % PLACES.length;
            view();
          },
          stop() {},
        };
      },
    },
    city: { title: "City", now: () => s.city || "none", make: (done, back) => {
      const peek = peeker(g);
      const c = s.city;
      return ending(listOr(g, "Your city", (c && CITIES.indexOf(c) < 0 ? [c] : []).concat(CITIES), c, "Type my own", (v) => (g.set("city", v), done()), back, (again) => (peek.stop(), town(g, done, again)), (v) => v && peek.show(v, () => there(g, v))), peek.stop);
    } },
    habits: {
      title: "Habits", now: () => `${split(s.habits).length} of 6`,
      make: (done, back) => {
        const mine = split(s.habits).map((x) => x.slice(0, 14)).slice(0, 6);
        return many(g, "Each day:", mine.filter((x) => HABITS.indexOf(x) < 0).concat(HABITS), mine, 6, (all) => (g.set("habits", all.join(", ")), done()), back);
      },
    },
    nudge: { title: "Break reminders", now: () => label(nudges, s.nudge), make: enumOf(g, "Breaks?", "nudge", nudges, (v) => (v === "off" ? g.lines("No breaks", "just work") : g.lines("Stretch!", `each ${v} min`), true)) },
    leave: { title: "Leaving home", now: () => s.leave_at || "off", make: time(g, "I leave at", "leave_at", 9) },
    alarm: { title: "Alarm", now: () => s.alarm || "off", make: time(g, "Wake me", "alarm", 0) },
    weekdays: { title: "Weekdays only", now: () => (s.weekdays ? "yes" : "no"), make: enumOf(g, "Weekends?", "weekdays", [[true, "Let me rest", "Mon to Fri"], [false, "Every day", "all week"]]) },
    countdown: {
      title: "Countdown", now: () => (c ? c.name : "none"),
      make(done, back) {
        let step;
        const d = new Date();
        const go = (x) => {
          step = x;
          step.start();
        };
        const list = () => go(one(g, "Count to", DATES.map((x) => [x[0], x[0], x[1] ? "" : "pick a date"]).concat([["none", "Nothing"]]), s.event_name, undefined, (name) => {
          const day = (DATES.find((x) => x[0] === name) || ["", ""])[1];
          if (name === "none" || day) {
            g.set("event_name", day ? name : "");
            g.set("event_date", day);
            return done();
          }
          go(dials(g, name, [{ name: "Month", size: () => 12, first: d.getMonth() }, { name: "Day", size: (v) => LONG[v[0]], first: d.getDate() - 1 }], (v) => [`${MONTHS[v[0]].slice(0, 3)} ${Math.min(v[1] + 1, LONG[v[0]])}`, countdown({ event_date: `${v[0] + 1}-${Math.min(v[1] + 1, LONG[v[0]])}` }).text], (v) => {
            g.set("event_name", name);
            g.set("event_date", `${two(v[0] + 1)}-${two(Math.min(v[1] + 1, LONG[v[0]]))}`);
            done();
          }, list));
        }, back));
        return { start: list, input: (key, turn) => step.input(key, turn), stop() {} };
      },
    },
    cities: {
      title: "World clock", now: () => `${split(s.cities).length} of 6`,
      make(done, back) {
        const mine = split(s.cities).slice(0, 6);
        const peek = peeker(g);
        return ending(many(g, "Friends in", mine.filter((x) => CITIES.indexOf(x) < 0).concat(CITIES), mine, 6, (all) => (g.set("cities", all.join(", ")), done()), back, (city) => peek.show(city, () => there(g, city))), peek.stop);
      },
    },
    watch: { title: "Watch", now: () => (s.watch_what === "own" ? (s.watch_url ? "own link" : "nothing") : label(watch, s.watch_what)), make: (done, back) => {
      const peek = peeker(g);
      return ending(enumOf(g, "Watch", "watch_what", watch, (v) => {
        const [url, name] = READY[v] || [];
        if (url) peek.show(v, async () => [name, "$" + money(+(await json(url)).data.amount)]);
        else peek.stop();
      })(done, back), peek.stop);
    } },
    chatty: { title: "How lively", now: () => label(chats, s.chatty), make: enumOf(g, "I am", "chatty", chats, (v, turned) => turned && g.act(v === "calm" ? "idle" : v === "normal" ? "talk" : "happy") && false) },
    aware: { title: "Speaks up", now: () => (s.aware ? "yes" : "no"), make: enumOf(g, "I notice", "aware", [[true, "Yes, tell me", "weather, late"], [false, "Only if asked", ""]]) },
    sound: { title: "Sounds", now: () => (s.sound ? "on" : "off"), make: enumOf(g, "Sounds", "sound", onOff("I sing", "shh"), (v, turned) => {
      s.sound = v;
      if (v && turned) g.sound("sing");
    }) },
    clock: {
      title: "Clock", now: () => (s.clock ? "on" : "off"),
      // In the middle of its world, so that the clock itself comes and goes.
      make(done, back) {
        const had = s.clock;
        let there = false;
        const view = () => {
          g.clock();
          g.list("A CLOCK NEXT TO ME?", " ", [{ name: "On", note: had ? "now" : "" }, { name: "Off", note: had ? "" : "now" }], s.clock ? 0 : 1, "Turn: see it   Start: that");
        };
        return {
          start: () => g.centre(() => ((there = true), view())),
          input(key) {
            if (!there) return;
            const v = s.clock;
            if (key === "encoder") {
              s.clock = !v;
              return view();
            }
            s.clock = had;
            if (key === "back") return back();
            g.set("clock", v);
            done();
          },
          stop() {},
        };
      },
    },
    sign: { title: "Your own sign", now: () => s.sign.slice(0, 12) || "none", make: text("Sign says", "sign", 20) },
    choices: { title: "My own list", now: () => (split(s.choices).length ? `${split(s.choices).length} things` : "none"), make: text("With commas", "choices", 60) },
    meeting: { title: "Meeting cost", now: () => `${s.currency}${s.meeting_rate} an hour`, make: (done, back) => dials(g, "An hour is", [{ name: "For one person", size: () => 60, first: Math.min(59, Math.round(s.meeting_rate / 5) - 1) }], (v) => [`${s.currency}${5 * v[0] + 5}`, `5 people, 30 min: ${s.currency}${Math.round(12.5 * (v[0] + 1))}`], (v) => (g.set("meeting_rate", 5 * v[0] + 5), done()), back) },
  };
}

/** Learning by doing: a trick, a treat, a question. */
function tour(g, done, back) {
  let at = 0;
  let busy = false;
  let stop;
  let timer;
  const CARDS = [
    ["Turn the", "wheel!", ["When I rest, a turn", "asks me for a trick.", "Left and right are two signs."], "Try it: turn the wheel"],
    ["Good? Press", "the wheel!", ["That is a treat. I will do", "that trick more for that turn.", "Back means: not like that."], "Try it: press the wheel"],
    ["Ask me!", "Press Start", ["I have a language model", "in here. No cloud. I choose", "every word on this bar."], "Try it: press Start"],
    ["Start opens", "the menu", ["Talk: I answer, write, joke", "My day: weather, habits, news", "Work: focus, timer, sign", "Play: seven games", "Glim: background, set up"], "Start: next"],
    ["Hold Back", "to leave me", ["I remember everything.", "Words you like, tricks,", "good days and hard ones.", "I grow up twice."], "Start: finish"],
  ];
  const view = () => {
    const [a, b, rows, foot] = CARDS[at];
    g.lines(a, b);
    g.list("HOW I WORK", `${at + 1} of ${CARDS.length}`, rows.map((name) => ({ name })), -1, foot);
  };
  const next = () => {
    busy = false;
    if (++at === CARDS.length) return done();
    g.act("idle");
    view();
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key) {
      if (stop) {
        if (key === "encoder") return;
        stop();
        g.cancel(timer);
        stop = undefined;
        return next();
      }
      if (busy) return;
      if (key === "back") return at ? (at--, view()) : back();
      if (at === 0 && key === "encoder") {
        const t = ["jump", "spin", "melt", "sing", "rainbow"][Math.floor(random() * 5)];
        busy = true;
        g.lines("Ta da!", t);
        g.sound(t);
        return g.act(t, next);
      }
      if (at === 1 && key === "ok") {
        busy = true;
        g.lines("Yum!", "Again?");
        g.sound("eat");
        return g.act("eat", next, true);
      }
      if (at === 2 && key === "start") {
        const all = g.topics();
        const topic = all[Math.floor(random() * all.length)];
        g.lines("About", topic);
        stop = write(g, topic, topic, () => {
          g.act("idle");
          timer = g.later(() => {
            stop = undefined;
            next();
          }, 3500);
        });
        return;
      }
      // Whoever presses something else gets on too: nobody is held here.
      if (key === "start") next();
    },
    stop() {
      if (stop) stop();
      g.cancel(timer);
    },
  };
}

const STEPS = ["name", "personality", "background", "city"];

/** Runs one step after the other. Back goes to the one before. */
function run(g, show) {
  let step;
  const me = {
    start() {},
    input: (key, turn) => step && step.input(key, turn),
    /** After a reminder: the step begins again. */
    redraw: () => step && step.start(),
    stop() {
      g.drop(["p.bar"]);
      if (step) step.stop();
      step = undefined;
    },
    go(next) {
      if (step) step.stop();
      step = next;
      step.start();
    },
  };
  me.start = () => show(me);
  return me;
}

/** The first setup: four steps, each of which can be skipped, and so can all of them. */
export function createSetup(g) {
  const me = run(g, () => {
    first = true;
    const pet = g.pet();
    const all = steps(g);
    let timer;
    const finale = () => {
      const fresh = !pet.setup;
      pet.setup = 1;
      pet.ready = 1;
      if (fresh) pet.xp += 5;
      g.save(true);
      g.drop(["p.bar"]);
      console.log("setup: done");
      me.go({
        start() {
          g.aside(() => {});
          g.lines("All set!", fresh ? "+5 grown" : "Thank you");
          g.list("GOOD TO KNOW", " ", [["Start", "opens the menu"], ["Turn the wheel", "a trick"], ["Press the wheel", "a treat"], ["More to set up", "menu, Glim"]].map(([name, note]) => ({ name, note })), -1, "Start: begin");
          g.sound("learned");
          g.act("rainbow", () => g.act("happy", () => (timer = g.later(() => g.leave("happy"), 2500)), true), true);
        },
        input: (key) => key !== "encoder" && g.leave("happy"),
        stop: () => g.cancel(timer),
      });
    };
    let i = 0;
    const next = () => {
      if (i === STEPS.length) return finale();
      const name = STEPS[i++];
      console.log(`setup: ${name}`);
      // The line under the title fills up: how far we are.
      g.show([g.box("p.bar", 0, 9, Math.round((g.BACK_W * i) / STEPS.length), 1, 15, 6)]);
      me.go(all[name].make(() => (g.sound("tap"), next()), next));
    };
    const skip = () => {
      pet.ready = 1;
      g.save(true);
      g.leave();
    };
    console.log("setup: hello");
    me.go(chooser(g, "Hi! I am new", () => "4 steps", () => [{ name: "Set me up", note: "30 seconds" }, { name: "Skip all", note: "later: menu, Glim" }], "Turn: choose   Start: go", (at) => {
      if (at) skip();
      else next();
      return false;
    }, undefined, skip));
  });
  const stop = me.stop;
  me.stop = () => {
    first = false;
    stop();
  };
  return me;
}

/** The list of everything, each with what it is now. */
export function createChoices(g) {
  let last = 0;
  return run(g, (me) => {
    const list = () => {
      const all = steps(g);
      const names = Object.keys(all);
      const items = [["First setup again", "4 steps", () => g.open(createSetup(g))], ["The tour", "how I work", () => me.go(tour(g, list, list))]].concat(names.map((n) => [all[n].title, all[n].now(), () => me.go(all[n].make(list, list))]));
      const c = chooser(g, "Set up", () => `${items.length - 2} things`, () => items.map((x) => ({ name: x[0], note: x[1] })), "Turn: choose   Start: change", (i) => {
        last = i;
        items[i][2]();
        return false;
      }, (i) => (i > 1 && items[i][1] ? g.lines(items[i][0].slice(0, 13), items[i][1].slice(0, 13)) : g.lines("Change", items[i][0].slice(0, 13))));
      me.go(c);
      if (last) c.input("encoder", last);
    };
    list();
  });
}

/** One step alone, then on to what needed it. */
export const createStep = (g, name, then) => run(g, (me) => me.go(steps(g)[name].make(then, () => g.leave())));
export const TINTS = COLORS.map((c) => c[0]);
