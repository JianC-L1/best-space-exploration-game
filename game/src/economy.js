// economy.js — the shift's money: banked credits, selling ore at the
// station, refuelling, and the win/lose line at 500 credits in 6 minutes.

import { oreInfo } from "./world.js";

export const SHIFT_SECONDS = 360;
export const WIN_CREDITS = 500;
export const REFUEL_PRICE_PER_UNIT = 0.25; // credits per fuel unit
export const HULL_REPAIR_PER_SECOND = 4;

export function createEconomy() {
  return {
    banked: 0,
    cargo: { ferrite: 0, aurum: 0, voidcrystal: 0 },
    timeLeft: SHIFT_SECONDS,
    sold: { ferrite: 0, aurum: 0, voidcrystal: 0 },
    salvagedTotal: 0,
    spentFuel: 0,
  };
}

// Sell everything in the hold. Returns a per-ore breakdown and the total.
export function sellCargo(economy) {
  const lines = [];
  let total = 0;
  for (const key of Object.keys(economy.cargo)) {
    const units = Math.floor(economy.cargo[key]);
    if (units <= 0) continue;
    const price = oreInfo(key).price * units;
    total += price;
    economy.sold[key] += units;
    lines.push({ ore: key, units, price });
    economy.cargo[key] -= units;
  }
  economy.banked += total;
  return { lines, total };
}

// Buy fuel while docked. Returns the units bought and the credits spent.
export function refuelAtStation(economy, ship, dt) {
  const FUEL_MAX = 100;
  if (ship.fuel >= FUEL_MAX) return { bought: 0, spent: 0 };
  const want = Math.min(24 * dt, FUEL_MAX - ship.fuel);
  const affordable = Math.min(want, economy.banked / REFUEL_PRICE_PER_UNIT);
  if (affordable <= 0) return { bought: 0, spent: 0 };
  ship.fuel += affordable;
  const spent = affordable * REFUEL_PRICE_PER_UNIT;
  economy.banked -= spent;
  economy.spentFuel += spent;
  return { bought: affordable, spent };
}

export function bankSalvage(economy, amount) {
  economy.banked += amount;
  economy.salvagedTotal += amount;
}

export function hasWon(economy) {
  return economy.banked >= WIN_CREDITS;
}

export function shiftOver(economy) {
  return economy.timeLeft <= 0;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return m + ":" + String(rest).padStart(2, "0");
}

// A short line for the end-of-shift card.
export function shiftSummary(economy) {
  const oreTotal = Object.values(economy.sold).reduce((a, b) => a + b, 0);
  return {
    banked: Math.floor(economy.banked),
    oreSold: oreTotal,
    salvage: economy.salvagedTotal,
    fuelSpent: Math.round(economy.spentFuel),
  };
}
