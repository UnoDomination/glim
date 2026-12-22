// When Glim speaks up by itself: about the weather, the hour, the day of the year, the battery, or because it has been
// quiet for long. This file only decides that there is something to say. What it says, the language model writes.
import { today } from "./daily.js";
import { random } from "./random.js";

/** What the sky is like, from the weather of the next hours (outside.js). */
export function weather(sky) {
  if (!sky) return;
  const c = sky.code;
  if (c >= 95) return ["storm", "A storm"];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["snow", "Snow"];
  if (sky.wet >= 50) return ["wet", `Rain ${sky.wet}%`];
  if (sky.wind >= 45) return ["windy", `Wind ${sky.wind} km/h`];
  if (sky.high >= 27) return ["hot", `${sky.high}C today`];
  if (sky.low <= 8) return ["cold", `${sky.low}C today`];
  return ["clear", `${sky.now}C now`];
}
/** The special days of the year: [subject, why]. */
export function feast(d) {
  const m = d.getMonth() + 1;
  const n = d.getDate();
  if (m === 12 && n >= 20 && n <= 26) return ["christmas", n < 24 ? `${25 - n} days to Xmas` : "Christmas"];
  if ((m === 12 && n === 31) || (m === 1 && n === 1)) return ["newyear", "New Year"];
  if (m === 10 && n === 31) return ["halloween", "Halloween"];
}

const LATE = 22 * 60 + 15;
export function createMoments(g) {
  const pet = g.pet();
  let battery;
  let asked = 0;
  let last = 0;
  const born = Date.now();
  /** What was already said today; the night belongs to the day before. */
  function told() {
    const day = today(Date.now() - 5 * 3600000);
    if (!pet.told || pet.told.day !== day) pet.told = { day, keys: {} };
    return pet.told.keys;
  }
  /** Everything there is to say now, the most pressing first: [key, subject, why]. */
  function all(sky, idle) {
    const d = new Date();
    const m = d.getHours() * 60 + d.getMinutes();
    const day = d.getDay();
    const work = day > 0 && day < 6;
    const out = [];
    if (battery !== undefined && battery <= 15) out.push(["battery", "battery", `Battery ${battery}%`]);
    // Someone is still here, so late: once an hour.
    if ((m >= LATE || m < 300) && idle < 45) out.push([`late${m >= LATE ? 22 : d.getHours()}`, "late", `It is ${d.getHours()}:${m % 60 < 10 ? "0" : ""}${m % 60}`]);
    const w = weather(sky);
    if (w && m >= 360 && m < 1260) out.push(["sky" + w[0], w[0], w[1]]);
    const f = feast(d);
    if (f) out.push([f[0], f[0], f[1]]);
    if (sky && sky.down && m >= sky.down - 25 && m < sky.down) out.push(["sunset", "sunset", `Sunset ${Math.floor(sky.down / 60)}:${sky.down % 60 < 10 ? "0" : ""}${sky.down % 60}`]);
    if (m >= 720 && m < 780) out.push(["lunch", "lunch", "Lunch time"]);
    if (work && m >= 1050 && m < 1140) out.push(["home", "clockout", "Day is done"]);
    if (day === 1 && m >= 480 && m < 660) out.push(["monday", "monday", "It is Monday"]);
    if (day === 5 && m >= 840 && m < 1020) out.push(["friday", "friday", "It is Friday"]);
    if (idle >= 150 && m >= 540 && m < 1200) out.push([`alone${Math.floor(m / 240)}`, "lonely", "So quiet here"]);
    return out;
  }
  async function look() {
    if (Date.now() - asked < 240000) return;
    asked = Date.now();
    try {
      const p = await (await fetch("http://localhost/api/status/power")).json();
      battery = p.state === "charging" || p.state === "charged" || p.usb_voltage > 4000 ? undefined : p.battery_charge;
    } catch (e) {
      console.error("battery: " + e);
    }
  }
  return {
    /** Called every two seconds while it has nothing to do. `idle`: minutes since anyone touched it. */
    check(sky, idle) {
      look();
      if (g.settings.aware === false || Date.now() - last < (last ? 180000 : 0)) return;
      if (g.settings.city && !sky && Date.now() - born < 40000) return; // the weather is on its way, and it comes first
      const keys = told();
      const now = all(sky, idle).find((x) => !keys[x[0]]);
      if (!now) return;
      keys[now[0]] = 1;
      last = Date.now();
      g.save();
      console.log(`noticed: ${now[1]}, ${now[2]}`);
      return [now[1], now[2]];
    },
    /** One of them again, for the Today page. */
    again(sky) {
      const now = all(sky, 0).filter((x) => x[1] !== "battery");
      const x = now[Math.floor(random() * now.length)];
      return x && [x[1], x[2]];
    },
  };
}

// ---------------------------------------------------------------- clothes
export const OUTFITS = [["auto", "Dress for it"], ["none", "Nothing"], ["phones", "Headphones"], ["headset", "Headset"], ["glasses", "Glasses"], ["shades", "Sunglasses"], ["crown", "Crown"], ["wizard", "Wizard hat"], ["witch", "Witch hat"], ["chef", "Chef hat"], ["party", "Party hat"], ["santa", "Santa hat"], ["nightcap", "Nightcap"], ["scarf", "Scarf"], ["umbrella", "Umbrella"], ["band", "Sweatband"]];
const FOR = {
  phones: "music focus games bored deploys", headset: "meetings boss phone friends excuse", glasses: "books code bugs tests ideas ai email stuck commit duck story icebreak future time deadline", shades: "hot clear weekend travel happy friday sunset", crown: "winning compliment money done roast",
  wizard: "fortune space change odd", chef: "food hungry coffee lunch", party: "birthday newyear soon", santa: "christmas", witch: "halloween", nightcap: "late night sleep dream tired lazy battery", scarf: "cold snow windy", umbrella: "wet rain storm", band: "exercise walk habits pep water stressed",
};
/** What goes with a subject the model writes about. */
export function dressFor(subject) {
  for (const o of Object.keys(FOR)) if ((" " + FOR[o] + " ").indexOf(" " + subject + " ") >= 0) return o;
}
/** What goes with the hour and the weather, while it does nothing. */
export function dressNow(sky) {
  const d = new Date();
  const h = d.getHours();
  if (h >= 22 || h < 6) return "nightcap";
  const f = feast(d);
  const w = weather(sky);
  // Before Christmas the rain comes first; on the day itself nothing does.
  if (f && (f[0] !== "christmas" || d.getDate() >= 24 || !w || w[0] === "clear" || w[0] === "cold" || w[0] === "snow")) return dressFor(f[0]);
  return w && w[0] !== "clear" ? dressFor(w[0]) : undefined;
}
