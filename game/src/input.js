// input.js — keyboard state and mouse clicks, translated into game intents.
// main.js owns what the intents do; this file only listens and reports.

export const keysDown = new Set();

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function readMoveVector() {
  let x = 0, y = 0;
  if (keysDown.has('left')) x -= 1;
  if (keysDown.has('right')) x += 1;
  if (keysDown.has('up')) y -= 1;
  if (keysDown.has('down')) y += 1;
  if (x !== 0 && y !== 0) { const inv = Math.SQRT1_2; x *= inv; y *= inv; }
  return { x, y };
}

export function dashHeld() {
  return keysDown.has('dash');
}

// handlers: { onAction(name), onClickTile(canvasX, canvasY), onAnyGesture() }
export function attachInput(canvas, handlers) {
  window.addEventListener('keydown', (event) => {
    handlers.onAnyGesture();
    const move = MOVE_KEYS[event.code];
    if (move) { keysDown.add(move); event.preventDefault(); return; }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') {
      keysDown.add('dash'); event.preventDefault(); return;
    }
    if (event.repeat) return;
    const actions = {
      KeyF: 'flare', KeyP: 'pause', Escape: 'pause', KeyR: 'restart',
      KeyM: 'mute', KeyH: 'help', Enter: 'confirm', KeyE: 'confirm',
    };
    if (actions[event.code]) handlers.onAction(actions[event.code]);
  });
  window.addEventListener('keyup', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) keysDown.delete(move);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') keysDown.delete('dash');
  });
  window.addEventListener('blur', () => keysDown.clear());

  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyGesture();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onClickTile(x, y);
  });
}
