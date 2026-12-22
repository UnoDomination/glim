// The two things that use Wi-Fi, both off until you fill in the app's settings: the reminder to leave with the right
// things, and the watch on a number.
import { weather } from "./moments.js";
const URL_CITY = "https://geocoding-api.open-meteo.com/v1/search?count=1&name=";
const URL_SKY = "https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,wind_speed_10m&daily=sunset&forecast_days=2&hourly=precipitation_probability,temperature_2m&forecast_hours=12&timezone=auto";

export async function json(url) {
  const r = await fetch(url);
  const t = await r.text();
  if (!r.ok) throw new Error("HTTP " + r.status);
  if (t.length > 30000) throw new Error("the answer is too long");
  return JSON.parse(t);
}

/** Where a city is: chosen in the setup, or the best known one of that name. */
export async function find(g, city) {
  const own = (g.pet().places || {})[city];
  if (own) return { latitude: own[0], longitude: own[1], name: own[2] };
  const found = await json(URL_CITY + encodeURIComponent(city));
  if (!found.results || !found.results[0]) throw new Error("city not found");
  return found.results[0];
}

// ---------------------------------------------------------------- out the door
const minutesOf = (t) => {
  const m = /^(\d{1,2}):(\d\d)$/.exec((t || "").trim());
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : -1;
};
export function createDoor(g) {
  const pet = g.pet();
  const leave = minutesOf(g.settings.leave_at);
  let place;
  let sky;
  let problem = "";
  let asked = 0;
  let open = false;
  const late = () => Math.round(pet.late || 0);
  const now = () => new Date().getHours() * 60 + new Date().getMinutes();
  const show = (m) => `${Math.floor(((m + 1440) % 1440) / 60)}:${m % 60 < 10 ? "0" : ""}${(m + 1440) % 60}`;

  function bring() {
    if (!sky) return "Keys?";
    if (sky.wet >= 50) return "Umbrella!";
    if (sky.low <= 8) return "Warm coat!";
    if (sky.high >= 27) return "Take water!";
    return "All clear";
  }
  async function look() {
    if (!g.settings.city || Date.now() - asked < (problem ? 5 : 30) * 60000) return;
    asked = Date.now();
    try {
      if (!place) place = await find(g, g.settings.city);
      const w = await json(`${URL_SKY}&latitude=${place.latitude}&longitude=${place.longitude}`);
      const rain = w.hourly.precipitation_probability;
      const heat = w.hourly.temperature_2m;
      sky = { rain, now: Math.round(w.current.temperature_2m), wet: Math.max.apply(null, rain), low: Math.round(Math.min.apply(null, heat)), high: Math.round(Math.max.apply(null, heat)), from: +w.hourly.time[0].slice(11, 13), code: w.current.weather_code, wind: Math.round(w.current.wind_speed_10m), down: +w.daily.sunset[0].slice(11, 13) * 60 + +w.daily.sunset[0].slice(14, 16) };
      problem = "";
      console.log(`weather: ${sky.now} C, rain ${sky.wet}%`);
    } catch (e) {
      problem = String(e.message || e);
      console.error("weather: " + e);
    }
    if (open) view();
  }
  function view() {
    g.lines(sky ? `${sky.now}C now` : g.settings.city ? (problem ? "No weather" : "Looking...") : "Set a city", sky ? bring() : g.settings.city ? " " : "in Set up");
    const e = [g.text("o.head", "OUT THE DOOR", 2, 0, 15), g.text("o.city", sky ? place.name.replace(/[^\x20-\x7E]/g, "").slice(0, 12) : " ", g.BACK_W, 0, 9, "top_right"), g.box("o.rule", 0, 9, g.BACK_W, 1, 4)];
    e.push(g.text("o.rain", sky ? `Rain, next 12 hours: ${sky.wet}%` : problem ? problem.slice(0, 26) : "City: menu, Glim, Set up", 2, 11, 9));
    for (let i = 0; i < 12; i++) {
      const p = sky ? sky.rain[i] || 0 : 0;
      const tall = Math.max(1, Math.round(p * 0.22));
      e.push(g.box(`o.r${i}`, 12 * i, 44 - tall, 10, tall, p >= 50 ? 15 : 7));
    }
    e.push(g.text("o.h0", sky ? `${sky.from}h` : " ", 0, 45, 7), g.text("o.h1", sky ? `${(sky.from + 11) % 24}h` : " ", g.BACK_W, 45, 7, "top_right"));
    e.push(g.text("o.leave", leave < 0 ? "Leaving time: Glim, Set up" : `Leave ${show(leave)}   I nudge ${show(nudgeAt())}`, 2, 54, 12));
    e.push(g.text("o.late", late() ? `You run ${Math.abs(late())} min ${late() > 0 ? "late" : "early"}` : "Learning when you really go", 2, 63, 9), g.text("o.foot", leave < 0 ? "Back: leave" : "Start: I am going now", 2, 72, 8));
    g.setView("door", e);
  }
  /** Ten minutes before, and earlier for someone who runs late. */
  const nudgeAt = () => leave - 10 - Math.max(0, late());
  return {
    start() {
      open = true;
      g.aside(() => open && g.act("idle"));
      view();
      if (problem) asked = 0;
      look();
    },
    input(key) {
      if (key === "back") return g.leave();
      if (key !== "start" || leave < 0) return;
      const off = now() - leave;
      if (Math.abs(off) > 90) {
        g.lines("Have fun!", bring());
      } else {
        pet.late = Math.round((pet.late === undefined ? off : pet.late * 0.7 + off * 0.3) * 10) / 10;
        pet.gone = new Date().toDateString();
        g.save();
        g.lines(off > 1 ? `${off} min late` : "On time!", bring());
        view();
        g.lines(off > 1 ? `${off} min late` : "On time!", bring());
        console.log(`left ${off} min after the time, usually ${late()}`);
      }
      g.sound("learned");
      g.act("happy");
    },
    redraw: view,
    stop() {
      open = false;
    },
    sky: () => sky,
    /** Called every two seconds, whatever Glim is doing. Returns the two lines of a reminder when it is time. */
    check() {
      look();
      const today = new Date().toDateString();
      const day = new Date().getDay();
      if (leave < 0 || pet.nudged === today || pet.gone === today || (g.settings.weekdays && (day === 0 || day === 6))) return;
      const m = now();
      if (m < nudgeAt() || m > leave + 5) return;
      // The forecast says what to bring: worth a moment, but not once it is time to go.
      if (g.settings.city && !sky && !problem && m < leave) return;
      pet.nudged = today;
      g.save();
      return [m < leave ? `Go in ${leave - m}` : "Go now!", bring(), (weather(sky) || ["walk"])[0]];
    },
  };
}

