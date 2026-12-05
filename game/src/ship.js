// ship.js — the salvage tug: Newtonian flight, hull, fuel and drawing.
// Thrust adds velocity; there is no drag, so every burn is a commitment.

export const SHIP_RADIUS = 16;
export const THRUST_ACCEL = 150;
export const TURN_RATE = 3.4;
export const BRAKE_ACCEL = 110;
export const FUEL_BURN_PER_SEC = 1.7;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    hull: HULL_MAX,
    fuel: FUEL_MAX,
    thrusting: false,
    braking: false,
    alive: true,
  };
}

export function resetShip(ship, x, y) {
  ship.x = x;
  ship.y = y;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.hull = HULL_MAX;
  ship.fuel = FUEL_MAX;
  ship.thrusting = false;
  ship.braking = false;
  ship.alive = true;
}

// One physics step. Input is {left, right, thrust, brake}.
export function updateShip(ship, input, dt) {
  if (!ship.alive) return { burnedFuel: 0 };
  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;

  let burnedFuel = 0;
  ship.thrusting = false;
  ship.braking = false;

  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_PER_SEC * dt);
    burnedFuel = FUEL_BURN_PER_SEC * dt;
    ship.thrusting = true;
  }
  if (input.brake) {
    // Retro burn: push against the current velocity, never past zero.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, BRAKE_ACCEL * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
      ship.braking = true;
    }
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return { burnedFuel };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Soft world edge: bounce the tug back in instead of letting it drift away.
export function keepShipInWorld(ship, width, height) {
  const margin = 40;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > width - margin) { ship.x = width - margin; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > height - margin) { ship.y = height - margin; ship.vy = -Math.abs(ship.vy) * 0.6; }
}

// Damage from a hard impact. Returns the damage dealt.
export function damageShip(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  if (ship.hull <= 0) ship.alive = false;
  return amount;
}

export function repairShip(ship, amount) {
  ship.hull = Math.min(HULL_MAX, ship.hull + amount);
}

// Draw the tug: a chunky salvage hull with a gold nose stripe and a
// cyan cockpit, plus an engine flame while thrusting.
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-13 - flicker, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 170, 60, 0.9)";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-13, -3.5);
    ctx.lineTo(-13 - flicker * 0.55, 0);
    ctx.lineTo(-13, 3.5);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 240, 170, 0.95)";
    ctx.fill();
  }

  // Hull body.
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-14, -6);
  ctx.lineTo(-14, 6);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fillStyle = "#c8d3e6";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#5f718f";
  ctx.stroke();

  // Gold nose stripe and cargo claw.
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(8, -4);
  ctx.lineTo(8, 4);
  ctx.closePath();
  ctx.fillStyle = "#ffc857";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-19, -9);
  ctx.lineTo(-19, -3);
  ctx.closePath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(-19, 9);
  ctx.lineTo(-19, 3);
  ctx.closePath();
  ctx.fillStyle = "#8fa3c7";
  ctx.fill();

  // Cockpit.
  ctx.beginPath();
  ctx.arc(4, 0, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = "#5fd6ff";
  ctx.fill();
  ctx.restore();
}
