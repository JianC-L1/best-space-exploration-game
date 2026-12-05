// world.js — builds the seeded Starfall belt: planets, the station,
// the asteroid field, derelict wrecks and starfall shards.
// Same seed (20261204) always yields the same world.

import { createSeededRandom, seededRange, seededInt, seededPick, WORLD_SEED } from "./rng.js";

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 4200;
export const STATION_POS = { x: 2100, y: 2100 };

export const ORES = {
  ferrite: { name: "Ferrite", price: 3, color: "#b8c4d6", glow: "#7d8aa0" },
  aurum: { name: "Aurum", price: 8, color: "#ffc857", glow: "#ff9d2e" },
  voidcrystal: { name: "Void crystal", price: 20, color: "#c77dff", glow: "#9d4edd" },
};

const ORE_KEYS = ["ferrite", "aurum", "voidcrystal"];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlanets(rand) {
  return [
    { name: "Vireo", x: 620, y: 640, radius: 190, color: "#2ec4b6", dark: "#0f5f58", ring: true, blurb: "A teal ocean world — pretty, worthless, far." },
    { name: "Kestrel's Rest", x: 3560, y: 3520, radius: 240, color: "#e07a2f", dark: "#7a3c12", ring: false, blurb: "A rust desert world. Old survey beacons still ping." },
    { name: "Ashen Maw", x: 3520, y: 560, radius: 150, color: "#8d99ae", dark: "#3d405b", ring: true, blurb: "A dead grey world with a scarred equator." },
  ];
}

function makeAsteroids(rand) {
  const rocks = [];
  const bandCount = 84;
  for (let i = 0; i < bandCount; i++) {
    // A ring band around the station: sparse near home, dense further out.
    const angle = rand() * Math.PI * 2;
    const band = 320 + Math.pow(rand(), 0.7) * 1650;
    const x = STATION_POS.x + Math.cos(angle) * band;
    const y = STATION_POS.y + Math.sin(angle) * band;
    if (x < 120 || x > WORLD_WIDTH - 120 || y < 120 || y > WORLD_HEIGHT - 120) continue;
    if (distance(x, y, STATION_POS.x, STATION_POS.y) < 300) continue;
    const roll = rand();
    const ore = roll < 0.58 ? "ferrite" : roll < 0.88 ? "aurum" : "voidcrystal";
    const radius = seededRange(rand, 15, 46);
    const richness = ore === "ferrite" ? seededInt(rand, 6, 14) : ore === "aurum" ? seededInt(rand, 4, 9) : seededInt(rand, 3, 6);
    rocks.push({
      id: i,
      kind: "asteroid",
      x, y,
      radius,
      ore,
      oreLeft: richness,
      oreMax: richness,
      spin: seededRange(rand, -0.4, 0.4),
      angle: rand() * Math.PI * 2,
      craters: Array.from({ length: seededInt(rand, 3, 6) }, () => ({
        dx: seededRange(rand, -0.5, 0.5),
        dy: seededRange(rand, -0.5, 0.5),
        r: seededRange(rand, 0.12, 0.3),
      })),
      mined: false,
    });
  }
  // Three starfall shards: rich crystal rocks far from the station, the
  // payoff for flying further than the crowded inner band.
  const shardAngles = [0.6, 2.5, 4.4];
  shardAngles.forEach((a, n) => {
    const dist = 1750 + n * 90;
    rocks.push({
      id: 1000 + n,
      kind: "shard",
      x: STATION_POS.x + Math.cos(a) * dist,
      y: STATION_POS.y + Math.sin(a) * dist,
      radius: 34,
      ore: "voidcrystal",
      oreLeft: 14,
      oreMax: 14,
      spin: 0.15,
      angle: a,
      craters: [],
      mined: false,
    });
  });
  return rocks;
}

function makeWrecks(rand) {
  const names = [
    "MV Gullwing", "KSS Lantern", "The Patient Mule", "Surveyor Nine", "Cutter Ilsa",
  ];
  const wrecks = [];
  for (let i = 0; i < names.length; i++) {
    const angle = (i / names.length) * Math.PI * 2 + seededRange(rand, -0.3, 0.3);
    const dist = seededRange(rand, 900, 1500);
    wrecks.push({
      id: 2000 + i,
      name: names[i],
      x: STATION_POS.x + Math.cos(angle) * dist,
      y: STATION_POS.y + Math.sin(angle) * dist,
      angle: rand() * Math.PI * 2,
      salvage: seededInt(rand, 35, 60),
      salvaged: false,
      found: false,
    });
  }
  return wrecks;
}

function makeStarfield(rand) {
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rand() * WORLD_WIDTH,
      y: rand() * WORLD_HEIGHT,
      size: seededRange(rand, 0.6, 2.2),
      twinkle: seededRange(rand, 0.4, 1.6),
      warm: rand() < 0.22,
    });
  }
  return stars;
}

function makeNebulae(rand) {
  const palette = ["#1b3a6b", "#3d1b5e", "#0f4d4a", "#5e1b3a"];
  return Array.from({ length: 7 }, (_, i) => ({
    x: rand() * WORLD_WIDTH,
    y: rand() * WORLD_HEIGHT,
    radius: seededRange(rand, 420, 760),
    color: palette[i % palette.length],
    alpha: seededRange(rand, 0.10, 0.18),
  }));
}

// Build the whole world from the fixed seed. Deterministic by construction.
export function buildWorld(seed = WORLD_SEED) {
  const rand = createSeededRandom(seed);
  return {
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    station: { ...STATION_POS, radius: 96, name: "Harbourlight Station" },
    planets: makePlanets(rand),
    asteroids: makeAsteroids(rand),
    wrecks: makeWrecks(rand),
    stars: makeStarfield(rand),
    nebulae: makeNebulae(rand),
  };
}

// Ore helpers shared by mining and the economy.
export function oreInfo(key) {
  return ORES[key] || ORES.ferrite;
}

export function oreKeys() {
  return ORE_KEYS.slice();
}
