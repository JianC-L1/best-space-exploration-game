// main.js — Starfall Salvage: game loop, camera, world rendering, state
// machine (menu / playing / paused / won / lost) and screenshot presets.

import { buildWorld, oreInfo } from "./world.js";
import { WORLD_SEED } from "./rng.js";
import { createShip, resetShip, updateShip, keepShipInWorld, drawShip, repairShip, shipSpeed } from "./ship.js";
import {
  findMiningTarget, mineStep, cargoTotal, cargoValue, collideAsteroids,
  findSalvageTarget, salvageWreck, isDocked, nearStation, CARGO_MAX,
} from "./mining.js";
import {
  createEconomy, sellCargo, refuelAtStation, bankSalvage, hasWon, shiftOver,
  shiftSummary, WIN_CREDITS, SHIFT_SECONDS, HULL_REPAIR_PER_SECOND,
} from "./economy.js";
import { createHud, updateHud, logLine, clearLog, showToast, tickToast, showCard, hideCard, drawMinimap } from "./hud.js";
import { createInput, consumeClick } from "./input.js";
import {
  createAudio, playMineTick, playSell, playSalvage, playCrash, playDock,
  playWin, playLose, toggleMute,
} from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const menuEl = document.getElementById("menu");
const hudEl = document.getElementById("hud");
const launchBtn = document.getElementById("launch-btn");

const hud = createHud();
const input = createInput(canvas);
const audio = createAudio();

let world = buildWorld(WORLD_SEED);
let ship = createShip(world.station.x + 220, world.station.y + 120);
let economy = createEconomy();
let state = "menu"; // menu | playing | paused | won | lost
let camera = { x: ship.x, y: ship.y };
let beam = null; // {x1,y1,x2,y2,ore} laser drawn this frame
let miningTarget = null;
let docked = false;
let particles = [];
let elapsed = 0;
let scanTimer = 3; // seconds until the next scanner pulse
let scanPulse = 0; // 0..1 progress of the expanding scan ring
let demo = { autoMine: false };
let bestRun = loadBest();

function loadBest() {
  try {
    const raw = window.localStorage.getItem("starfall-salvage-best");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(summary) {
  try {
    if (!bestRun || summary.banked > bestRun.banked) {
      bestRun = summary;
      window.localStorage.setItem("starfall-salvage-best", JSON.stringify(summary));
    }
  } catch {
    // Storage may be unavailable on hosted pages; the game plays on.
  }
}

// ---------- rendering ----------

function drawBackground(time) {
  const grad = ctx.createRadialGradient(
    camera.x, camera.y, 100, camera.x, camera.y, 1400
  );
  grad.addColorStop(0, "#0a1226");
  grad.addColorStop(1, "#04060d");
  ctx.fillStyle = grad;
  ctx.fillRect(camera.x - 700, camera.y - 420, 1400, 840);

  for (const neb of world.nebulae) {
    const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = neb.alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const star of world.stars) {
    if (star.x < camera.x - 700 || star.x > camera.x + 700) continue;
    if (star.y < camera.y - 420 || star.y > camera.y + 420) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * star.twinkle + star.x);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? "#ffe9c4" : "#dfe9ff";
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanets(time) {
  for (const p of world.planets) {
    const g = ctx.createRadialGradient(
      p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1,
      p.x, p.y, p.radius
    );
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Terminator shadow on the far side.
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, Math.PI * 0.15, Math.PI * 1.15);
    ctx.fillStyle = "rgba(2,4,10,0.35)";
    ctx.fill();
    if (p.ring) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = "rgba(200,215,255,0.4)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.55, p.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "rgba(223,233,255,0.9)";
    ctx.font = "600 15px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 24);
  }
}

function drawStation(time) {
  const s = world.station;
  // Docking ring glow.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(time * 0.08);
  ctx.strokeStyle = "rgba(255,200,87,0.55)";
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.arc(0, 0, s.radius + 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.translate(s.x, s.y);
  // Spokes.
  ctx.strokeStyle = "#8fa3c7";
  ctx.lineWidth = 7;
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s.radius);
    ctx.stroke();
  }
  // Hub and ring.
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.fillStyle = "#1b2b4d";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffc857";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#c8d3e6";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#5fd6ff";
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffc857";
  ctx.font = "700 15px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HARBOURLIGHT STATION", s.x, s.y + s.radius + 52);
  ctx.fillStyle = "rgba(223,233,255,0.75)";
  ctx.font = "12px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(docked ? "DOCKED — SELLING & REFUELLING" : "DOCK SLOW TO SELL ORE", s.x, s.y + s.radius + 70);
}

