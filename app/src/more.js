// More to play and to use: snacks that fall from the sky, a memory game, the news, what a meeting costs, and a score board.
import { json } from "./outside.js";
import { random } from "./random.js";

/** Snacks fall. The wheel moves Glim under them. */
export function createSnacks(g) {
  const pet = g.pet();
  const COLORS = ["#FFE070FF", "#80FFB0FF", "#70D8FFFF"];
  const BAD = "#B030FFFF";
  let x;
  let falling;
  let score;
  let lives;
  let over = true;
  let timer;
  let beat;
  const hearts = () => "o".repeat(Math.max(0, lives)) || "-";
  const view = () =>
    g.list("SNACK RAIN", pet.snacks ? `best ${pet.snacks}` : " ", [{ name: "Eaten", note: "" + score }, { name: "Lives", note: hearts() }, { name: "Purple is poison." }, { name: "The rest is lunch." }], -1, over ? "Start: again   Back: leave" : "Turn: run   Back: leave");
  const front = () => {
    const e = [{ id: "fscore", type: "text", text: "" + score, font: "small", color: "#FFFFFFFF", x: 71, y: 0, align: "top_right", z_index: 7 }];
    for (let i = 0; i < 4; i++) {
      const f = falling[i];
      e.push({ id: `fall${i}`, type: "rectangle", x: f ? Math.round(f.x) : 0, y: f ? Math.max(0, Math.min(14, Math.round(f.y))) : 0, width: 2, height: 2, fill: "solid", fill_colors: [f && f.y >= 0 ? f.color : "#00000000"], border_width: 0, z_index: 6 });
    }
    g.show(e);
  };
  function begin() {
    x = 36;
    falling = [];
    score = 0;
    lives = 3;
    beat = 0;
    over = false;
    g.drop(["clock", "clockshade", "fmsg"]);
    g.stand(0);
    view();
    fall();
  }
  function end() {
    over = true;
    const best = score > (pet.snacks || 0);
    if (best) pet.snacks = score;
    pet.xp += Math.min(5, score >> 2);
    g.save();
    console.log(`snack rain: ${score}`);
    g.sound(best ? "learned" : "no");
    falling = [];
    front();
    g.drop(["fscore"]);
    g.stand(14);
    g.show([{ id: "fmsg", type: "text", text: best ? `Best: ${score}!` : `${score} eaten`, font: "small", color: "#FFFFFFFF", x: 2, y: 0, z_index: 7 }]);
    view();
  }
  function fall() {
    timer = g.later(fall, 110);
    beat++;
    const speed = 0.55 + Math.min(0.75, score * 0.02);
    if (falling.length < Math.min(4, 1 + (score >> 3) + 1) && beat % 11 === 0) falling.push({ x: 3 + random() * 64, y: -1, color: random() < 0.25 ? BAD : COLORS[Math.floor(random() * 3)] });
    let seen = false;
    falling = falling.filter((f) => {
      f.y += speed;
      const bad = f.color === BAD;
      if (f.y >= 7 && Math.abs(f.x + 1 - x) < 8) {
        if (bad) lives--;
        else score++;
        g.sound(bad ? "no" : "tap");
        seen = true;
        return false;
      }
      if (f.y < 15) return true;
      if (!bad) {
        lives--;
        seen = true;
      }
      return false;
    });
    front();
    if (seen) view();
    if (lives > 0) return;
    g.cancel(timer);
    end();
  }
  return {
    centred: true,
    start: begin,
    input(key, turn) {
      if (key === "back") return g.leave();
      if (over) return key === "encoder" ? undefined : begin();
      if (key !== "encoder") return;
      x = Math.max(8, Math.min(64, x + 6 * turn));
      g.stand(x - 36);
    },
    stop() {
      g.cancel(timer);
      g.drop(["fscore", "fall0", "fall1", "fall2", "fall3", "fmsg"]);
    },
  };
}

