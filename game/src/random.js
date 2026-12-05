// Seeded random numbers for STARFALL SALVAGE.
// The whole star system is generated from one fixed seed, so the map is the
// same on every load and every screenshot is reproducible.

/** Mulberry32: a small, fast, deterministic PRNG. Returns a function that yields [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A friendly wrapper around a seeded PRNG. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    /** Float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    /** Pick one element of an array. */
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    /** True with probability p (0..1). */
    chance(p) {
      return next() < p;
    },
  };
}
