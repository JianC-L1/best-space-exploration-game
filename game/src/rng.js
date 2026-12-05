// rng.js — deterministic seeded random numbers for the Starfall belt.
// One seed always builds the same field, so every run is fair and repeatable.

export const WORLD_SEED = 20261204;

// Mulberry32: a small, fast, well-behaved seeded PRNG.
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a value in [min, max) from a seeded stream.
export function seededRange(rand, min, max) {
  return min + rand() * (max - min);
}

// Roll an integer in [min, max] inclusive from a seeded stream.
export function seededInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// Pick one entry from an array using a seeded stream.
export function seededPick(rand, entries) {
  return entries[Math.floor(rand() * entries.length)];
}

// A stable per-entity wobble: same id always gives the same phase.
export function stablePhase(id, salt) {
  const x = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
