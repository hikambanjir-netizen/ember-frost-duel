// A tiny seeded random source (mulberry32) so a screenshot scene staged from a seed
// always renders the same frame, and so the live game never depends on Math.random
// for anything the replays or the shots need to reproduce.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the seeded source. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A float in [min, max) from the seeded source. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry from a list with the seeded source. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
