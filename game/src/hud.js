// hud.js — the cockpit readouts: top bar, sector minimap, salvage log,
// toasts and the end-of-shift card. All DOM, so the canvas stays pure game.

import { formatClock, WIN_CREDITS } from "./economy.js";
import { oreInfo } from "./world.js";

const LOG_MAX = 6;

export function createHud() {
  return {
    credits: document.getElementById("hud-credits"),
    cargo: document.getElementById("hud-cargo"),
    fuel: document.getElementById("hud-fuel"),
    fuelBar: document.getElementById("fuel-bar"),
    hull: document.getElementById("hud-hull"),
    hullBar: document.getElementById("hull-bar"),
    time: document.getElementById("hud-time"),
    objective: document.getElementById("objective"),
    log: document.getElementById("log"),
    toast: document.getElementById("toast"),
    card: document.getElementById("center-card"),
    minimap: document.getElementById("minimap"),
    entries: [],
    toastTimer: 0,
  };
}

function setWarn(el, value, low, critical) {
  el.classList.toggle("danger", value <= critical);
  el.classList.toggle("warn", value > critical && value <= low);
}

export function updateHud(hud, economy, ship, cargoTotal, cargoMax) {
  hud.credits.textContent = Math.floor(economy.banked) + " cr";
  hud.credits.classList.toggle("warn", economy.banked < WIN_CREDITS);
  hud.cargo.textContent = Math.floor(cargoTotal) + " / " + cargoMax;
  hud.cargo.classList.toggle("warn", cargoTotal >= cargoMax - 2);
  hud.fuel.textContent = Math.floor(ship.fuel);
  hud.fuelBar.style.width = Math.max(0, ship.fuel) + "%";
  setWarn(hud.fuel, ship.fuel, 30, 12);
  hud.hull.textContent = Math.floor(ship.hull);
  hud.hullBar.style.width = Math.max(0, ship.hull) + "%";
  hud.hullBar.style.background = ship.hull > 50 ? "#7dff9e" : ship.hull > 25 ? "#ffc857" : "#ff6b6b";
  setWarn(hud.hull, ship.hull, 40, 20);
  hud.time.textContent = formatClock(economy.timeLeft);
  setWarn(hud.time, economy.timeLeft, 90, 30);
  hud.objective.textContent =
    "BANK " + WIN_CREDITS + " CREDITS — " + Math.floor(economy.banked) + " / " + WIN_CREDITS;
}

export function logLine(hud, text, tone = "") {
  hud.entries.push({ text, tone });
  if (hud.entries.length > LOG_MAX) hud.entries.shift();
  hud.log.innerHTML = hud.entries
    .map((e) => `<div class="log-line ${e.tone}">${escapeHtml(e.text)}</div>`)
    .join("");
}

export function clearLog(hud) {
  hud.entries = [];
  hud.log.innerHTML = "";
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function showToast(hud, text) {
  hud.toast.textContent = text;
  hud.toast.classList.add("show");
  hud.toastTimer = 2.2;
}

export function tickToast(hud, dt) {
  if (hud.toastTimer <= 0) return;
  hud.toastTimer -= dt;
  if (hud.toastTimer <= 0) hud.toast.classList.remove("show");
}

export function showCard(hud, html) {
  hud.card.innerHTML = html;
  hud.card.classList.remove("hidden");
}

export function hideCard(hud) {
  hud.card.classList.add("hidden");
  hud.card.innerHTML = "";
}

// Draw the sector minimap: station, planets, rocks, wrecks, the tug and
// the nav marker, all in one glance.
export function drawMinimap(hud, world, ship, marker) {
  const ctx = hud.minimap.getContext("2d");
  const w = hud.minimap.width;
  const h = hud.minimap.height;
  const scale = w / world.width;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(6, 12, 26, 0.9)";
  ctx.fillRect(0, 0, w, h);

  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(p.x * scale, p.y * scale, Math.max(3, p.radius * scale), 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.8;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const rock of world.asteroids) {
    if (rock.oreLeft <= 0) continue;
    ctx.fillStyle = oreInfo(rock.ore).color;
    ctx.globalAlpha = rock.kind === "shard" ? 1 : 0.55;
    const r = Math.max(1.2, rock.radius * scale * 0.9);
    ctx.fillRect(rock.x * scale - r / 2, rock.y * scale - r / 2, r, r);
    ctx.globalAlpha = 1;
  }
  for (const wreck of world.wrecks) {
    if (wreck.salvaged) continue;
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.arc(wreck.x * scale, wreck.y * scale, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Station ring.
  ctx.beginPath();
  ctx.arc(world.station.x * scale, world.station.y * scale, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffc857";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 200, 87, 0.6)";
  ctx.beginPath();
  ctx.arc(world.station.x * scale, world.station.y * scale, 8, 0, Math.PI * 2);
  ctx.stroke();

  if (marker) {
    ctx.strokeStyle = "#5fd6ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(marker.x * scale, marker.y * scale, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(marker.x * scale - 8, marker.y * scale);
    ctx.lineTo(marker.x * scale + 8, marker.y * scale);
    ctx.moveTo(marker.x * scale, marker.y * scale - 8);
    ctx.lineTo(marker.x * scale, marker.y * scale + 8);
    ctx.stroke();
  }

  // The tug.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ship.x * scale, ship.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.arc(ship.x * scale, ship.y * scale, 6, 0, Math.PI * 2);
  ctx.stroke();
}
