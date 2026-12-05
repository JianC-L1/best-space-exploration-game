// input.js — keyboard and mouse: thrust, steering, mining, pause and the
// click-to-mark nav marker. One object, read fresh every frame.

export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    mine: false,
    marker: null, // {x, y} world position, or null
    onPause: null,
    onRestart: null,
    onMute: null,
    onLaunch: null,
    onAnyKey: null,
  };

  const keyMap = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "thrust",
    KeyW: "thrust",
    ArrowDown: "brake",
    KeyS: "brake",
    KeyE: "mine",
  };

  window.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    const field = keyMap[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
    }
    if (event.code === "KeyP" || event.code === "Escape") input.onPause?.();
    if (event.code === "KeyR") input.onRestart?.();
    if (event.code === "KeyM") input.onMute?.();
    if (event.code === "Enter") input.onLaunch?.();
    input.onAnyKey?.(event.code);
  });

  window.addEventListener("keyup", (event) => {
    const field = keyMap[event.code];
    if (field) input[field] = false;
  });

  window.addEventListener("blur", () => {
    input.left = input.right = input.thrust = input.brake = input.mine = false;
  });

  // Click on the main view drops (or clears) a nav marker at that world
  // point. The game loop converts screen space through the camera.
  canvas.addEventListener("pointerdown", (event) => {
    input._click = { x: event.clientX, y: event.clientY };
  });

  return input;
}

// Turn a recorded canvas click into a world-space marker.
export function consumeClick(input, toWorld) {
  if (!input._click) return false;
  const world = toWorld(input._click.x, input._click.y);
  input._click = null;
  if (!world) return false;
  if (input.marker && Math.hypot(input.marker.x - world.x, input.marker.y - world.y) < 90) {
    input.marker = null; // click near the marker to clear it
  } else {
    input.marker = world;
  }
  return true;
}
