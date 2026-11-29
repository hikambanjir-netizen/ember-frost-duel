// Keyboard input for two players sharing one keyboard, plus the menu keys.
// Keys are read as `code` so the layout does not matter; arrows and space are kept
// from scrolling the page. A held key repeats its press only on the first down event.

const P1_KEYS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'jab',
  KeyG: 'heavy',
  KeyH: 'special',
};

const P2_KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  KeyK: 'jab',
  KeyL: 'heavy',
  Semicolon: 'special',
};

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
}

export function makeInput() {
  return {
    players: [emptyInput(), emptyInput()],
    pressed: new Set(), // codes pressed since the last frame was consumed
    anyKey: false,
    enter: false,
    pause: false,
    help: false,
    mute: false,
    restart: false,
  };
}

/** Attach the listeners; call once at boot. */
export function attachInput(input) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    input.anyKey = true;
    input.pressed.add(event.code);
    const p1 = P1_KEYS[event.code];
    if (p1) input.players[0][p1] = true;
    const p2 = P2_KEYS[event.code];
    if (p2) input.players[1][p2] = true;
    if (event.code === 'Enter' || event.code === 'NumpadEnter') input.enter = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pause = true;
    if (event.code === 'KeyI') input.help = true;
    if (event.code === 'KeyM') input.mute = true;
    if (event.code === 'KeyR') input.restart = true;
  });
  window.addEventListener('keyup', (event) => {
    const p1 = P1_KEYS[event.code];
    if (p1) input.players[0][p1] = false;
    const p2 = P2_KEYS[event.code];
    if (p2) input.players[1][p2] = false;
  });
  window.addEventListener('blur', () => {
    input.players = [emptyInput(), emptyInput()];
  });
}

/**
 * The per-frame snapshot the world steps with. Attack keys are edge-triggered: a press
 * is consumed here and cleared, so holding F does not machine-gun jabs.
 */
export function snapshotInput(input) {
  const snap = [
    { ...input.players[0], jump: false, jab: false, heavy: false, special: false },
    { ...input.players[1], jump: false, jab: false, heavy: false, special: false },
  ];
  for (let i = 0; i < 2; i += 1) {
    if (input.players[i].jump) snap[i].jump = true;
    if (input.players[i].jab) snap[i].jab = true;
    if (input.players[i].heavy) snap[i].heavy = true;
    if (input.players[i].special) snap[i].special = true;
  }
  // Edge-triggered keys clear after one frame, whether or not the world used them.
  for (let i = 0; i < 2; i += 1) {
    input.players[i].jump = false;
    input.players[i].jab = false;
    input.players[i].heavy = false;
    input.players[i].special = false;
  }
  return snap;
}

/** Consume the one-shot menu flags after the main loop has read them. */
export function clearMenuFlags(input) {
  input.enter = false;
  input.pause = false;
  input.help = false;
  input.mute = false;
  input.restart = false;
  input.anyKey = false;
  input.pressed.clear();
}