function drawAsteroids(time) {
  for (const rock of world.asteroids) {
    if (rock.oreLeft <= 0) continue;
    const info = oreInfo(rock.ore);
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle + time * rock.spin * 0.12);
    // Ore glow halo for the valuable rocks.
    if (rock.ore !== "ferrite" || rock.kind === "shard") {
      const g = ctx.createRadialGradient(0, 0, rock.radius * 0.4, 0, 0, rock.radius * 1.5);
      g.addColorStop(0, info.glow + "44");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rock.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lumpy rock body.
    ctx.beginPath();
    const lobes = 9;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const wob = 1 + 0.16 * Math.sin(i * 2.7 + rock.id);
      const r = rock.radius * wob;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = rock.kind === "shard" ? "#3a2b52" : "#4a5266";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#6b768c";
    ctx.stroke();
    // Craters.
    ctx.fillStyle = "rgba(10,14,24,0.5)";
    for (const c of rock.craters) {
      ctx.beginPath();
      ctx.arc(c.dx * rock.radius, c.dy * rock.radius, c.r * rock.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ore veins.
    ctx.fillStyle = info.color;
    const veins = rock.ore === "ferrite" ? 2 : 4;
    for (let v = 0; v < veins; v++) {
      const a = (v / veins) * Math.PI * 2 + rock.id;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rock.radius * 0.45, Math.sin(a) * rock.radius * 0.45, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (rock.kind === "shard") {
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "700 11px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("STARFALL SHARD", 0, -rock.radius - 10);
    }
    ctx.restore();

    // Ore remaining pips above rich rocks when close.
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < 420 && rock.oreLeft > 0) {
      ctx.fillStyle = "rgba(223,233,255,0.85)";
      ctx.font = "11px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${info.name} · ${Math.ceil(rock.oreLeft)} left`, rock.x, rock.y - rock.radius - 8);
    }
  }
}

function drawWrecks(time) {
  for (const wreck of world.wrecks) {
    if (wreck.salvaged) continue;
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.rotate(wreck.angle);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "#5b6478";
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ff8fa3";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Blinking distress beacon.
    const blink = 0.5 + 0.5 * Math.sin(time * 3 + wreck.id);
    ctx.globalAlpha = blink;
    ctx.fillStyle = "#ff5d73";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ff8fa3";
    ctx.font = "600 12px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`DERELICT — ${wreck.name.toUpperCase()}`, wreck.x, wreck.y - 34);
    if (wreck.found) {
      ctx.fillStyle = "rgba(223,233,255,0.7)";
      ctx.font = "11px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("fly close and press E to salvage", wreck.x, wreck.y - 20);
    }
  }
}

function drawMarker() {
  if (scanPulse > 0) {
    ctx.save();
    ctx.globalAlpha = (1 - scanPulse) * 0.55;
    ctx.strokeStyle = "#5fd6ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 40 + scanPulse * 680, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (!input.marker) return;
  ctx.save();
  ctx.translate(input.marker.x, input.marker.y);
  ctx.strokeStyle = "#5fd6ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-22, 0); ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0); ctx.lineTo(22, 0);
  ctx.moveTo(0, -22); ctx.lineTo(0, -8);
  ctx.moveTo(0, 8); ctx.lineTo(0, 22);
  ctx.stroke();
  // Guide line from the ship.
  ctx.setLineDash([6, 8]);
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(ship.x - input.marker.x, ship.y - input.marker.y);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.restore();
}

function drawBeam(time) {
  if (!beam) return;
  const info = oreInfo(beam.ore);
  ctx.save();
  ctx.strokeStyle = info.glow;
  ctx.lineWidth = 3 + Math.sin(time * 30) * 0.8;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(beam.x1, beam.y1);
  ctx.lineTo(beam.x2, beam.y2);
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(beam.x1, beam.y1);
  ctx.lineTo(beam.x2, beam.y2);
  ctx.stroke();
  // Impact sparks.
  ctx.fillStyle = info.color;
  for (let i = 0; i < 3; i++) {
    const jx = beam.x2 + (Math.random() - 0.5) * 14;
    const jy = beam.y2 + (Math.random() - 0.5) * 14;
    ctx.fillRect(jx, jy, 2.5, 2.5);
  }
  ctx.restore();
}

function spawnSparks(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.4,
      color,
    });
  }
}

function drawParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

// ---------- state flow ----------

function startShift() {
  world = buildWorld(WORLD_SEED);
  ship = createShip(world.station.x + 220, world.station.y + 120);
  economy = createEconomy();
  particles = [];
  beam = null;
  miningTarget = null;
  docked = false;
  input.marker = null;
  clearLog(hud);
  hideCard(hud);
  menuEl.classList.add("hidden");
  hudEl.classList.remove("hidden");
  state = "playing";
  logLine(hud, "Shift started. Bank 500 cr at Harbourlight Station.", "fresh");
  logLine(hud, "Tip: Aurum pays 8 cr — follow the gold glint on the rocks.");
  if (bestRun) logLine(hud, `Best run so far: ${bestRun.banked} cr banked.`, "good");
}

function endShift(won) {
  state = won ? "won" : "lost";
  const summary = shiftSummary(economy);
  saveBest(summary);
  if (won) playWin(audio); else playLose(audio);
  const title = won ? "QUOTA MET — SHIFT COMPLETE" : "SHIFT OVER";
  const verdict = won
    ? `You banked <span class="big">${summary.banked} credits</span> with ${formatTimeLeft()} to spare. Harbourlight pays out, and the belt keeps its secrets for next time.`
    : `You banked <span class="big">${summary.banked} / ${WIN_CREDITS} credits</span> — short of quota. The ore is still out there.`;
  showCard(hud, `
    <h2>${title}</h2>
    <p>${verdict}</p>
    <p class="sub">Ore sold: ${summary.oreSold} units · Salvage: ${summary.salvage} cr · Fuel bought: ${summary.fuelSpent} cr</p>
    <p class="sub">Best run on this machine: ${bestRun ? bestRun.banked + " cr" : "—"}</p>
    <button id="again-btn" type="button">FLY AGAIN (R)</button>
  `);
  document.getElementById("again-btn").addEventListener("click", startShift);
}

function formatTimeLeft() {
  const s = Math.max(0, Math.ceil(economy.timeLeft));
  return Math.floor(s / 60) + "m " + (s % 60) + "s";
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    showCard(hud, `<h2>PAUSED</h2><p>Drift holds. The belt waits.</p><p class="sub">P to resume · R to restart the shift</p>`);
  } else if (state === "paused") {
    state = "playing";
    hideCard(hud);
  }
}

// ---------- screenshot presets ----------
// ?shot=1 title screen · ?shot=2 mining · ?shot=3 selling at the station ·
// ?shot=4 derelict discovery. Each is the live game in a staged state.

