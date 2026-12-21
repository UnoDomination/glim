// Games with the language model itself: write a line together, guess its next word, and the notebook of lines you kept.
import { pick } from "./mind.js";
import { random } from "./random.js";

const KEEP = 24;
export function note(pet, words) {
  const line = words.join(" ");
  if (!Array.isArray(pet.notes)) pet.notes = [];
  if (pet.notes.indexOf(line) < 0) pet.notes.push(line);
  if (pet.notes.length > KEEP) pet.notes.shift();
}

/** The model offers the words, you choose them, one after the other. */
export function createWriter(g) {
  let words;
  let guesses;
  let at;
  let stop;
  let over;
  let topic;
  const view = () => {
    g.say(words, over || !guesses ? undefined : guesses[at].id === 0 ? "(end)" : g.word(guesses[at].id));
    if (guesses) g.guesses(`ABOUT ${topic}`, guesses, at, over ? "Kept. Start: another" : "Turn: word   Start: take it");
  };
  function offer(g2) {
    stop = undefined;
    // Only words that make sense here: whatever you pick, it stays a sentence.
    guesses = g2.filter((x, i) => i === 0 || x.p > 0.02);
    if (words.length < 2) guesses = g2.filter((x) => x.id !== 0);
    at = 0;
    view();
  }
  function begin() {
    words = [];
    guesses = undefined;
    over = false;
    const all = g.topics();
    topic = all[Math.floor(random() * all.length)];
    g.lines("Let's write", topic);
    g.act("think");
    stop = g.think(topic, offer);
  }
  return {
    start() {
      g.aside(() => g.act("think"));
      begin();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      if (over) return key === "encoder" ? undefined : begin();
      if (!guesses || stop) return;
      if (key === "encoder") {
        at = (at + turn + guesses.length) % guesses.length;
        return view();
      }
      const id = guesses[at].id;
      if (id !== 0) words.push(g.word(id));
      if (id === 0 || g.full()) {
        over = true;
        note(g.pet(), words);
        g.pet().xp += 3;
        g.save();
        g.sound("learned");
        g.act("happy", () => g.act("idle"), true);
        console.log(`written together <${topic}>: ${words.join(" ")}`);
        return view();
      }
      g.sound("tap");
      g.say(words, undefined, true);
      stop = g.more(id, offer);
    },
    redraw: view,
    stop: () => stop && stop(),
  };
}

/** It has made up its mind about the next word. Which one is it? */
export function createMeld(g) {
  const ROUNDS = 6;
  let words;
  let choices;
  let answer;
  let at;
  let round;
  let score;
  let stop;
  let timer;
  let topic;
  let shown;
  const over = () => round > ROUNDS;
  const view = () => {
    g.say(words, choices ? (shown ? g.word(answer) : "...") : undefined);
    if (over()) return g.list("MIND MELD", `${score} of ${ROUNDS}`, [{ name: score >= 5 ? "We are one brain." : score >= 3 ? "We are getting close." : "I am a mystery." }], -1, "Start: again   Back: leave");
    if (choices) g.list("MY NEXT WORD?", `${score} of ${round - 1}`, choices.map((c) => ({ name: g.word(c.id), note: shown ? `${Math.round(c.p * 100)}%${c.id === answer ? " <" : ""}` : "" })), at, shown ? (choices[at].id === answer ? "You knew it!" : "Not that one.") : "Turn: choose   Start: that");
  };
  function next(guesses) {
    stop = undefined;
    const said = pick(guesses);
    // A word that is certain is no question; it just says it.
    if (guesses[0].p > 0.85 || said.id === 0) {
      if (said.id === 0 || g.full()) return line();
      words.push(g.word(said.id));
      g.say(words, undefined, true);
      stop = g.more(said.id, next);
      return;
    }
    answer = said.id;
    choices = guesses.filter((x) => x.id === answer).concat(guesses.filter((x) => x.id !== answer && x.id !== 0).slice(0, 3));
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const t = choices[i];
      choices[i] = choices[j];
      choices[j] = t;
    }
    at = 0;
    shown = false;
    view();
  }
  function line() {
    words = [];
    choices = undefined;
    const all = g.topics();
    topic = all[Math.floor(random() * all.length)];
    g.lines("About", topic);
    g.act("think");
    stop = g.think(topic, next);
  }
  function begin() {
    round = 1;
    score = 0;
    line();
  }
  return {
    start() {
      g.aside(() => g.act("think"));
      begin();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      // The answer stays up for a moment; until then nothing new may begin.
      if (choices && shown) return;
      if (over()) return key === "encoder" ? undefined : begin();
      if (!choices) return;
      if (key === "encoder") {
        at = (at + turn + choices.length) % choices.length;
        return view();
      }
      const hit = choices[at].id === answer;
      shown = true;
      if (hit) score++;
      g.sound(hit ? g.voice() : "tap");
      round++;
      words.push(g.word(answer));
      const said = words.pop();
      view();
      timer = g.later(() => {
        words.push(said);
        choices = undefined;
        if (over()) {
          const pet = g.pet();
          pet.meld = Math.max(pet.meld || 0, score);
          pet.xp += 3;
          g.save();
          console.log(`mind meld: ${score} of ${ROUNDS}`);
          g.sound(score > 3 ? "learned" : "no");
          g.act(score > 3 ? "happy" : "no", () => g.act("idle"));
          return view();
        }
        g.say(words, undefined, true);
        if (g.full()) return line();
        stop = g.more(answer, next);
      }, 1500);
    },
    redraw: view,
    stop() {
      if (stop) stop();
      g.cancel(timer);
    },
  };
}

