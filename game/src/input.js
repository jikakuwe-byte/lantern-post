// Keyboard and pointer stick. Direct pitch (up climbs) with the
// controls labelled on the title screen; one-shot presses are queued
// as bit flags so a tap between frames is never lost or doubled.

export const PRESS = {
  drop: 1, camera: 2, pause: 4, confirm: 8, one: 16, two: 32,
  three: 64, mute: 128, four: 256, five: 512, help: 1024, erase: 2048,
};

export function makeInput(canvas) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttleDelta: 0, pressed: 0, pointer: null };

  const pressMap = {
    Space: PRESS.drop, KeyF: PRESS.drop, KeyC: PRESS.camera, KeyP: PRESS.pause,
    Escape: PRESS.pause, KeyH: PRESS.help,
    Enter: PRESS.confirm, Digit1: PRESS.one, Digit2: PRESS.two,
    Digit3: PRESS.three, Digit4: PRESS.four, Digit5: PRESS.five,
    KeyM: PRESS.mute, KeyX: PRESS.erase,
  };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat && pressMap[e.code]) input.pressed |= pressMap[e.code];
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); input.pointer = null; });

  canvas.addEventListener('pointerdown', (e) => {
    input.pointer = { x: e.clientX, y: e.clientY };
    input.pressed |= PRESS.confirm;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (input.pointer) { input.pointer.x = e.clientX; input.pointer.y = e.clientY; }
  });
  addEventListener('pointerup', () => { input.pointer = null; });
  canvas.addEventListener('wheel', (e) => {
    input.throttleDelta += e.deltaY < 0 ? 0.5 : -0.5;
  }, { passive: true });

  input.poll = function poll() {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    input.roll = (right ? 1 : 0) - (left ? 1 : 0);
    if (keys.has('KeyE') || keys.has('ShiftLeft')) input.throttleDelta += 1;
    if (keys.has('KeyQ') || keys.has('ControlLeft')) input.throttleDelta -= 1;
    if (input.pointer) {
      // Held pointer is a stick: offset from centre is pitch and roll.
      const nx = (input.pointer.x / innerWidth - 0.5) * 2;
      const ny = (input.pointer.y / innerHeight - 0.5) * 2;
      input.roll = Math.max(-1, Math.min(1, nx * 1.6));
      input.pitch = Math.max(-1, Math.min(1, -ny * 1.6));
    }
    const frame = {
      pitch: input.pitch, roll: input.roll,
      throttleDelta: Math.max(-1.4, Math.min(1.4, input.throttleDelta)),
      pressed: input.pressed,
    };
    input.throttleDelta = 0;
    input.pressed = 0;
    return frame;
  };
  return input;
}
