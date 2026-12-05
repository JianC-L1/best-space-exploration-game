// STARFALL SALVAGE — bootstrap and game loop.
// Reads ?shot=start|play|discovery|end for the maker's screenshots, sizes the
// canvas to the window, and runs the loop.

import { createGame, updateGame, renderGame, startGame } from './game.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game-canvas');
const minimap = document.getElementById('minimap');
const game = createGame(canvas, minimap);

// Let the overlay buttons start a run (and the console, for debugging).
window.__startGame = () => {
  if (game.state === 'title') startGame(game);
  else location.reload();
};

/** Size the canvas to the window; the renderer draws in these pixels. */
function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

// Screenshot states come from the URL: ?shot=play (seed is fixed by the
// world itself; the parameter is accepted for the kit's shots.json).
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
}

// The loop: fixed-dt updates, render every frame. dt is clamped so a tab
// coming back from the background does not jump the ship across the map.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  updateGame(game, dt);
  renderGame(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
