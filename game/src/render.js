// Canvas rendering for STARFALL SALVAGE: the starfield, the star, the
// planets and sites, the station, the ship with visible thrust and drift,
// the scan ring, the target line and the minimap. All art is drawn in code;
// the game ships no image files.

import { bodyPosition } from './world.js';
import { shipSpeed } from './ship.js';

/** Build the camera that follows the ship (lerped, so it glides). */
export function createCamera() {
  return { x: 0, y: 0, zoom: 0.5, tx: 0, ty: 0 };
}

/** Ease the camera toward the ship each frame. */
export function updateCamera(camera, ship, canvas, dt) {
  camera.tx = ship.x;
  camera.ty = ship.y;
  const k = 1 - Math.pow(0.0015, dt);
  camera.x += (camera.tx - camera.x) * k;
  camera.y += (camera.ty - camera.y) * k;
  camera.zoom = canvas.height / 1500;
}

/** Convert world coordinates to canvas CSS pixels. */
export function worldToScreen(camera, canvas, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + canvas.width / 2,
    y: (wy - camera.y) * camera.zoom + canvas.height / 2,
  };
}

/** Convert canvas CSS pixels back to world coordinates. */
export function screenToWorld(camera, canvas, sx, sy) {
  return {
    x: (sx - canvas.width / 2) / camera.zoom + camera.x,
    y: (sy - canvas.height / 2) / camera.zoom + camera.y,
  };
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** The whole world, from the camera's point of view. */
export function renderWorld(ctx, canvas, view) {
  const { world, ship, camera, timeSec, scan, target, surveying, hoverBody } = view;
  const W = canvas.width;
  const H = canvas.height;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#05070f');
  bg.addColorStop(1, '#0a0f22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Parallax starfield: three layers drift at different rates against the camera.
  for (const s of world.stars) {
    const par = 1 - s.layer * 0.22;
    const sx = ((s.x - camera.x * par) % 8400 + 8400) % 8400 - 4200;
    const sy = ((s.y - camera.y * par) % 8400 + 8400) % 8400 - 4200;
    const px = sx * camera.zoom + W / 2;
    const py = sy * camera.zoom + H / 2;
    if (px < -4 || px > W + 4 || py < -4 || py > H + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(timeSec * 1.7 + s.tw);
    ctx.globalAlpha = twinkle * (0.5 + s.layer * 0.25);
    circle(ctx, px, py, s.r, s.layer === 2 ? '#cfe4ff' : '#ffffff');
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => worldToScreen(camera, canvas, x, y);

  // The star, with a warm glow.
  {
    const p = toScreen(world.star.x, world.star.y);
    const r = world.star.r * camera.zoom;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
    circle(ctx, p.x, p.y, r, '#ffcf7d');
    circle(ctx, p.x, p.y, r * 0.72, '#ffb347');
    ctx.fillStyle = 'rgba(255, 236, 190, 0.9)';
    ctx.font = `600 ${Math.max(11, 13 * camera.zoom + 6)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('KESTREL', p.x, p.y + r + 18);
  }

  // Orbit guides: faint circles so the player reads the map's shape.
  ctx.save();
  ctx.setLineDash([2, 9]);
  for (const b of [...world.planets, ...world.asteroids, ...world.relics]) {
    const c = toScreen(0, 0);
    ctx.beginPath();
    ctx.arc(c.x, c.y, b.orbitR * camera.zoom, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Drifting hazard rocks.
  for (const rock of world.rocks) {
    const p = toScreen(rock.x, rock.y);
    const r = Math.max(1.5, rock.r * camera.zoom);
    if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#7d838d';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.5);
    ctx.lineTo(-r * 0.3, -r);
    ctx.lineTo(r, -r * 0.4);
    ctx.lineTo(r * 0.7, r * 0.7);
    ctx.lineTo(-r * 0.6, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Planets, asteroid sites and relic sites.
  for (const body of [...world.planets, ...world.asteroids, ...world.relics]) {
    drawBody(ctx, canvas, camera, body, timeSec, body === target, body === hoverBody, body.surveyed);
  }

  // The depot station: a ring with spokes and a beacon.
  {
    const p = toScreen(world.station.x, world.station.y);
    const r = Math.max(10, world.station.r * camera.zoom);
    ring(ctx, p.x, p.y, r, '#8fd8ff', 2.5);
    ring(ctx, p.x, p.y, r * 0.55, '#8fd8ff', 1.5);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(timeSec * 0.25);
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.lineTo(0, r);
      ctx.stroke();
    }
    ctx.restore();
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * 3);
    circle(ctx, p.x, p.y, 3 + pulse, '#bfeaff');
    ctx.fillStyle = '#bfeaff';
    ctx.font = `600 ${Math.max(11, 12)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('HAVEN RING — DEPOT', p.x, p.y + r + 18);
  }

  // Scan ping: an expanding ring that answers with what it found.
  if (scan) {
    const p = toScreen(scan.x, scan.y);
    const rr = scan.r * camera.zoom;
    ctx.globalAlpha = Math.max(0, scan.alpha);
    ring(ctx, p.x, p.y, rr, '#9dff6e', 2);
    ring(ctx, p.x, p.y, rr * 0.85, 'rgba(157, 255, 110, 0.5)', 1);
    ctx.globalAlpha = 1;
  }

  // Navigation target: a dashed line from the ship and a distance readout.
  if (target) {
    const tp = bodyPosition(target, timeSec);
    const a = toScreen(ship.x, ship.y);
    const b = toScreen(tp.x, tp.y);
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
    const dist = Math.round(Math.hypot(tp.x - ship.x, tp.y - ship.y));
    ctx.fillStyle = '#ffdc78';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${target.name} — ${dist}u`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 10);
  }

  // The ship: a dart silhouette, thrust flame, and a drift vector.
  drawShip(ctx, canvas, camera, ship, timeSec);

  // Survey progress: a ring closing in on the site being surveyed.
  if (surveying) {
    const bp = bodyPosition(surveying.body, timeSec);
    const p = toScreen(bp.x, bp.y);
    const r = (surveying.body.radius + 26) * camera.zoom;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + surveying.progress * Math.PI * 2);
    ctx.strokeStyle = '#9dff6e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#c8ff9e';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SURVEYING…', p.x, p.y - r - 8);
  }
}

/** One planet, asteroid site or relic site, with its label and survey state. */
function drawBody(ctx, canvas, camera, body, timeSec, isTarget, isHover, surveyed) {
  const p0 = bodyPosition(body, timeSec);
  const p = worldToScreen(camera, canvas, p0.x, p0.y);
  const r = Math.max(6, body.radius * camera.zoom);
  const W = canvas.width;
  const H = canvas.height;
  if (p.x < -r - 90 || p.x > W + r + 90 || p.y < -r - 90 || p.y > H + r + 90) return;

  if (body.kind === 'planet') {
    // Atmosphere glow, then the disc, then seeded surface detail.
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
    glow.addColorStop(0, body.color + '44');
    glow.addColorStop(1, body.color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - r * 1.7, p.y - r * 1.7, r * 3.4, r * 3.4);
    circle(ctx, p.x, p.y, r, body.color);
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    for (const d of body.detail) {
      const dx = p.x + Math.cos(d.a) * d.d * r;
      const dy = p.y + Math.sin(d.a) * d.d * r;
      circle(ctx, dx, dy, Math.max(1, d.r * r), 'rgba(0, 0, 0, 0.22)');
    }
    // Terminator: the night side, so the planet reads as a sphere.
    ctx.fillStyle = 'rgba(2, 4, 12, 0.28)';
    ctx.beginPath();
    ctx.arc(p.x + r * 0.35, p.y + r * 0.2, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ring(ctx, p.x, p.y, r, 'rgba(255, 255, 255, 0.25)', 1);
  } else if (body.kind === 'asteroid') {
    // A cluster of rocks.
    for (const d of body.detail) {
      const dx = p.x + Math.cos(d.a) * d.d * r;
      const dy = p.y + Math.sin(d.a) * d.d * r;
      circle(ctx, dx, dy, Math.max(1.5, d.r * r), '#8b939e');
    }
    ring(ctx, p.x, p.y, r, 'rgba(155, 163, 173, 0.5)', 1);
  } else {
    // A relic site: a diamond marker that pulses, so it reads as special.
    const pulse = 0.7 + 0.3 * Math.sin(timeSec * 2.4);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#e8b6ff';
    const s = r * 0.8;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    ctx.globalAlpha = 1;
    ring(ctx, p.x, p.y, r * (1 + 0.12 * Math.sin(timeSec * 2.4)), '#e8b6ff', 1.5);
  }

  // Surveyed sites go dim with a check; the target/hover gets a bracket.
  if (surveyed) {
    ctx.fillStyle = 'rgba(180, 255, 170, 0.9)';
    ctx.font = '700 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓', p.x + r + 8, p.y - r - 4);
  }
  if (isTarget || isHover) {
    const b = r + 8;
    ctx.strokeStyle = isTarget ? '#ffdc78' : 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - b, p.y - b + 8);
    ctx.lineTo(p.x - b, p.y - b);
    ctx.lineTo(p.x - b + 8, p.y - b);
    ctx.moveTo(p.x + b - 8, p.y - b);
    ctx.lineTo(p.x + b, p.y - b);
    ctx.lineTo(p.x + b, p.y - b + 8);
    ctx.moveTo(p.x + b, p.y + b - 8);
    ctx.lineTo(p.x + b, p.y + b);
    ctx.lineTo(p.x + b - 8, p.y + b);
    ctx.moveTo(p.x - b + 8, p.y + b);
    ctx.lineTo(p.x - b, p.y + b);
    ctx.lineTo(p.x - b, p.y + b - 8);
    ctx.stroke();
  }

  // Label: name, and what it holds (or that it is spent).
  const res = surveyed ? 'surveyed' : bodyLabel(body);
  ctx.fillStyle = surveyed ? 'rgba(200, 220, 255, 0.55)' : '#dfe8ff';
  ctx.font = `600 ${Math.max(11, 12)}px ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(body.name.toUpperCase(), p.x, p.y + r + 16);
  ctx.fillStyle = surveyed ? 'rgba(200, 220, 255, 0.4)' : '#9fb4d8';
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText(res, p.x, p.y + r + 30);
}

function bodyLabel(body) {
  if (body.resource === 'RELIC') return 'relic — upgrade';
  return `${body.resource.toLowerCase()} ×${body.amount}`;
}

/** The ship, its flame, and the drift vector that makes motion readable. */
function drawShip(ctx, canvas, camera, ship, timeSec) {
  const p = worldToScreen(camera, canvas, ship.x, ship.y);
  const size = 15;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Thrust flame: it flickers, so thrust is visible.
  if (ship.thrusting) {
    const flick = 0.75 + 0.25 * Math.sin(timeSec * 42);
    const flame = ctx.createLinearGradient(0, size * 0.6, 0, size * (1.6 + flick * 0.7));
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-size * 0.32, size * 0.55);
    ctx.lineTo(0, size * (1.6 + flick * 0.7));
    ctx.lineTo(size * 0.32, size * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a dart with a cockpit dot and wing stripes.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.62, size * 0.75);
  ctx.lineTo(0, size * 0.38);
  ctx.lineTo(-size * 0.62, size * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  circle(ctx, 0, -size * 0.28, size * 0.2, '#2b6cb0');
  ctx.strokeStyle = '#ff9d4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, size * 0.55);
  ctx.lineTo(size * 0.45, size * 0.55);
  ctx.stroke();
  ctx.restore();

  // Drift vector: a short line along the velocity, so drift reads at a glance.
  const speed = shipSpeed(ship);
  if (speed > 12) {
    const vx = (ship.vx / speed) * Math.min(46, speed * 0.16);
    const vy = (ship.vy / speed) * Math.min(46, speed * 0.16);
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + vx, p.y + vy);
    ctx.stroke();
  }
}

/** The minimap: the whole system, the ship, and the sites, in one glance. */
export function renderMinimap(ctx, canvas, view) {
  const { world, ship, timeSec, target } = view;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.85)';
  ctx.fillRect(0, 0, W, H);
  const scale = Math.min(W, H) / (2 * 3900);
  const cx = W / 2;
  const cy = H / 2;
  const px = (x) => cx + x * scale;
  const py = (y) => cy + y * scale;

  // Orbits.
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.18)';
  ctx.lineWidth = 1;
  for (const b of [...world.planets, ...world.asteroids, ...world.relics]) {
    ctx.beginPath();
    ctx.arc(cx, cy, b.orbitR * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Star and station.
  circle(ctx, px(0), py(0), 4, '#ffb347');
  circle(ctx, px(world.station.x), py(world.station.y), 3, '#8fd8ff');
  // Bodies: surveyed ones dim, relics purple.
  for (const b of [...world.planets, ...world.asteroids, ...world.relics]) {
    const p = bodyPosition(b, timeSec);
    const color = b.kind === 'relic' ? '#e8b6ff' : b.surveyed ? 'rgba(160, 180, 210, 0.45)' : '#d08a4e';
    circle(ctx, px(p.x), py(p.y), b.kind === 'relic' ? 3.5 : 2.5, color);
    if (b === target) {
      ring(ctx, px(p.x), py(p.y), 6, '#ffdc78', 1.5);
    }
  }
  // The ship: a white triangle, always on top.
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y));
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(3.5, 4);
  ctx.lineTo(-3.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