/** It shows a row of moves, you make them again. The row grows. */
export function createCopy(g) {
  const pet = g.pet();
  const MOVES = [["< Left", "jump"], ["Right >", "spin"], ["OK", "sing"], ["Start", "rainbow"]];
  let row;
  let at;
  let state;
  let timer;
  const view = (line) => g.list("COPY ME", pet.copy ? `best ${pet.copy}` : " ", MOVES.map((m, i) => ({ name: m[0], note: ["wheel left", "wheel right", "press the wheel", "big button"][i] })), state === "show" ? row[at] : -1, line);
  function show() {
    state = "show";
    if (at >= row.length) {
      state = "you";
      at = 0;
      g.lines("Your turn", `${row.length} move${row.length > 1 ? "s" : ""}`);
      return view("Do the same   Back: leave");
    }
    const m = MOVES[row[at]];
    g.lines(`${at + 1}`, m[0]);
    g.sound(m[1]);
    view("Watch...");
    timer = g.later(() => {
      g.lines(" ", " ");
      at++;
      timer = g.later(show, 220);
    }, Math.max(420, 900 - 40 * row.length));
  }
  function next() {
    row.push(Math.floor(random() * 4));
    at = 0;
    state = "show";
    timer = g.later(show, 700);
  }
  function begin() {
    row = [];
    g.lines("Copy me!", " ");
    g.act("idle");
    view("Watch...");
    next();
  }
  let last = 0;
  return {
    start() {
      g.aside(() => g.act("idle"));
      state = "wait";
      begin();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      if (state === "over") return key === "encoder" ? undefined : begin();
      if (state !== "you") return;
      if (key === "encoder") {
        // One turn of the wheel sends many clicks.
        if (Date.now() - last < 260) return;
        last = Date.now();
      }
      const move = key === "encoder" ? (turn > 0 ? 1 : 0) : key === "ok" ? 2 : 3;
      if (move !== row[at]) {
        const done = row.length - 1;
        state = "over";
        if (done > (pet.copy || 0)) pet.copy = done;
        pet.xp += Math.min(5, done);
        g.save();
        console.log(`copy me: ${done}`);
        g.lines(`${done} right`, `It was ${MOVES[row[at]][0]}`.slice(0, 13));
        g.sound("no");
        g.act("no", () => g.act("idle"));
        return view("Start: again   Back: leave");
      }
      g.sound("tap");
      g.lines("Yes", MOVES[move][0]);
      if (++at < row.length) return;
      state = "wait";
      g.act("happy", () => state !== "over" && g.act("idle"), true);
      next();
    },
    stop: () => g.cancel(timer),
  };
}

/** The top of Hacker News, a story at a time. */
export function createNews(g) {
  let ids;
  const stories = [];
  let at = 0;
  let page = 0;
  let timer;
  let open = false;
  let problem = "";
  /** Cuts a text into rows of a width. */
  const rows = (t, wide) => {
    const out = [""];
    for (const w of t.split(" ")) {
      const l = out.length - 1;
      if (out[l] && g.width(out[l] + " " + w) > wide) out.push(w);
      else out[l] += (out[l] ? " " : "") + w;
    }
    return out;
  };
  function view() {
    g.cancel(timer);
    if (!open) return;
    const s = stories[at];
    if (!s) {
      g.lines("The news", problem ? "No answer" : "Looking...");
      return g.list("HACKER NEWS", " ", [{ name: problem || "Asking..." }], -1, "Back: leave");
    }
    const front = rows(s.title, 50);
    if (page >= front.length) page = 0;
    g.lines(front[page].slice(0, 14), (front[page + 1] || " ").slice(0, 14));
    g.list("HACKER NEWS", `${at + 1} of 10`, rows(s.title, 138).slice(0, 4).map((name) => ({ name })).concat([{ name: " " }, { name: `${s.score} points`, note: `${s.talk} comments` }]).slice(0, 6), -1, "Turn: next   Back: leave");
    if (front.length > 2) timer = g.later(() => ((page += 2), view()), 2200);
  }
  async function load() {
    const want = at;
    try {
      if (!ids) ids = (await json("https://hacker-news.firebaseio.com/v0/topstories.json")).slice(0, 10);
      if (!stories[want]) {
        const s = await json(`https://hacker-news.firebaseio.com/v0/item/${ids[want]}.json`);
        stories[want] = { title: String(s.title).replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E]/g, "").slice(0, 100), score: s.score, talk: s.descendants || 0 };
      }
    } catch (e) {
      problem = String(e.message || e).slice(0, 26);
      console.error("news: " + e);
    }
    if (open && want === at) view();
  }
  return {
    start() {
      open = true;
      g.aside(() => open && g.act("idle"));
      view();
      load();
    },
    input(key, turn) {
      if (key !== "encoder") return g.leave(key === "start" && stories.length ? "ai" : undefined);
      at = (at + turn + 10) % 10;
      page = 0;
      view();
      load();
    },
    redraw: view,
    stop() {
      open = false;
      g.cancel(timer);
    },
  };
}

