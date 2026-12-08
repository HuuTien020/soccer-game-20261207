// input.js — keyboard + mouse for Harbour Cup 5s.
// WASD move, mouse aims, left-click pass (hold to charge), right-click / Space
// shoot (hold to charge, Shift = lob), Shift sprint, Q switch, E tackle, R restart.
// Right-click never opens the browser menu: the context menu is prevented.
// The snapshot shape is plain data, so world.js stays DOM-free and testable.

export function createInputState() {
  return {
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      sprint: false,
      shoot: false,
      tackle: false,
      switch: false,
      restart: false,
    },
    mouse: { x: 640, y: 358, down: false, button: 0 },
    // One-frame actions, consumed by the world step and then cleared.
    actions: [],
    // Charge timers (seconds held) for the pass / shot being wound up.
    passCharge: 0,
    shootCharge: 0,
    chargingPass: false,
    chargingShoot: false,
  };
}

const KEY_MAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Space: 'shoot',
  KeyE: 'tackle',
  KeyQ: 'switch',
  KeyR: 'restart',
};

// Binds listeners on the canvas + window. Returns an unbind function.
export function bindInput(canvas, input) {
  function onKeyDown(event) {
    const key = KEY_MAP[event.code];
    if (!key) return;
    if (event.code === 'Space') event.preventDefault();
    if (key === 'switch' && !input.keys.switch) {
      input.actions.push({ type: 'switch' });
    }
    if (key === 'tackle' && !input.keys.tackle) {
      input.actions.push({ type: 'tackle' });
    }
    if (key === 'restart' && !input.keys.restart) {
      input.actions.push({ type: 'restart' });
    }
    if (key === 'shoot' && !input.keys.shoot) {
      input.chargingShoot = true;
      input.shootCharge = 0;
    }
    input.keys[key] = true;
  }

  function onKeyUp(event) {
    const key = KEY_MAP[event.code];
    if (!key) return;
    input.keys[key] = false;
    if (key === 'shoot' && input.chargingShoot) {
      input.chargingShoot = false;
      input.actions.push({ type: 'shoot', holdSeconds: input.shootCharge, lob: input.keys.sprint });
      input.shootCharge = 0;
    }
  }

  function canvasPosition(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onMouseMove(event) {
    const pos = canvasPosition(event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
  }

  function onMouseDown(event) {
    const pos = canvasPosition(event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    if (event.button === 0 && !input.chargingPass) {
      input.chargingPass = true;
      input.passCharge = 0;
      input.mouse.button = 0;
    }
    if (event.button === 2 && !input.chargingShoot) {
      input.chargingShoot = true;
      input.shootCharge = 0;
      input.mouse.button = 2;
    }
  }

  function onMouseUp(event) {
    if (event.button === 0 && input.chargingPass) {
      input.chargingPass = false;
      input.actions.push({ type: 'pass', holdSeconds: input.passCharge });
      input.passCharge = 0;
    }
    if (event.button === 2 && input.chargingShoot) {
      input.chargingShoot = false;
      input.actions.push({ type: 'shoot', holdSeconds: input.shootCharge, lob: input.keys.sprint });
      input.shootCharge = 0;
    }
  }

  function onContextMenu(event) {
    // Right-click shoots; it must never open the browser menu.
    event.preventDefault();
  }

  function onBlur() {
    for (const key of Object.keys(input.keys)) input.keys[key] = false;
    input.chargingPass = false;
    input.chargingShoot = false;
    input.passCharge = 0;
    input.shootCharge = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return function unbindInput() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
  };
}

// Advances the charge timers; called once per frame with the frame dt.
export function tickInputCharges(input, dt) {
  if (input.chargingPass) input.passCharge = Math.min(1.2, input.passCharge + dt);
  if (input.chargingShoot) input.shootCharge = Math.min(1.2, input.shootCharge + dt);
}

// Clears the consumed one-frame actions after the world step.
export function clearInputActions(input) {
  input.actions.length = 0;
}

// A synthetic input snapshot for headless tests and autoplay.
export function testInputState(overrides = {}) {
  const input = createInputState();
  Object.assign(input.keys, overrides.keys || {});
  Object.assign(input.mouse, overrides.mouse || {});
  input.actions = overrides.actions ? [...overrides.actions] : [];
  return input;
}
