// A tiny seeded random generator (mulberry32) so the race, the scenery and the
// staged screenshots are exactly reproducible from a seed. No wall clock, no
// Math.random anywhere in the game logic.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max) from a seeded generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from a seeded generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