function applyShotPreset(n) {
  if (n === 1) {
    state = "menu";
    camera.x = world.station.x;
    camera.y = world.station.y;
    return;
  }
  startShift();
  if (n === 2) {
    const rich = world.asteroids.find((r) => r.ore === "aurum" && r.oreLeft >= 6);
    ship.x = rich.x - 90;
    ship.y = rich.y + 40;
    ship.angle = Math.atan2(rich.y - ship.y, rich.x - ship.x);
    economy.cargo.ferrite = 9;
    economy.cargo.aurum = 4;
    economy.timeLeft = 272;
    demo.autoMine = true;
    logLine(hud, "Mining Aurum — hold the beam steady.", "fresh");
    logLine(hud, "Sold 6 Ferrite for 18 cr at Harbourlight.", "good");
    logLine(hud, "Derelict MV Gullwing pinged on the scanner.");
  } else if (n === 3) {
    ship.x = world.station.x + 60;
    ship.y = world.station.y + 40;
    ship.vx = 0; ship.vy = 0;
    economy.banked = 412;
    economy.cargo.ferrite = 0;
    economy.cargo.aurum = 0;
    economy.cargo.voidcrystal = 0;
    economy.timeLeft = 143;
    economy.sold.ferrite = 34;
    economy.sold.aurum = 18;
    logLine(hud, "Sold 12 Aurum for 96 cr. Banked: 412 cr.", "good");
    logLine(hud, "Sold 20 Ferrite for 60 cr.", "good");
    logLine(hud, "Refuelled 40 units — 10 cr.", "");
    logLine(hud, "88 credits to quota. One more load will do it.", "fresh");
  } else if (n === 4) {
    const wreck = world.wrecks[1];
    ship.x = wreck.x - 110;
    ship.y = wreck.y + 60;
    ship.angle = Math.atan2(wreck.y - ship.y, wreck.x - ship.x);
    economy.banked = 381;
    economy.cargo.voidcrystal = 5;
    economy.timeLeft = 65;
    ship.hull = 62;
    input.marker = { x: world.asteroids.find((r) => r.kind === "shard").x, y: world.asteroids.find((r) => r.kind === "shard").y };
    logLine(hud, "Scanner: derelict KSS Lantern dead ahead.", "fresh");
    logLine(hud, "Starfall shard located — Void crystal, 20 cr a unit.", "good");
    logLine(hud, "Hull 62% — that last rock came out of nowhere.", "bad");
  }
}

// ---------- main loop ----------

