// Screenshot states for STARFALL SALVAGE.
// ?shot=start|play|discovery|end (with ?seed=) puts the game into a fixed,
// deterministic state so the maker's screenshots are real renders of the
// game's own code, taken in a browser, never edited or composited.

import { bodyPosition, surveyableBodies } from './world.js';
import { logLine } from './game.js';

/** Place the ship somewhere useful: beside a body, slow, facing it. */
function parkBeside(game, body, dist = 150) {
  const p = bodyPosition(body, game.timeSec);
  game.ship.x = p.x + dist;
  game.ship.y = p.y + dist * 0.6;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = Math.atan2(p.y - game.ship.y, p.x - game.ship.x);
  game.target = body;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

/** Set up one of the four screenshot states. Returns true when applied. */
export function applyShot(game, shot) {
  const world = game.world;
  const ship = game.ship;
  if (shot === 'start') {
    // Title screen: the ship parked at the depot, the map behind it.
    game.state = 'title';
    game.timeSec = 42;
    ship.x = world.station.x + 130;
    ship.y = world.station.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    return true;
  }
  if (shot === 'play') {
    // Mid-flight: thrusting toward Thalea with cargo aboard, a scan going out.
    game.state = 'playing';
    game.timeSec = 95;
    game.timer = 265;
    game.credits = 120;
    ship.cargo = { FERRITE: 24, ICE: 10 };
    ship.fuel = 62;
    ship.hull = 88;
    const thalea = world.planets.find((b) => b.name === 'Thalea');
    parkBeside(game, thalea, 420);
    ship.vx = -60;
    ship.vy = 40;
    ship.thrusting = true;
    game.scan = { x: ship.x, y: ship.y, r: 620, alpha: 0.85 };
    game.revealedUntil = game.timeSec + 4;
    game.log.length = 0;
    logLine(game, 'Surveyed Vesta-3: +40 Ferrite.');
    logLine(game, 'Sold 40 Ferrite for 120cr. Banked: 120cr.');
    logLine(game, 'Target set: Thalea (Ice ×35).');
    logLine(game, 'Scan: Thalea (Ice ×35), Cinder (Volatiles ×30).');
    return true;
  }
  if (shot === 'discovery') {
    // A relic find: parked at the Sable Monolith, the log telling the story.
    game.state = 'playing';
    game.timeSec = 210;
    game.timer = 150;
    game.credits = 285;
    ship.cargo = { FERRITE: 18, ICE: 22 };
    ship.fuel = 48;
    ship.hull = 76;
    const monolith = world.relics.find((b) => b.name === 'Sable Monolith');
    monolith.surveyed = true;
    ship.upgrades.push('fuel');
    ship.fuelEfficiency = 0.75;
    parkBeside(game, monolith, 170);
    game.scan = { x: ship.x, y: ship.y, r: 380, alpha: 0.7 };
    game.log.length = 0;
    logLine(game, 'Surveyed Orpheus: +50 Ferrite.');
    logLine(game, 'Sold 50 Ferrite for 150cr. Banked: 285cr.');
    logLine(game, 'RELIC FOUND at Sable Monolith: Efficient Thrusters — Fuel burn −25%.');
    logLine(game, 'Scan: Lyra-9 (Ice ×45), Sable (Ferrite ×55).');
    return true;
  }
  if (shot === 'end') {
    // The contract complete screen, with the run's numbers.
    game.state = 'won';
    game.timeSec = 330;
    game.timer = 30;
    game.credits = 540;
    ship.cargo = { ICE: 12 };
    ship.fuel = 55;
    ship.hull = 82;
    for (const b of surveyableBodies(world)) {
      if (['Vesta-3', 'Thalea', 'Cinder', 'Orpheus'].includes(b.name)) b.surveyed = true;
    }
    const anchor = world.relics.find((b) => b.name === 'The Anchor');
    anchor.surveyed = true;
    ship.upgrades.push('cargo');
    ship.cargoMax = 90;
    game.endReason = 'Contract complete — 500 credits banked.';
    game.endStats = { credits: 540, surveyed: 5, relics: 1, timeLeft: 30, cargoValue: 60 };
    game.log.length = 0;
    logLine(game, 'Surveyed Cinder: +30 Volatiles.');
    logLine(game, 'Sold 30 Volatiles for 240cr. Banked: 540cr.');
    logLine(game, 'Contract complete — 500 credits banked.');
    const thalea = world.planets.find((b) => b.name === 'Thalea');
    parkBeside(game, thalea, 500);
    return true;
  }
  return false;
}
