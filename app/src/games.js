// Two games in which Glim learns you: it guesses your next move, and it guesses what you think of.
import { random } from "./random.js";

// ---------------------------------------------------------------- mind reader
/** People are bad at being random. It counts what you did after each of your last three, two and one turns. */
function foresee(memory, history) {
  let say = random() < 0.5 ? 0 : 1;
  let sure = 0;
  for (let n = 0; n <= 3; n++) {
    if (history.length < n) break;
    const c = memory[n ? history.slice(-n) : "_"];
    if (!c) continue;
    const lean = (c[1] - c[0]) / (c[0] + c[1] + 1.5);
    if (Math.abs(lean) * (1 + n * 0.25) > sure) {
      sure = Math.abs(lean) * (1 + n * 0.25);
      say = lean > 0 ? 1 : 0;
    }
  }
  return { say, sure: Math.min(0.95, 0.5 + sure / 2) };
}
function note(memory, history, move) {
  for (let n = 0; n <= 3 && n <= history.length; n++) {
    const k = n ? history.slice(-n) : "_";
    const c = memory[k] || (memory[k] = [0, 0]);
    c[0] = Math.round(c[0] * 93) / 100;
    c[1] = Math.round(c[1] * 93) / 100;
    c[move]++;
  }
}
export function createReader(g) {
  const pet = g.pet();
  const mr = pet.mr || (pet.mr = { memory: {}, right: 0, all: 0 });
  let history = "";
  let me = 0;
  let you = 0;
  let last = 0;
  let over = false;
  const LR = ["left", "right"];
  let guess = foresee(mr.memory, history);
  let seen = [];
  function view(line) {
    const e = [g.text("m.head", "MIND READER", 2, 0, 15), g.text("m.all", mr.all ? `reads you ${Math.round((100 * mr.right) / mr.all)}%` : "first to 10", g.BACK_W, 0, 9, "top_right"), g.box("m.rule", 0, 9, g.BACK_W, 1, 4)];
    e.push(g.text("m.me", `${g.name()}  ${me}`, 2, 13, 15), g.box("m.meb", 60, 15, 8 * me + 1, 5, 12), g.text("m.you", `You  ${you}`, 2, 24, 11), g.box("m.youb", 60, 26, 8 * you + 1, 5, 7));
    e.push(g.text("m.t", "Your turns:", 2, 37, 8));
    for (let i = 0; i < 12; i++) {
      const s = seen[seen.length - 12 + i];
      e.push(g.text(`m.s${i}`, s ? (s.move ? ">" : "<") : " ", 4 + i * 11, 47, s && s.hit ? 15 : 6));
    }
    e.push(g.text("m.line", line, 2, 60, 15), g.text("m.foot", over ? "Start: again   Back: leave" : "Turn left or right", 2, 72, 8));
    g.setView("reader", e);
  }
  function begin() {
    me = you = 0;
    over = false;
    seen = [];
    g.lines("Left or", "right?");
    g.act("think");
    view("I have already guessed.");
  }
  return {
    start() {
      g.aside(() => g.act("think"));
      begin();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      if (over) return key === "start" || key === "ok" ? begin() : undefined;
      if (key !== "encoder" || Date.now() - last < 450) return;
      last = Date.now();
      const move = turn > 0 ? 1 : 0;
      const hit = guess.say === move;
      const sure = Math.round(guess.sure * 100);
      note(mr.memory, history, move);
      history = (history + move).slice(-3);
      seen.push({ move, hit });
      mr.all++;
      if (hit) {
        mr.right++;
        me++;
      } else you++;
      guess = foresee(mr.memory, history);
      g.lines(hit ? "I knew it" : "Got me!", `${me} to ${you}`);
      view(hit ? `I was ${sure}% sure: ${LR[move]}` : `I said ${LR[1 - move]}. Hmm.`);
      if (me < 10 && you < 10) return g.sound(hit ? g.voice() : "tap");
      over = true;
      pet.xp += 2;
      g.save();
      console.log(`mind reader ${me} to ${you}`);
      g.lines(me > you ? "I win!" : "You win!", `${me} to ${you}`);
      view(me > you ? "You are not random." : "You are hard to read.");
      g.sound(me > you ? "learned" : "no");
      g.act(me > you ? "happy" : "no");
    },
    stop() {
      g.save();
    },
  };
}