/** The lines you liked and the ones you wrote together. */
export function createNotebook(g) {
  const pet = g.pet();
  const notes = pet.notes || [];
  let at = notes.length - 1;
  const view = () => {
    if (!notes.length) {
      g.lines("Empty.", "Press OK");
      return g.list("NOTEBOOK", "0", [{ name: "Press OK after a line" }, { name: "you like: it lands here." }], -1, "Back: leave");
    }
    const all = notes[at].split(" ");
    g.say(all);
    // The whole line, over the back display.
    const rows = [""];
    for (const t of g.pieces(all)) {
      if (g.width(rows[rows.length - 1] + t) > 138) rows.push(t.trim());
      else rows[rows.length - 1] += t;
    }
    g.list("NOTEBOOK", `${at + 1} of ${notes.length}`, rows.slice(0, 6).map((name) => ({ name })), -1, "Turn: next   OK: throw away");
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "encoder" && notes.length) at = (at + turn + notes.length) % notes.length;
      else if (key === "ok" && notes.length) {
        notes.splice(at, 1);
        at = Math.max(0, at - 1);
        g.save();
      } else if (key !== "encoder") return g.leave();
      view();
    },
    redraw: view,
    stop() {},
  };
}

/** Wait for it... now! */
export function createQuick(g) {
  const pet = g.pet();
  let timer;
  let state;
  let lit = 0;
  const times = [];
  const view = (a, b, line) => {
    g.lines(a, b);
    const e = times.slice(-4).map((t, i) => ({ name: `Try ${times.length - Math.min(4, times.length) + i + 1}`, note: `${t} ms` }));
    g.list("QUICK HANDS", pet.quick ? `best ${pet.quick} ms` : "", e.length ? e : [{ name: "Press when it turns happy." }], -1, line);
  };
  function arm() {
    state = "wait";
    g.act("idle");
    view("Wait for", "it...", "Not yet...");
    timer = g.later(() => {
      state = "now";
      lit = Date.now();
      g.act("jump", undefined, true);
      g.lines("NOW!", "Press!");
    }, 1500 + random() * 3500);
  }
  return {
    start() {
      g.aside(() => state !== "now" && g.act("idle"));
      arm();
    },
    input(key) {
      if (key === "encoder") return;
      if (state === "now") {
        const t = Date.now() - lit;
        times.push(t);
        state = "over";
        if (!pet.quick || t < pet.quick) pet.quick = t;
        g.save();
        g.sound("learned");
        console.log(`quick: ${t} ms`);
        return view(`${t} ms`, t <= pet.quick ? "Your best!" : "Again?", "Start: again   Back: leave");
      }
      if (key === "back") return g.leave();
      if (state === "over") return arm();
      g.cancel(timer);
      state = "over";
      g.sound("no");
      view("Too soon!", "Again?", "Start: again   Back: leave");
    },
    redraw: () => view("Again?", " ", "Start: again   Back: leave"),
    stop: () => g.cancel(timer),
  };
}
