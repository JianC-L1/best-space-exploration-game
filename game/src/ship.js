// The salvage skiff: Newtonian flight with visible thrust and drift.
// Fuel is the run's real budget — thrust burns it, and only the depot (or a
// volatile site) puts it back.

export const SHIP = {
  thrustAccel: 210, // units per second^2 at full thrust
  turnRate: 3.4, // radians per second
  brakeAccel: 150, // retro-thrust deceleration
  maxSpeed: 300, // units per second
  damping: 0.12, // per second, a whisper of drag so the ship settles
  fuelBurn: 0.8, // fuel per second of full thrust: a full tank is 125 seconds
  // of thrusting, so a far round trip costs ~13 fuel and the depot (or a
  // volatile site) is a real part of the route, not an afterthought.
  scanCost: 2, // fuel per scan ping
  cargoBase: 60, // cargo units
  hullBase: 100,
  fuelBase: 100,
};

/** A fresh ship, parked at the depot with a full tank. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelBase,
    maxFuel: SHIP.fuelBase,
    hull: SHIP.hullBase,
    maxHull: SHIP.hullBase,
    cargo: {}, // resource -> units aboard
    cargoMax: SHIP.cargoBase,
    thrusting: false,
    braking: false,
    fuelEfficiency: 1, // relic upgrade lowers this
    upgrades: [],
  };
}

/** Units of cargo aboard right now. */
export function cargoUsed(ship) {
  return Object.values(ship.cargo).reduce((sum, n) => sum + n, 0);
}

/** Free cargo space left. */
export function cargoFree(ship) {
  return ship.cargoMax - cargoUsed(ship);
}

/** Credit value of the cargo aboard (for the HUD). */
export function cargoValue(ship, valueOf) {
  return Object.entries(ship.cargo).reduce(
    (sum, [res, n]) => sum + n * valueOf(res),
    0,
  );
}

/**
 * One physics step. `ctl` is { thrust, left, right, brake } booleans.
 * Returns nothing; mutates the ship.
 */
export function updateShip(ship, ctl, dt) {
  // Turning is free; thrust costs fuel.
  if (ctl.left) ship.angle -= SHIP.turnRate * dt;
  if (ctl.right) ship.angle += SHIP.turnRate * dt;

  ship.thrusting = false;
  ship.braking = false;
  if (ctl.thrust && ship.fuel > 0) {
    const burn = SHIP.fuelBurn * ship.fuelEfficiency * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    const a = SHIP.thrustAccel;
    ship.vx += Math.cos(ship.angle) * a * dt;
    ship.vy += Math.sin(ship.angle) * a * dt;
    ship.thrusting = true;
  }
  if (ctl.brake) {
    // Retro-thrust: push against the velocity vector.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const k = Math.min(1, (SHIP.brakeAccel * dt) / speed);
      ship.vx -= ship.vx * k;
      ship.vy -= ship.vy * k;
      ship.braking = true;
    }
  }

  // A whisper of drag, then a speed cap, then integrate.
  const damp = Math.max(0, 1 - SHIP.damping * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

/** Current speed, for the HUD and for survey/collision rules. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
