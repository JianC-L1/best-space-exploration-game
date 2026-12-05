// The star system of STARFALL SALVAGE: one fixed seed, one fixed map.
// Everything the player can visit is a "body": a planet, an asteroid site or
// a relic site. The depot station and the star are fixed landmarks.

import { makeRng } from './random.js';

/** What a site holds, what it is worth, and what colour the HUD paints it. */
export const RESOURCES = {
  FERRITE: { label: 'Ferrite', color: '#d08a4e', value: 3, blurb: 'Common hull metal' },
  ICE: { label: 'Ice', color: '#7fd4ff', value: 5, blurb: 'Water ice for the depot' },
  VOLATILE: { label: 'Volatiles', color: '#9dff6e', value: 8, blurb: 'Fuel-rich volatiles' },
  RELIC: { label: 'Relic', color: '#e8b6ff', value: 0, blurb: 'Ancient tech — grants an upgrade' },
};

/** Upgrades a relic site grants when surveyed. */
export const UPGRADES = {
  cargo: { label: 'Expanded Cargo Hold', text: 'Cargo capacity +30' },
  fuel: { label: 'Efficient Thrusters', text: 'Fuel burn −25%' },
  hull: { label: 'Ablative Plating', text: 'Hull +40 and repairs faster' },
  scan: { label: 'Long-Range Scanner', text: 'Scan range +60% and costs no fuel' },
};

/** The fixed seed: the same map on every load, for every player and screenshot. */
export const WORLD_SEED = 20261204;

/** Outer edge of charted space; the ship is gently pushed back past this. */
export const WORLD_RADIUS = 3800;

/**
 * Build the whole system from the seed. Planets sit on fixed orbits and drift
 * very slowly, so the map is effectively stable during one 6-minute shift.
 */
