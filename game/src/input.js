// input.js — keyboard and mouse state, nothing else.
// The game reads plain flags from here; this module never decides
// what a key means, it only records that it is down.

export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
export let anyGesture = false; // true once the player has pressed anything

// Edge presses: a quick tap must never fall between two frames. Every
// non-repeat keydown lands here once; the game consumes it with
// takePressed(), so a press is never missed and never double-fires.
const pressed = new Set();

/** True once per physical press; consumes the press. */
export function takePressed(name) {
  if (!pressed.has(name)) return false;
  pressed.delete(name);
  return true;
}

const KEY_ALIASES = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'shoot',
  KeyK: 'shoot',
  KeyX: 'pass',
  KeyJ: 'pass',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Enter: 'start',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function isDown(name) {
  return keys.has(name);
}

/** -1, 0 or +1 for the horizontal movement axis. */
export function moveX() {
  return (isDown('right') ? 1 : 0) - (isDown('left') ? 1 : 0);
}

/** -1, 0 or +1 for the vertical movement axis. */
export function moveY() {
  return (isDown('down') ? 1 : 0) - (isDown('up') ? 1 : 0);
}

/** The bend direction the player is holding while a shot flies: -1, 0, +1. */
export function bendDir() {
  return moveX();
}

export function installInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const name = KEY_ALIASES[e.code];
    if (name) {
      keys.add(name);
      if (!e.repeat) pressed.add(name);
      anyGesture = true;
      if (name === 'shoot' || name === 'up' || name === 'down') e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEY_ALIASES[e.code];
    if (name) keys.delete(name);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    anyGesture = true;
  });
}

/** Consume the click flag once per frame so a click fires a single action. */
export function takeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}
