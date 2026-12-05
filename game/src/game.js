// STARFALL SALVAGE — the game itself: state machine, objectives, economy,
// scanning, surveying, docking, collisions and the log. The loop lives in
// main.js; this file owns every rule the player feels.

import { createWorld, surveyableBodies, bodyPosition, remainingValue, RESOURCES, UPGRADES, WORLD_RADIUS } from './world.js';
import { createShip, updateShip, cargoUsed, cargoFree, cargoValue, shipSpeed, SHIP } from './ship.js';
import { createInput, actionHeld, actionPressed, endFrame } from './input.js';
import { createCamera, updateCamera, renderWorld, renderMinimap, screenToWorld } from './render.js';
import { createAudio } from './audio.js';

export const CONTRACT_CREDITS = 500; // bank this much to complete the contract
export const SHIFT_SECONDS = 360; // six minutes a shift
const SURVEY_TIME = 1.6; // seconds holding E beside a site
const SURVEY_MAX_SPEED = 70; // must be this slow to survey
const SURVEY_RANGE = 70; // extra reach beyond a body's radius
const DOCK_RANGE = 90; // extra reach beyond the station's radius
const SCAN_RANGE = 1400;
const SCAN_COOLDOWN = 3;
const SCAN_REVEAL = 4;
const TOW_COST = 20;
const ROCK_DAMAGE_SPEED = 90; // hitting a rock this fast hurts
const MAX_LOG = 40;

/** Build a fresh game around a canvas and its HUD. */
export function createGame(canvas, minimapCanvas) {
  const world = createWorld();
  const start = { x: world.station.x + 130, y: world.station.y + 40 };
  const game = {
    canvas,
    minimapCanvas,
    ctx: canvas.getContext('2d'),
    miniCtx: minimapCanvas.getContext('2d'),
    world,
    ship: createShip(start.x, start.y),
    input: createInput(canvas),
    camera: createCamera(),
    audio: createAudio(),
    state: 'title', // title | playing | paused | won | lost | ended
    timeSec: 0, // seconds since the shift started (playing only)
    timer: SHIFT_SECONDS,
    credits: 0, // banked at the station
    log: [],
    target: null, // body the player clicked
    hoverBody: null,
    scan: null, // {x, y, r, alpha} while a ping is expanding
    scanCooldown: 0,
    revealedUntil: 0, // sites stay labelled while this clock runs
    surveying: null, // {body, progress}
    docked: false,
    dockHold: 0, // seconds held at the station (sell + refuel + repair)
    endReason: '',
    endStats: null,
    muted: false,
  };

  game.input.onFirstGesture = () => game.audio.unlock();
  game.camera.x = start.x;
  game.camera.y = start.y;
  logLine(game, 'Contract: bank 500 credits of salvage before the shift ends.');
  logLine(game, 'Survey planets and asteroid sites — then sell at Haven Ring.');
  return game;
}

/** Add a timestamped line to the log (newest first, capped). */
export function logLine(game, text) {
  const t = game.timeSec;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  game.log.unshift({ t: `${mm}:${ss}`, text });
  if (game.log.length > MAX_LOG) game.log.length = MAX_LOG;
}

/** The resource a body holds, as a short label for the HUD and log. */
function bodyResourceLabel(body) {
  if (body.resource === 'RELIC') return 'Relic';
  return `${RESOURCES[body.resource].label} ×${body.amount}`;
}

/** Start the shift from the title screen. */
export function startGame(game) {
  game.state = 'playing';
  game.audio.unlock();
  logLine(game, 'Shift started. Good hunting, prospector.');
}

/** Restart the shift. A reload is the cleanest reset: fresh world, ship and log. */
export function restartGame() {
  location.reload();
}

/** End the run with a reason and a stats snapshot for the end screen. */
function endRun(game, state, reason) {
  game.state = state;
  game.endReason = reason;
  const surveyed = surveyableBodies(game.world).filter((b) => b.surveyed).length;
  game.endStats = {
    credits: game.credits,
    surveyed,
    relics: game.ship.upgrades.length,
    timeLeft: Math.max(0, Math.ceil(game.timer)),
    cargoValue: cargoValue(game.ship, (res) => RESOURCES[res].value),
  };
  if (state === 'won') game.audio.win();
  else game.audio.warning();
}

