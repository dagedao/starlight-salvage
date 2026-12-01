// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (start
// or restart, pause, fire) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse steers the aim: the
// ship's bolts fly toward the pointer, and holding the button keeps firing.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let firing = false;
  let mouseDown = false;
  let actions = 0;
  /** The pointer in playfield coordinates; the game converts it with this setter. */
  let aimX = 0;
  let aimY = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (FIRE.has(event.code)) {
      if (!event.repeat) firing = true;
      actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (FIRE.has(event.code)) firing = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    firing = false;
    mouseDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    aimX = event.clientX;
    aimY = event.clientY;
  });
  target.addEventListener('pointerdown', (event) => {
    mouseDown = true;
    aimX = event.clientX;
    aimY = event.clientY;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  target.addEventListener('pointerup', () => {
    mouseDown = false;
  });
  target.addEventListener('pointerleave', () => {
    mouseDown = false;
  });

  return {
    /** The steering vector: each component -1, 0 or 1, normalised by the caller. */
    steer() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** True while Space or the pointer button is held. */
    isFiring() {
      return firing || mouseDown;
    },
    /** The pointer's last position in window pixels; the game maps it into the field. */
    aim() {
      return { x: aimX, y: aimY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