// ---------------------------------------------------------------- something is off
const COIN = "https://api.coinbase.com/v2/prices/";
export const READY = {
  bitcoin: [COIN + "BTC-USD/spot", "Bitcoin", "data.amount"],
  ethereum: [COIN + "ETH-USD/spot", "Ethereum", "data.amount"],
  euro: [COIN + "EUR-USD/spot", "Euro", "data.amount"],
  pound: [COIN + "GBP-USD/spot", "Pound", "data.amount"],
};
export function createWatch(g) {
  const pet = g.pet();
  const [ready, readyName, readyPath] = READY[g.settings.watch_what] || [];
  const url = ready || (g.settings.watch_url || "").trim();
  const path = ready ? readyPath : g.settings.watch_path || "";
  const name = (readyName || g.settings.watch_name || "").replace(/[^\x20-\x7E]/g, "").trim().slice(0, 9) || "Number";
  const id = url + " " + path;
  if (!pet.off || pet.off.id !== id) pet.off = { id, n: 0, mean: 0, spread: 0 };
  const o = pet.off;
  let last;
  let odd = false;
  let problem = "";
  let asked = 0;
  let busy = false;
  let open = false;
  let news;
  let seen = [];
  const short = (v) => (Math.abs(v) >= 1000000 ? Math.round(v / 1000) + "k" : Math.abs(v) >= 100 ? "" + Math.round(v) : "" + Math.round(v * 100) / 100);
  const reach = () => 4 * Math.sqrt(o.spread) + Math.abs(o.mean) * 0.02 + 1e-9;
  function learn(v) {
    // Early values count fully, later ones a twentieth: so "normal" may drift.
    o.n++;
    const k = Math.max(1 / o.n, 0.05);
    const d = v - o.mean;
    o.mean += d * k;
    o.spread = (1 - k) * (o.spread + k * d * d);
  }
  async function look() {
    if (!url || busy || Date.now() - asked < g.settings.watch_every * 1000) return;
    asked = Date.now();
    busy = true;
    try {
      let v = await json(url);
      for (const part of path.split(".")) if (part) v = v === null || v === undefined ? undefined : v[part];
      v = typeof v === "string" ? parseFloat(v) : v;
      if (typeof v !== "number" || !isFinite(v)) throw new Error("no number there");
      problem = "";
      last = v;
      seen.push(v);
      if (seen.length > 24) seen.shift();
      const was = odd;
      odd = o.n >= 8 && Math.abs(v - o.mean) > reach();
      if (odd && !was) {
        news = [`${name} odd!`, `${short(v)} not ${short(o.mean)}`, "odd"];
        console.log(`odd: ${name} is ${short(v)}, normal is ${short(o.mean)}`);
      }
      if (!odd) learn(v);
      if (o.n % 20 === 0) g.save();
    } catch (e) {
      problem = String(e.message || e);
      console.error("watch: " + e);
    }
    busy = false;
    if (open) view();
  }
  function view() {
    g.lines(url ? name : "Pick one", last === undefined ? (url ? (problem ? "No answer" : "Looking...") : "in Set up") : short(last));
    const e = [g.text("w.head", "SOMETHING IS OFF?", 2, 0, 15), g.text("w.n", `${o.n} seen`, g.BACK_W, 0, 9, "top_right"), g.box("w.rule", 0, 9, g.BACK_W, 1, 4)];
    let lo = o.mean - reach();
    let hi = o.mean + reach();
    for (const v of seen) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const y = (v) => Math.round(12 + 36 * (1 - (v - lo) / (hi - lo || 1)));
    e.push(g.box("w.band", 0, o.n ? y(o.mean + reach()) : 12, g.BACK_W, o.n ? Math.max(1, y(o.mean - reach()) - y(o.mean + reach())) : 1, o.n ? 2 : 0));
    for (let i = 0; i < 24; i++) {
      const v = seen[i];
      const p = g.box(`w.p${i}`, 6 * i + 1, v === undefined ? 12 : y(v), 4, 2, v === undefined ? 0 : i === seen.length - 1 ? 15 : 9);
      p.z_index = v === undefined ? 1 : 5;
      e.push(p);
    }
    e.push(g.text("w.line", problem ? problem.slice(0, 26) : !url ? "Any link to JSON will do" : o.n < 8 ? `Learning: ${o.n} of 8` : `Normal: ${short(o.mean - reach())} to ${short(o.mean + reach())}`, 2, 54, 12));
    e.push(g.text("w.odd", odd ? "This is not normal." : " ", 2, 63, 15), g.text("w.foot", odd ? "OK: it is fine   Back: leave" : "Back: leave", 2, 72, 8));
    g.setView("watch", e);
  }
  return {
    note: () => (url ? (last === undefined ? name : short(last)) : "set up"),
    start() {
      open = true;
      g.aside(() => open && g.act("idle"));
      view();
    },
    input(key) {
      if (key === "back") return g.leave();
      if (key !== "ok" || !odd) return;
      // You say that it is normal: it widens what it takes for normal.
      for (let i = 0; i < 4; i++) learn(last);
      odd = false;
      g.save();
      g.sound("eat");
      g.act("eat");
      view();
    },
    redraw: view,
    stop() {
      open = false;
    },
    check() {
      look();
      const n = news;
      news = undefined;
      return n;
    },
  };
}