/** What this meeting costs, while it goes on. */
export function createMeeting(g) {
  let people = 4;
  let from = 0;
  let timer;
  const rate = g.settings.meeting_rate;
  function view() {
    g.cancel(timer);
    const s = from ? (Date.now() - from) / 1000 : 0;
    const cost = (people * rate * s) / 3600;
    const m = Math.floor(s / 60);
    const text = cost < 100 ? cost.toFixed(2) : "" + Math.round(cost);
    g.lines(from ? "This cost" : "Meeting of", from ? `${g.settings.currency}${text}` : `${people} people`);
    g.setView("meeting", [g.text("g.head", "MEETING COST", 2, 0, 15), g.text("g.n", `${people} people`, g.BACK_W, 0, 9, "top_right"), g.box("g.rule", 0, 9, g.BACK_W, 1, 4), g.big("g.c", g.settings.currency + text, 72, 24), g.text("g.t", from ? `${m} min ${Math.floor(s % 60)} s` : `${g.settings.currency}${rate} an hour each`, 72, 46, 9, "top_mid"), g.text("g.w", s > 1800 ? "Could have been an email." : " ", 72, 58, 12, "top_mid"), g.text("g.foot", from ? "Turn: people   Start: end" : "Turn: people   Start: go", 2, 72, 8)]);
    if (from) timer = g.later(view, 1000);
  }
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "back") return g.leave();
      if (key === "encoder") people = Math.max(2, Math.min(50, people + turn));
      else if (from) return g.leave("meetings");
      else {
        from = Date.now();
        g.sound("tap");
      }
      view();
    },
    redraw: view,
    stop: () => g.cancel(timer),
  };
}

/** Left or right scores. For the table in the next room. */
export function createScore(g) {
  let a = 0;
  let b = 0;
  let last = 0;
  let old = [];
  const view = () => {
    g.lines(a === b ? "Even" : a > b ? "< leads" : "leads >", `${a} : ${b}`);
    g.setView("score", [g.text("s.head", "SCORE", 2, 0, 15), g.box("s.rule", 0, 9, g.BACK_W, 1, 4), g.big("s.a", "" + a, 36, 28), g.big("s.m", ":", 72, 28), g.big("s.b", "" + b, 108, 28), g.text("s.t", "Turn to the side that scored", 72, 52, 9, "top_mid"), g.text("s.foot", "OK: undo   Start: done", 2, 72, 8)]);
  };
  return {
    start() {
      g.aside(() => g.act("idle"));
      view();
    },
    input(key, turn) {
      if (key === "back" || key === "start") return g.leave(key === "start" && a + b ? "winning" : undefined);
      if (key === "ok") {
        if (old.length) [a, b] = old.pop();
      } else {
        if (Date.now() - last < 500) return;
        last = Date.now();
        old.push([a, b]);
        if (old.length > 9) old.shift();
        if (turn > 0) b++;
        else a++;
        g.sound("tap");
        g.act("jump", () => g.act("idle"));
      }
      view();
    },
    redraw: view,
    stop() {},
  };
}
