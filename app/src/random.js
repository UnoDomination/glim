// The engine's Math.random() starts from the same seed at every launch, so the pet would repeat itself word for word.
// This one (mulberry32) starts from the clock.
let seed = Date.now() | 0;

export function stir(n) {
  seed = (seed ^ Math.imul(n | 0, 0x9e3779b1)) | 0;
}

export function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