/** One frame of the whole game. `dt` is seconds (clamped by the caller). */
export function updateGame(game, dt) {
  const input = game.input;

  // Global keys, whatever the state.
  if (actionPressed(input, 'mute')) {
    game.muted = game.audio.toggle();
  }
  if (actionPressed(input, 'restart') && game.state !== 'title') {
    restartGame();
    endFrame(input);
    return;
  }

  if (game.state === 'title') {
    if (actionPressed(input, 'start') || input.clicked) {
      startGame(game);
    }
    // Idle drift on the title screen: the map breathes behind the overlay.
    game.timeSec += dt;
    updateCamera(game.camera, game.ship, game.canvas, dt);
    endFrame(input);
    return;
  }

  if (game.state === 'paused') {
    if (actionPressed(input, 'pause') || actionPressed(input, 'start')) {
      game.state = 'playing';
    }
    endFrame(input);
    return;
  }

  if (game.state === 'won' || game.state === 'lost' || game.state === 'ended') {
    if (actionPressed(input, 'start') || input.clicked) {
      restartGame();
    }
    endFrame(input);
    return;
  }

  // ---- playing ----
  if (actionPressed(input, 'pause')) {
    game.state = 'paused';
    endFrame(input);
    return;
  }

  game.timeSec += dt;
  game.timer -= dt;
  if (game.timer <= 0) {
    game.timer = 0;
    endRun(game, game.credits >= CONTRACT_CREDITS ? 'won' : 'ended', 'The shift ended.');
    endFrame(input);
    return;
  }

  const ship = game.ship;
  const ctl = {
    thrust: actionHeld(input, 'thrust'),
    left: actionHeld(input, 'left'),
    right: actionHeld(input, 'right'),
    brake: actionHeld(input, 'brake'),
  };
  updateShip(ship, ctl, dt);

  // Soft edge of charted space: a gentle push back, and a warning in the log.
  const dist0 = Math.hypot(ship.x, ship.y);
  if (dist0 > WORLD_RADIUS) {
    const pull = ((dist0 - WORLD_RADIUS) / WORLD_RADIUS) * 60 * dt;
    ship.vx -= (ship.x / dist0) * pull;
    ship.vy -= (ship.y / dist0) * pull;
    if (Math.random() < dt * 0.2) logLine(game, 'Edge of charted space — turning back.');
  }

  // Click a body to set it as the navigation target.
  if (input.clicked) {
    const w = screenToWorld(game.camera, game.canvas, input.clicked.x, input.clicked.y);
    let best = null;
    let bestD = 90 / game.camera.zoom + 40;
    for (const b of surveyableBodies(game.world)) {
      const p = bodyPosition(b, game.timeSec);
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < b.radius + bestD && (!best || d < bestD)) {
        best = b;
        bestD = d;
      }
    }
    const sd = Math.hypot(game.world.station.x - w.x, game.world.station.y - w.y);
    if (sd < game.world.station.r + 60 && !best) {
      game.target = null;
      logLine(game, 'Target cleared — heading for Haven Ring.');
    } else if (best) {
      game.target = best;
      logLine(game, `Target set: ${best.name} (${bodyResourceLabel(best)}).`);
    }
  }

  // Hover highlight under the mouse.
  game.hoverBody = null;
  if (input.mouse.inside) {
    const w = screenToWorld(game.camera, game.canvas, input.mouse.x, input.mouse.y);
    for (const b of surveyableBodies(game.world)) {
      const p = bodyPosition(b, game.timeSec);
      if (Math.hypot(p.x - w.x, p.y - w.y) < b.radius + 30) {
        game.hoverBody = b;
        break;
      }
    }
  }

  // Scan: a ping that reveals what is near, at a small fuel cost.
  game.scanCooldown = Math.max(0, game.scanCooldown - dt);
  if (actionPressed(input, 'scan') && game.scanCooldown <= 0) {
    const cost = ship.upgrades.includes('scan') ? 0 : SHIP.scanCost;
    if (ship.fuel >= cost || cost === 0) {
      ship.fuel = Math.max(0, ship.fuel - cost);
      game.scan = { x: ship.x, y: ship.y, r: 0, alpha: 1 };
      game.scanCooldown = SCAN_COOLDOWN;
      game.revealedUntil = game.timeSec + SCAN_REVEAL;
      game.audio.scan();
      const near = surveyableBodies(game.world).filter((b) => {
        const p = bodyPosition(b, game.timeSec);
        return Math.hypot(p.x - ship.x, p.y - ship.y) < scanRange(game) && !b.surveyed;
      });
      logLine(
        game,
        near.length > 0
          ? `Scan: ${near.map((b) => `${b.name} (${bodyResourceLabel(b)})`).join(', ')}.`
          : 'Scan: nothing unsurveyed in range.',
      );
    } else {
      logLine(game, 'Scan failed — not enough fuel.');
    }
  }
  if (game.scan) {
    game.scan.r += 900 * dt;
    game.scan.alpha = Math.max(0, 1 - game.scan.r / scanRange(game));
    if (game.scan.alpha <= 0) game.scan = null;
  }

  // Surveying: hold E, slow, beside an unsurveyed body.
  const nearBody = nearestSurveyable(game);
  const speed = shipSpeed(ship);
  if (nearBody && !nearBody.surveyed && speed < SURVEY_MAX_SPEED && actionHeld(input, 'survey')) {
    if (!game.surveying || game.surveying.body !== nearBody) {
      game.surveying = { body: nearBody, progress: 0 };
    }
    game.surveying.progress += dt / SURVEY_TIME;
    if (game.surveying.progress >= 1) {
      collectBody(game, nearBody);
      game.surveying = null;
    }
  } else {
    game.surveying = null;
  }

  // Docking at the station: sell cargo, refuel, repair — while parked close.
  const stationD = Math.hypot(ship.x - game.world.station.x, ship.y - game.world.station.y);
  const wasDocked = game.docked;
  game.docked = stationD < game.world.station.r + DOCK_RANGE && speed < 60;
  if (game.docked) {
    game.dockHold += dt;
    // Sell once per docking (when cargo is aboard), then refuel and repair.
    if (cargoUsed(ship) > 0 && game.dockHold > 0.4) {
      sellCargo(game);
    }
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 26 * dt);
    ship.hull = Math.min(ship.maxHull, ship.hull + 6 * dt);
  } else {
    game.dockHold = 0;
  }
  if (game.docked && !wasDocked) {
    game.audio.dock();
    logLine(game, 'Docked at Haven Ring.');
  }

  // Hazard rocks: a fast impact dents the hull.
  for (const rock of game.world.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.r + 12) {
      const impact = shipSpeed(ship);
      // Push the ship clear so it does not grind on the same rock.
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.r + 13);
      ship.y = rock.y + ny * (rock.r + 13);
      ship.vx = nx * 60 + rock.vx;
      ship.vy = ny * 60 + rock.vy;
      if (impact > ROCK_DAMAGE_SPEED) {
        const dmg = Math.round((impact - ROCK_DAMAGE_SPEED) * 0.12) + 4;
        ship.hull = Math.max(0, ship.hull - dmg);
        logLine(game, `Hull strike! −${dmg} hull.`);
        game.audio.warning();
        if (ship.hull <= 0) {
          endRun(game, 'lost', 'The Kestrel broke apart on the rocks.');
          endFrame(input);
          return;
        }
      }
    }
  }

  // Out of fuel: offer a tow back to the station (costs banked credits).
  if (ship.fuel <= 0 && actionPressed(input, 'tow')) {
    towShip(game);
  }

  // Win the moment the contract is banked.
  if (game.credits >= CONTRACT_CREDITS) {
    endRun(game, 'won', 'Contract complete — 500 credits banked.');
    endFrame(input);
    return;
  }

  updateCamera(game.camera, ship, game.canvas, dt);
  endFrame(input);
}

