// Keyboard and mouse input for STARFALL SALVAGE.
// Keys are read by code ('KeyW', 'ArrowUp', ...); the mouse picks a navigation
// target by clicking a body. One-shot actions (scan, survey, pause) are
// exposed as edge-triggered "pressed" flags the game consumes each frame.

const KEYMAP = {
  thrust: ['KeyW', 'ArrowUp'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  scan: ['Space'],
  survey: ['KeyE'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  mute: ['KeyM'],
  tow: ['KeyT'],
  start: ['Enter'],
};

/** Attach listeners to the window and the canvas; returns the input state. */
export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const state = {
    down,
    pressed,
    mouse: { x: 0, y: 0, inside: false },
    clicked: null, // {x, y} in canvas CSS pixels, consumed by the game
    onFirstGesture: null, // called once, on the first key/click (unlocks audio)
    _gestured: false,
  };

  function gesture() {
    if (!state._gestured) {
      state._gestured = true;
      if (state.onFirstGesture) state.onFirstGesture();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    down.add(e.code);
    pressed.add(e.code);
    gesture();
    // Space scrolls the page by default; the game owns it.
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
  });
  window.addEventListener('blur', () => {
    down.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
    state.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    state.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.clicked = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    gesture();
  });

  return state;
}

/** True while any of the action's keys is held. */
export function actionHeld(input, action) {
  return KEYMAP[action].some((code) => input.down.has(code));
}

/** True once, on the frame the key went down; consumed by the caller. */
export function actionPressed(input, action) {
  const hit = KEYMAP[action].some((code) => input.pressed.has(code));
  if (hit) {
    for (const code of KEYMAP[action]) input.pressed.delete(code);
  }
  return hit;
}

/** Clear one-shot flags at the end of a frame (keys still held stay held). */
export function endFrame(input) {
  input.pressed.clear();
  input.clicked = null;
}
