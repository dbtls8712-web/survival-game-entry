// Keyboard and mouse state. `pressed` holds keys struck since the last frame
// so the game can react to single presses (crafting, eating, dodging).
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    clicks: [], // { x, y } screen points, consumed once
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.clear();
  });

  function track(e) {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  }
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    input.clicks.push({ x: input.mouseX, y: input.mouseY, button: e.button });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// True once for a key struck since the last check.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Drain the click queue for this frame.
export function takeClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}