// ---------------------------------------------------------------- twenty questions
const ASK = ["Is it|alive?", "Is it an|animal?", "Bigger|than a cat?", "Can you|eat it?", "Found in|a home?", "Does it use|power?", "Can it|fly?", "Found in|water?", "Has it got|legs?", "Did people|make it?",
  "Fits in|one hand?", "Has it got|wheels?", "Is it|soft?", "Is it|noisy?", "Is it on|a desk?", "Has it got|fur?", "Is it|round?", "Is it|sweet?", "Can you|wear it?", "Up in the|sky?", "Made of|metal?", "Do you|read it?"];
// Each thing, and the questions to which the answer is yes.
const THINGS = `dog 0 1 2 4 8 12 13 15|cat 0 1 4 8 12 13 15|bird 0 1 6 8 10 12 13 19|fish 0 1 3 7 10|horse 0 1 2 8 13 15|cow 0 1 2 8 13 15|elephant 0 1 2 8 13|spider 0 1 4 8 10 15|bee 0 1 6 8 10 13 15|snake 0 1 2
frog 0 1 7 8 10 13|shark 0 1 2 7|penguin 0 1 2 7 8 13|rabbit 0 1 4 8 12 15|tree 0 2|flower 0 4 10 12|apple 0 3 4 10 16 17|banana 0 3 4 10 12 17|pizza 3 4 9 12 16|cake 3 4 9 12 16 17|coffee 3 4 9 10 14|egg 3 4 10 16
bread 3 4 9 10 12|chair 2 4 8 9 14|bed 2 4 8 9 12|lamp 4 5 9 14 20|phone 4 5 9 10 13 14 21|laptop 4 5 9 14 21|book 4 9 10 14 21|pen 4 9 10 14|clock 4 5 9 13 14 16|car 2 5 9 11 13 20|bike 2 9 11 20|plane 2 5 6 9 11 13 19 20|train 2 5 9 11 13 20
boat 2 7 9|ball 4 9 10 12 16|shoe 4 9 10 18|hat 4 9 10 12 18|key 4 9 10 14 20|cup 4 9 10 14 16|guitar 2 4 9 13|umbrella 4 9 10|sun 2 16 19|moon 2 16 19|house 2 5 9|robot 2 5 8 9 13 20|cloud 2 12 19`;
export function createTwenty(g) {
  const pet = g.pet();
  const taught = pet.tq || (pet.tq = {});
  const names = [];
  const yes = [];
  for (const row of THINGS.replace(/\n/g, "|").split("|")) {
    const p = row.split(" ");
    names.push(p[0]);
    const y = {};
    for (let i = 1; i < p.length; i++) y[p[i]] = true;
    yes.push(y);
  }
  const like = (i, q) => {
    const t = taught[names[i] + "." + q];
    const p = (yes[i][q] ? 0.93 : 0.07) + (t || 0);
    return p > 0.95 ? 0.95 : p < 0.05 ? 0.05 : p;
  };
  let chance;
  let asked;
  let state;
  let q;
  let idea;
  let wrong;
  let at = 0;
  function even() {
    let sum = 0;
    for (const c of chance) sum += c;
    chance = chance.map((c) => c / sum);
  }
  function top() {
    let t = 0;
    for (let i = 1; i < chance.length; i++) if (chance[i] > chance[t]) t = i;
    return t;
  }
  function view(line, foot) {
    const order = chance.map((c, i) => i).sort((a, b) => chance[b] - chance[a]);
    const e = [g.text("q.head", "20 QUESTIONS", 2, 0, 15), g.text("q.n", `${asked.length} asked`, g.BACK_W, 0, 9, "top_right"), g.box("q.rule", 0, 9, g.BACK_W, 1, 4), g.text("q.line", line, 2, 12, 15), g.text("q.t", "I am thinking of:", 2, 24, 8)];
    for (let i = 0; i < 3; i++) {
      const c = chance[order[i]];
      e.push(g.text(`q.w${i}`, asked.length ? names[order[i]] : "?", 3, 34 + 11 * i, 12), g.box(`q.b${i}`, 60, 37 + 11 * i, asked.length ? Math.round(50 * c) + 1 : 1, 4, 9), g.text(`q.p${i}`, asked.length ? `${Math.round(100 * c)}%` : " ", g.BACK_W, 34 + 11 * i, 9, "top_right"));
    }
    e.push(g.text("q.foot", foot, 2, 72, 8));
    g.setView("twenty", e);
  }
  const words = (i) => ASK[i].replace("|", " ");
  function next() {
    const t = top();
    if (asked.length >= 20 || chance[t] > 0.75 || asked.length >= 9 + 4 * wrong && chance[t] > 0.4) {
      state = "guess";
      idea = t;
      g.lines("Is it a", names[t] + "?");
      g.act("think");
      return view(`Is it: ${names[t]}?`, "OK: yes   Back: no");
    }
    // The question whose answer is hardest to foresee tells the most.
    let best = -1;
    let most = -1;
    for (let k = 0; k < ASK.length; k++) {
      if (asked.some((a) => a.q === k)) continue;
      let p = 0;
      for (let i = 0; i < chance.length; i++) if (chance[i] > 0.004) p += chance[i] * like(i, k);
      const worth = p * (1 - p) + random() * 0.012;
      if (worth > most) {
        most = worth;
        best = k;
      }
    }
    state = "ask";
    q = best;
    const [a, b] = ASK[q].split("|");
    g.lines(a, b);
    view(words(q), "OK: yes  Back: no  Start: ?");
  }
  function begin() {
    chance = names.map(() => 1 / names.length);
    asked = [];
    wrong = 0;
    state = "ready";
    g.lines("Think of", "a thing");
    g.act("idle");
    view("Think of an everyday thing.", "Start: ready   Back: leave");
  }
  function learn(i) {
    for (const a of asked) {
      if (a.v === undefined) continue;
      const k = names[i] + "." + a.q;
      if (a.v === like(i, a.q) > 0.5 && !taught[k]) continue;
      taught[k] = Math.round(Math.max(-0.9, Math.min(0.9, (taught[k] || 0) + (a.v ? 0.3 : -0.3))) * 100) / 100;
    }
    const all = Object.keys(taught);
    for (let j = 0; j < all.length - 80; j++) delete taught[all[j]];
    pet.xp += 2;
    g.save();
  }
  function choose() {
    g.lines("It was a", names[at]);
    view(`Tell me: ${names[at]}`, "Turn: find it   OK: that");
  }
  function over(good, line) {
    state = "over";
    g.lines(good ? "I knew it" : "You win!", good ? names[idea] + "!" : " ");
    g.sound(good ? "learned" : "no");
    g.act(good ? "happy" : "no");
    view(line, "Start: again   Back: leave");
    console.log(`twenty questions: ${good ? "got " + names[idea] : line} after ${asked.length}`);
  }
  return {
    start() {
      g.aside(() => state === "ready" && g.act("idle"));
      begin();
    },
    input(key, turn) {
      if (state === "ready" || state === "over") {
        if (key === "back") return g.leave();
        if (key === "encoder") return;
        return state === "over" ? begin() : (g.act("think"), next());
      }
      if (state === "ask") {
        if (key === "encoder") return;
        const v = key === "ok" ? true : key === "back" ? false : undefined;
        asked.push({ q, v });
        if (v !== undefined) {
          chance = chance.map((c, i) => c * (v ? like(i, q) : 1 - like(i, q)));
          even();
        }
        g.sound("tap");
        return next();
      }
      if (state === "guess") {
        if (key === "ok") {
          learn(idea);
          return over(true, `It was: ${names[idea]}`);
        }
        if (key !== "back") return;
        chance[idea] = 0;
        even();
        wrong++;
        if (wrong < 3 && asked.length < 20) return next();
        state = "tell";
        at = top();
        return choose();
      }
      if (state === "tell") {
        if (key === "encoder") {
          at = (at + turn + names.length) % names.length;
          return choose();
        }
        if (key === "back") return over(false, "I do not know that one.");
        learn(at);
        return over(false, `I learned: ${names[at]}`);
      }
    },
    stop() {},
  };
}