export function createWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);

  const star = { x: 0, y: 0, r: 110, name: 'Kestrel', color: '#ffb347' };

  const station = {
    id: 'station',
    name: 'Haven Ring',
    x: 700,
    y: 0,
    r: 46,
    kind: 'station',
    blurb: 'Depot station — sell cargo, refuel, repair',
  };

  // Planets: name, orbit, size, colour, resource, amount. Richer sites sit
  // further out, so the map rewards going further.
  const planetDefs = [
    { name: 'Vesta-3', orbit: 1150, angle: 0.6, radius: 64, color: '#c96f3f', resource: 'FERRITE', amount: 40, surface: 'craters' },
    { name: 'Thalea', orbit: 1550, angle: 2.4, radius: 78, color: '#6fb7d9', resource: 'ICE', amount: 35, surface: 'bands' },
    { name: 'Cinder', orbit: 1950, angle: 4.2, radius: 58, color: '#e0a83c', resource: 'VOLATILE', amount: 30, surface: 'craters' },
    { name: 'Orpheus', orbit: 2450, angle: 1.5, radius: 88, color: '#8a6fd0', resource: 'FERRITE', amount: 50, surface: 'bands' },
    { name: 'Lyra-9', orbit: 2900, angle: 3.6, radius: 72, color: '#5fb8a6', resource: 'ICE', amount: 45, surface: 'bands' },
    { name: 'Sable', orbit: 3300, angle: 5.3, radius: 66, color: '#b0b8c8', resource: 'FERRITE', amount: 55, surface: 'craters' },
  ];

  const planets = planetDefs.map((d, i) => ({
    id: `planet-${i}`,
    kind: 'planet',
    name: d.name,
    orbitR: d.orbit,
    angle: d.angle,
    radius: d.radius,
    color: d.color,
    surface: d.surface,
    resource: d.resource,
    amount: d.amount,
    value: RESOURCES[d.resource].value,
    surveyed: false,
    // Seeded surface detail: crater/band positions, so each planet reads as a place.
    detail: Array.from({ length: 7 }, () => ({
      a: rng.range(0, Math.PI * 2),
      d: rng.range(0.15, 0.8),
      r: rng.range(0.06, 0.16),
    })),
  }));

  // Asteroid sites: small, quick hauls tucked into two belts.
  const asteroidDefs = [
    { name: 'Belt Alpha-1', orbit: 1350, angle: 1.1, resource: 'FERRITE', amount: 22 },
    { name: 'Belt Alpha-2', orbit: 1350, angle: 5.0, resource: 'ICE', amount: 20 },
    { name: 'Belt Beta-1', orbit: 2650, angle: 0.2, resource: 'ICE', amount: 24 },
    { name: 'Belt Beta-2', orbit: 2650, angle: 2.9, resource: 'FERRITE', amount: 26 },
  ];
  const asteroids = asteroidDefs.map((d, i) => ({
    id: `asteroid-${i}`,
    kind: 'asteroid',
    name: d.name,
    orbitR: d.orbit,
    angle: d.angle,
    radius: 34,
    color: '#9aa3ad',
    resource: d.resource,
    amount: d.amount,
    value: RESOURCES[d.resource].value,
    surveyed: false,
    detail: Array.from({ length: 9 }, () => ({
      a: rng.range(0, Math.PI * 2),
      d: rng.range(0, 0.9),
      r: rng.range(0.12, 0.3),
    })),
  }));

  // Relic sites: derelicts that grant a permanent upgrade when surveyed.
  const relicDefs = [
    { name: 'The Anchor', orbit: 2100, angle: 5.6, upgrade: 'cargo' },
    { name: 'Sable Monolith', orbit: 3150, angle: 2.2, upgrade: 'fuel' },
  ];
  const relics = relicDefs.map((d, i) => ({
    id: `relic-${i}`,
    kind: 'relic',
    name: d.name,
    orbitR: d.orbit,
    angle: d.angle,
    radius: 30,
    color: '#e8b6ff',
    resource: 'RELIC',
    amount: 1,
    value: 0,
    upgrade: d.upgrade,
    surveyed: false,
    detail: [],
  }));

  // Drifting hazard rocks: they wander the belts and dent the hull on impact.
  const rocks = [];
  for (let i = 0; i < 42; i++) {
    const belt = rng.pick([1350, 2650]);
    const a = rng.range(0, Math.PI * 2);
    const r = belt + rng.range(-90, 90);
    rocks.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      vx: rng.range(-6, 6),
      vy: rng.range(-6, 6),
      r: rng.range(6, 16),
      spin: rng.range(-0.4, 0.4),
      rot: rng.range(0, Math.PI * 2),
    });
  }

  // Background stars: three parallax layers, seeded so they never move.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 130; i++) {
      stars.push({
        x: rng.range(-4200, 4200),
        y: rng.range(-4200, 4200),
        r: rng.range(0.6, 1.4 + layer * 0.5),
        tw: rng.range(0, Math.PI * 2),
        layer,
      });
    }
  }

  return { seed, star, station, planets, asteroids, relics, rocks, stars };
}

/** All bodies the player can survey, in one list. */
export function surveyableBodies(world) {
  return [...world.planets, ...world.asteroids, ...world.relics];
}

/** A body's current position (planets and sites drift very slowly on orbit). */
export function bodyPosition(body, timeSec) {
  if (body.kind === 'station') return { x: body.x, y: body.y };
  // One full orbit takes ~12 minutes, so a 6-minute shift sees half a turn at most.
  const a = body.angle + timeSec * 0.008;
  return { x: Math.cos(a) * body.orbitR, y: Math.sin(a) * body.orbitR };
}

/** Total credit value of everything still unsurveyed (for the HUD's "remaining" line). */
export function remainingValue(world) {
  return surveyableBodies(world)
    .filter((b) => !b.surveyed && b.resource !== 'RELIC')
    .reduce((sum, b) => sum + b.amount * b.value, 0);
}