// ---------------------------------------------------------------- the time where your people are
export function createClocks(g) {
  const cities = (g.settings.cities || "").split(",").map((x) => x.trim()).filter((x) => x).slice(0, 6);
  const found = [];
  let at = 0;
  let timer;
  let open = false;
  let problem = "";
  const there = (c) => {
    const d = new Date(Date.now() + c.off * 1000);
    const m = d.getUTCMinutes();
    return { h: d.getUTCHours(), t: `${d.getUTCHours()}:${m < 10 ? "0" : ""}${m}` };
  };
  function view() {
    g.cancel(timer);
    if (!open) return;
    timer = g.later(view, 15000);
    if (!cities.length) g.lines("Set cities", "in Set up");
    else if (!found.length) g.lines("World clock", problem ? "No answer" : "Looking...");
    else {
      at = (at + found.length) % found.length;
      g.lines(found[at].name.slice(0, 11), `${there(found[at]).t} ${found[at].temp}C`);
    }
    const rows = found.map((c) => {
      const { h, t } = there(c);
      return { name: `${t}  ${c.name}`, note: h < 7 || h >= 22 ? "asleep" : h >= 9 && h < 18 ? "at work" : "awake" };
    });
    g.list("WORLD CLOCK", `${found.length} of ${cities.length}`, rows.length ? rows : [{ name: cities.length ? problem || "Asking..." : "Menu: Glim, then Set up" }], found.length ? at : -1, "Back: leave");
  }
  async function look() {
    for (const city of cities) {
      try {
        const p = await find(g, city);
        const w = await json(`https://api.open-meteo.com/v1/forecast?current=temperature_2m&timezone=auto&latitude=${p.latitude}&longitude=${p.longitude}`);
        found.push({ name: p.name.replace(/[^\x20-\x7E]/g, "").slice(0, 14) || city, off: w.utc_offset_seconds, temp: Math.round(w.current.temperature_2m) });
      } catch (e) {
        problem = String(e.message || e).slice(0, 26);
        console.error(`clock ${city}: ${e}`);
      }
      if (!open) return;
      view();
    }
  }
  return {
    start() {
      open = true;
      g.aside(() => open && g.act("idle"));
      view();
      look();
    },
    input(key, turn) {
      if (key !== "encoder") return g.leave(key === "start" && found.length ? "friends" : undefined);
      at += turn;
      view();
    },
    redraw: view,
    stop() {
      open = false;
      g.cancel(timer);
    },
  };
}
