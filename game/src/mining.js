// mining.js — the mining laser, rock collisions, wreck salvage and docking.
// The tug mines what it can reach and sells what it can carry.

import { oreInfo } from "./world.js";
import { damageShip, shipSpeed } from "./ship.js";

export const MINING_RANGE = 150;
export const MINING_RATE = 2.6; // ore units per second on the beam
export const CARGO_MAX = 40;
export const DOCK_RADIUS = 175;
export const DOCK_SPEED = 46;
export const SALVAGE_RANGE = 130;

// Find the nearest mineable rock inside range and roughly ahead of the ship.
export function findMiningTarget(ship, asteroids) {
  let best = null;
  let bestDist = MINING_RANGE;
  for (const rock of asteroids) {
    if (rock.oreLeft <= 0) continue;
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const dist = Math.hypot(dx, dy) - rock.radius;
    if (dist > bestDist) continue;
    const aim = Math.atan2(dy, dx);
    let diff = Math.abs(aim - ship.angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.1) continue;
    best = rock;
    bestDist = dist;
  }
  return best;
}

// Fire the beam for one step. Returns what was extracted, if anything.
export function mineStep(ship, rock, cargo, dt) {
  if (!rock || rock.oreLeft <= 0) return null;
  const space = CARGO_MAX - cargoTotal(cargo);
  if (space <= 0) return { kind: "full" };
  const take = Math.min(MINING_RATE * dt, rock.oreLeft, space);
  rock.oreLeft -= take;
  cargo[rock.ore] = (cargo[rock.ore] || 0) + take;
  if (rock.oreLeft <= 0) rock.mined = true;
  return { kind: "mined", ore: rock.ore, amount: take, depleted: rock.oreLeft <= 0 };
}

export function cargoTotal(cargo) {
  return Object.values(cargo).reduce((sum, n) => sum + n, 0);
}

export function cargoValue(cargo) {
  let value = 0;
  for (const [key, units] of Object.entries(cargo)) {
    value += Math.floor(units) * oreInfo(key).price;
  }
  return value;
}

// Collide the ship with the rocks. Hard hits bounce and crack the hull;
// gentle brushes just push the tug away. Returns impact events.
export function collideAsteroids(ship, asteroids) {
  const events = [];
  for (const rock of asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const minDist = rock.radius + 15;
    if (dist >= minDist || dist === 0) continue;
    const nx = dx / dist;
    const ny = dy / dist;
    const approach = ship.vx * nx + ship.vy * ny;
    ship.x = rock.x + nx * minDist;
    ship.y = rock.y + ny * minDist;
    if (approach < 0) {
      // Bounce off the rock face.
      ship.vx -= 1.7 * approach * nx;
      ship.vy -= 1.7 * approach * ny;
      const impact = -approach;
      if (impact > 55) {
        const dmg = Math.round((impact - 55) / 6);
        damageShip(ship, dmg);
        events.push({ kind: "crash", damage: dmg, rock });
      } else if (impact > 18) {
        events.push({ kind: "bump", rock });
      }
    }
  }
  return events;
}

// A wreck close enough to board. Returns the wreck, or null.
export function findSalvageTarget(ship, wrecks) {
  for (const wreck of wrecks) {
    if (wreck.salvaged) continue;
    if (Math.hypot(wreck.x - ship.x, wreck.y - ship.y) < SALVAGE_RANGE) return wreck;
  }
  return null;
}

export function salvageWreck(wreck) {
  wreck.salvaged = true;
  wreck.found = true;
  return wreck.salvage;
}

// Docked when slow and close to the station ring.
export function isDocked(ship, station) {
  const dist = Math.hypot(ship.x - station.x, ship.y - station.y);
  return dist < DOCK_RADIUS && shipSpeed(ship) < DOCK_SPEED;
}

export function nearStation(ship, station) {
  return Math.hypot(ship.x - station.x, ship.y - station.y) < DOCK_RADIUS + 90;
}