let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (state === "menu") {
    // Slow drift over the belt behind the title screen.
    camera.x = world.station.x + Math.cos(elapsed * 0.05) * 420;
    camera.y = world.station.y + Math.sin(elapsed * 0.04) * 300;
  }

  if (state === "playing") {
    economy.timeLeft -= dt;

    const wantMine = input.mine || demo.autoMine;
    updateShip(ship, input, dt);
    keepShipInWorld(ship, world.width, world.height);

    // Camera follows the tug, clamped to the world.
    const vw = canvas.width;
    const vh = canvas.height;
    camera.x += (ship.x - camera.x) * Math.min(1, dt * 4);
    camera.y += (ship.y - camera.y) * Math.min(1, dt * 4);
    camera.x = Math.max(vw / 2, Math.min(world.width - vw / 2, camera.x));
    camera.y = Math.max(vh / 2, Math.min(world.height - vh / 2, camera.y));

    // Collisions.
    const impacts = collideAsteroids(ship, world.asteroids);
    for (const ev of impacts) {
      if (ev.kind === "crash") {
        playCrash(audio);
        spawnSparks(ship.x, ship.y, "#ff6b6b", 14, 160);
        logLine(hud, `Hull impact! -${ev.damage} hull.`, "bad");
        showToast(hud, `HULL -${ev.damage}`);
      }
    }

    // Scanner pulse: every few seconds the tug pings the belt. The ring
    // answers — a wreck inside its reach is logged as a contact.
    scanTimer -= dt;
    if (scanTimer <= 0) {
      scanTimer = 4;
      scanPulse = 0.001;
    }
    if (scanPulse > 0) {
      scanPulse = Math.min(1, scanPulse + dt / 1.4);
      if (scanPulse >= 1) scanPulse = 0;
    }
    for (const wreck of world.wrecks) {
      if (wreck.found || wreck.salvaged) continue;
      if (Math.hypot(wreck.x - ship.x, wreck.y - ship.y) < 720) {
        wreck.found = true;
        logLine(hud, `Scanner contact: derelict ${wreck.name} — salvageable.`, "fresh");
        showToast(hud, `CONTACT: ${wreck.name.toUpperCase()}`);
      }
    }

    // Mining.
    beam = null;
    miningTarget = null;
    if (wantMine) {
      const target = findMiningTarget(ship, world.asteroids);
      if (target) {
        miningTarget = target;
        const noseX = ship.x + Math.cos(ship.angle) * 20;
        const noseY = ship.y + Math.sin(ship.angle) * 20;
        beam = { x1: noseX, y1: noseY, x2: target.x, y2: target.y, ore: target.ore };
        const result = mineStep(ship, target, economy.cargo, dt);
        if (result?.kind === "mined") {
          playMineTick(audio);
          if (Math.random() < dt * 8) spawnSparks(target.x, target.y, oreInfo(target.ore).color, 2, 60);
          if (result.depleted) {
            logLine(hud, `Rock depleted — ${oreInfo(target.ore).name} vein worked out.`);
            showToast(hud, "VEIN DEPLETED");
          }
        } else if (result?.kind === "full") {
          showToast(hud, "CARGO FULL — DOCK TO SELL");
        }
      }
    }

    // Salvage.
    const wreck = findSalvageTarget(ship, world.wrecks);
    if (wreck && wantMine) {
      const amount = salvageWreck(wreck);
      bankSalvage(economy, amount);
      playSalvage(audio);
      spawnSparks(wreck.x, wreck.y, "#ffc857", 18, 120);
      logLine(hud, `Salvaged ${wreck.name}: +${amount} cr banked.`, "good");
      showToast(hud, `SALVAGE +${amount} CR`);
    } else if (wreck) {
      showToast(hud, `DERELICT ${wreck.name.toUpperCase()} — PRESS E TO SALVAGE`);
    }

    // Docking: sell and refuel.
    const wasDocked = docked;
    docked = isDocked(ship, world.station);
    if (docked) {
      if (!wasDocked) {
        playDock(audio);
        logLine(hud, "Docked at Harbourlight Station.");
      }
      const total = cargoTotal(economy.cargo);
      if (total >= 1) {
        const sale = sellCargo(economy);
        if (sale.total > 0) {
          playSell(audio);
          for (const line of sale.lines) {
            logLine(hud, `Sold ${line.units} ${oreInfo(line.ore).name} for ${line.price} cr.`, "good");
          }
          showToast(hud, `SOLD +${sale.total} CR`);
        }
      }
      const fuel = refuelAtStation(economy, ship, dt);
      if (fuel.bought > 0 && Math.random() < dt * 2) {
        logLine(hud, `Refuelling… ${Math.floor(ship.fuel)} fuel.`);
      }
      repairShip(ship, HULL_REPAIR_PER_SECOND * dt);
    }

    // End conditions.
    if (!ship.alive) {
      logLine(hud, "Hull destroyed. The tug is scrap.", "bad");
      endShift(false);
    } else if (hasWon(economy)) {
      logLine(hud, `Quota met — ${Math.floor(economy.banked)} credits banked!`, "good");
      endShift(true);
    } else if (shiftOver(economy)) {
      endShift(false);
    }

    updateHud(hud, economy, ship, cargoTotal(economy.cargo), CARGO_MAX);
    drawMinimap(hud, world, ship, input.marker);
    tickToast(hud, dt);
    consumeClick(input, (sx, sy) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: camera.x - canvas.width / 2 + sx * scaleX,
        y: camera.y - canvas.height / 2 + sy * scaleY,
      };
    });
  }

  // ---------- draw ----------
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2 - camera.x, canvas.height / 2 - camera.y);
  drawBackground(elapsed);
  drawPlanets(elapsed);
  drawStation(elapsed);
  drawWrecks(elapsed);
  drawAsteroids(elapsed);
  drawMarker();
  drawBeam(elapsed);
  if (state !== "menu") drawShip(ctx, ship, elapsed);
  drawParticles(dt);
  ctx.restore();
}

// ---------- wiring ----------

input.onPause = () => {
  if (state === "playing" || state === "paused") togglePause();
};
input.onRestart = () => {
  if (state !== "menu") startShift();
};
input.onMute = () => {
  const muted = toggleMute(audio);
  showToast(hud, muted ? "SOUND OFF" : "SOUND ON");
};
input.onLaunch = () => {
  if (state === "menu") startShift();
};
launchBtn.addEventListener("click", startShift);

// Boot: honour a screenshot preset (?shot=1..4), else show the menu.
const shotParam = new URLSearchParams(window.location.search).get("shot");
const shotNum = shotParam ? parseInt(shotParam, 10) : 0;
if (shotNum >= 1 && shotNum <= 4) {
  applyShotPreset(shotNum);
} else {
  menuEl.classList.remove("hidden");
  hudEl.classList.add("hidden");
}

requestAnimationFrame(frame);
