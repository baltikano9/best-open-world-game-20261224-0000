// Keyboard and mouse input, flattened into one controls snapshot per frame. Presses are edge-triggered.

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const BLOCKED_DEFAULTS = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** A controls object with nothing pressed: also what scripted shot scenes build on. */
export function emptyControls() {
  return {
    moveX: 0, moveY: 0, sprint: false, interactHeld: false, interactPressed: false, mapPressed: false, pausePressed: false,
    mutePressed: false, restartPressed: false, startPressed: false, clickPressed: false, anyPressed: false,
  };
}

export function createInput(canvas, onGesture) {
  const held = new Set();
  const pressed = new Set();
  let clicked = false;

  window.addEventListener('keydown', (event) => {
    if (BLOCKED_DEFAULTS.has(event.code)) event.preventDefault();
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
    onGesture();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', () => {
    clicked = true;
    onGesture();
  });

  const wasPressed = (...codes) => codes.some((code) => pressed.has(code));
  const isHeld = (...codes) => codes.some((code) => held.has(code));

  return {
    /** Snapshot for this frame; clears the edge-triggered flags. */
    read() {
      const controls = emptyControls();
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          controls.moveX += dir[0];
          controls.moveY += dir[1];
        }
      }
      controls.moveX = Math.max(-1, Math.min(1, controls.moveX));
      controls.moveY = Math.max(-1, Math.min(1, controls.moveY));
      controls.sprint = isHeld('ShiftLeft', 'ShiftRight');
      controls.interactHeld = isHeld('KeyE', 'Space');
      controls.interactPressed = wasPressed('KeyE', 'Space');
      controls.mapPressed = wasPressed('KeyM', 'Tab');
      controls.pausePressed = wasPressed('KeyP', 'Escape');
      controls.mutePressed = wasPressed('KeyN');
      controls.restartPressed = wasPressed('KeyR');
      controls.startPressed = wasPressed('Enter');
      controls.clickPressed = clicked;
      controls.anyPressed = pressed.size > 0 || clicked;
      pressed.clear();
      clicked = false;
      return controls;
    },
  };
}