/** Scan range, extended by the long-range scanner upgrade. */
function scanRange(game) {
  return game.ship.upgrades.includes('scan') ? SCAN_RANGE * 1.6 : SCAN_RANGE;
}

/** The nearest unsurveyed body within survey reach, or null. */
function nearestSurveyable(game) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const b of surveyableBodies(game.world)) {
    if (b.surveyed) continue;
    const p = bodyPosition(b, game.timeSec);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - b.radius;
    if (d < SURVEY_RANGE && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/** Collect a surveyed body's resources (or its relic upgrade). */
function collectBody(game, body) {
  const ship = game.ship;
  body.surveyed = true;
  if (body.resource === 'RELIC') {
    const up = UPGRADES[body.upgrade];
    ship.upgrades.push(body.upgrade);
    if (body.upgrade === 'cargo') ship.cargoMax += 30;
    if (body.upgrade === 'fuel') ship.fuelEfficiency = 0.75;
    if (body.upgrade === 'hull') {
      ship.maxHull += 40;
      ship.hull = Math.min(ship.maxHull, ship.hull + 40);
    }
    logLine(game, `RELIC FOUND at ${body.name}: ${up.label} — ${up.text}.`);
    game.audio.discovery();
    return;
  }
  const free = cargoFree(ship);
  const take = Math.min(body.amount, free);
  if (take > 0) {
    ship.cargo[body.resource] = (ship.cargo[body.resource] || 0) + take;
    if (body.resource === 'VOLATILE') {
      // Volatiles double as fuel: surveying one tops the tank up.
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + take * 1.5);
    }
    logLine(game, `Surveyed ${body.name}: +${take} ${RESOURCES[body.resource].label}${take < body.amount ? ` (hold full — left ${body.amount - take})` : ''}.`);
    game.audio.survey();
  } else {
    logLine(game, `Surveyed ${body.name}, but the hold is full — sell at Haven Ring first.`);
    game.audio.warning();
  }
  if (game.target === body) game.target = null;
}

/** Sell everything aboard at the station's rates. */
function sellCargo(game) {
  const ship = game.ship;
  const value = cargoValue(ship, (res) => RESOURCES[res].value);
  if (value <= 0) return;
  const parts = Object.entries(ship.cargo)
    .map(([res, n]) => `${n} ${RESOURCES[res].label}`)
    .join(', ');
  game.credits += value;
  ship.cargo = {};
  logLine(game, `Sold ${parts} for ${value}cr. Banked: ${game.credits}cr.`);
  game.audio.dock();
}

/** Tow a fuel-dead ship back to the station. Costs banked credits, or cargo. */
function towShip(game) {
  const ship = game.ship;
  const station = game.world.station;
  if (game.credits >= TOW_COST) {
    game.credits -= TOW_COST;
    logLine(game, `Tow to Haven Ring: −${TOW_COST}cr.`);
  } else {
    ship.cargo = {};
    logLine(game, 'Tow to Haven Ring — the crew kept your cargo as payment.');
  }
  ship.x = station.x + 130;
  ship.y = station.y + 40;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.fuel = Math.max(ship.fuel, 40);
  game.target = null;
  game.audio.dock();
}

/** Draw the world and the minimap for the current state. */
export function renderGame(game) {
  const view = {
    world: game.world,
    ship: game.ship,
    camera: game.camera,
    timeSec: game.timeSec,
    scan: game.scan,
    target: game.target,
    surveying: game.surveying,
    hoverBody: game.hoverBody,
  };
  renderWorld(game.ctx, game.canvas, view);
  renderMinimap(game.miniCtx, game.minimapCanvas, view);
  updateHud(game);
}

/** Push the numbers and the log into the DOM HUD. */
function updateHud(game) {
  const $ = (id) => document.getElementById(id);
  const ship = game.ship;
  const setText = (id, text) => {
    const el = $(id);
    if (el) el.textContent = text;
  };
  const setWidth = (id, pct) => {
    const el = $(id);
    if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  };
  setText('hud-credits', `${game.credits} cr`);
  setText('hud-cargo', `${cargoUsed(ship)} / ${ship.cargoMax}`);
  setText('hud-cargo-value', `worth ${cargoValue(ship, (r) => RESOURCES[r].value)} cr`);
  setText('hud-fuel', `${Math.round(ship.fuel)}`);
  setText('hud-hull', `${Math.round(ship.hull)}`);
  setText('hud-timer', fmtTime(game.timer));
  setText('hud-target', game.target ? `${game.target.name} — ${bodyResourceLabel(game.target)}` : '—');
  setText('hud-remaining', `${remainingValue(game.world)} cr left out there`);
  setText('hud-contract', `${Math.min(game.credits, CONTRACT_CREDITS)} / ${CONTRACT_CREDITS} cr`);
  setWidth('fuel-bar', (ship.fuel / ship.maxFuel) * 100);
  setWidth('hull-bar', (ship.hull / ship.maxHull) * 100);
  setWidth('contract-bar', (game.credits / CONTRACT_CREDITS) * 100);

  const fuelEl = $('fuel-bar');
  if (fuelEl) fuelEl.classList.toggle('low', ship.fuel < 25);
  const hullEl = $('hull-bar');
  if (hullEl) hullEl.classList.toggle('low', ship.hull < 30);

  // The log: newest first.
  const logEl = $('log-list');
  if (logEl) {
    const html = game.log
      .slice(0, 14)
      .map((e) => `<div class="log-line"><span class="log-t">${e.t}</span> ${escapeHtml(e.text)}</div>`)
      .join('');
    if (logEl.dataset.last !== html) {
      logEl.innerHTML = html;
      logEl.dataset.last = html;
    }
  }

  // Overlays: title, pause and end screens.
  const overlay = $('overlay');
  if (overlay) {
    const show = game.state !== 'playing';
    overlay.classList.toggle('hidden', !show);
    if (show) overlay.innerHTML = overlayHtml(game);
  }

  // Context hints at the bottom of the screen.
  const hint = $('hint');
  if (hint) hint.textContent = hintText(game);
}

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function hintText(game) {
  if (game.state !== 'playing') return '';
  const near = nearestSurveyable(game);
  const ship = game.ship;
  if (game.docked) return 'Docked — cargo sells automatically, fuel and hull recover.';
  if (near && !near.surveyed) {
    if (shipSpeed(ship) < SURVEY_MAX_SPEED) return `Hold E to survey ${near.name} (${bodyResourceLabel(near)}).`;
    return `Slow down near ${near.name} to survey it (S to brake).`;
  }
  if (ship.fuel <= 0) return 'Out of fuel! Press T for a tow back to Haven Ring.';
  if (ship.fuel < 25) return 'Fuel low — head for Haven Ring or a volatile site.';
  if (game.target) return 'Click a planet to retarget · Space to scan · E to survey';
  return 'Click a planet to set a course · Space to scan · E to survey';
}

function overlayHtml(game) {
  if (game.state === 'title') {
    return `
      <div class="panel">
        <div class="kicker">KESTREL REACH · DEEP-SPACE SALVAGE</div>
        <h1>STARFALL<br>SALVAGE</h1>
        <p class="lede">Six minutes. One skiff. A system full of salvage.</p>
        <p>Fly the <b>Kestrel</b>, survey planets and asteroid sites, and bank <b>500 credits</b>
        at Haven Ring before the shift ends. Fuel is precious — thrust burns it,
        volatiles refill it, and the depot is the only safe harbour.</p>
        <div class="controls">
          <div><b>W / ↑</b> thrust</div><div><b>A D / ← →</b> steer</div>
          <div><b>S / ↓</b> brake</div><div><b>Space</b> scan</div>
          <div><b>E</b> survey (hold, slow)</div><div><b>Click</b> set course</div>
          <div><b>P</b> pause</div><div><b>R</b> restart</div>
        </div>
        <button class="cta" onclick="document.getElementById('game-canvas').focus(); window.__startGame && window.__startGame()">LAUNCH ▸</button>
        <p class="tiny">or press Enter</p>
      </div>`;
  }
  if (game.state === 'paused') {
    return `
      <div class="panel">
        <div class="kicker">PAUSED</div>
        <h2>Drifting…</h2>
        <p>Press <b>P</b> or <b>Enter</b> to resume, <b>R</b> to restart the shift.</p>
      </div>`;
  }
  const s = game.endStats || { credits: 0, surveyed: 0, relics: 0, timeLeft: 0, cargoValue: 0 };
  const title = game.state === 'won' ? 'CONTRACT COMPLETE' : game.state === 'lost' ? 'SHIP LOST' : 'SHIFT OVER';
  const sub =
    game.state === 'won'
      ? 'The depot is paid. The Kestrel flies again tomorrow.'
      : game.state === 'lost'
        ? 'The Kestrel broke apart — but the banked credits are yours.'
        : 'The shift ended before the contract was filled.';
  return `
    <div class="panel">
      <div class="kicker">${title}</div>
      <h2>${game.endReason}</h2>
      <p>${sub}</p>
      <div class="stats">
        <div><span>Credits banked</span><b>${s.credits} cr</b></div>
        <div><span>Sites surveyed</span><b>${s.surveyed}</b></div>
        <div><span>Relics found</span><b>${s.relics}</b></div>
        <div><span>Time left</span><b>${fmtTime(s.timeLeft)}</b></div>
        <div><span>Cargo aboard</span><b>${s.cargoValue} cr</b></div>
      </div>
      <button class="cta" onclick="window.__startGame && window.__startGame()">FLY AGAIN ▸</button>
      <p class="tiny">or press Enter</p>
    </div>`;
}
