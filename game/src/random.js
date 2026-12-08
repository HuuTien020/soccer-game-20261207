// random.js — tiny seeded random stream (mulberry32), written from scratch.
// The match keeps its rng in state so frozen shot states are exactly reproducible
// and two matches from the same seed play identically.

export function createSeededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
