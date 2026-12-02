// Keyboard and mouse. Held keys sail the skiff. Space starts a voyage, restarts after
// a wreck, and — once the boat is under way — spends the spark burst. The pointer
// starts a voyage on press and, with no key held, sails toward the cursor.

import { FIELD } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let spark = false;
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };

  const CONFIRM = 1;
  const PAUSE = 2;

  function fieldPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || FIELD.width;
    const height = rect.height || FIELD.height;
    pointer.x = ((event.clientX - rect.left) / width) * FIELD.width;
    pointer.y = ((event.clientY - rect.top) / height) * FIELD.height;
    pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= FIELD.width && pointer.y <= FIELD.height;
  }

  function watchKey(event, down) {
    const code = event.code;
    const sailing = code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown'
      || code === 'KeyA' || code === 'KeyD' || code === 'KeyW' || code === 'KeyS';
    const confirm = code === 'Space' || code === 'Enter';
    const pause = code === 'Escape' || code === 'KeyP';
    if (!sailing && !confirm && !pause) return;
    event.preventDefault();
    if (down) {
      if (sailing) held.add(code);
      else if (!event.repeat && confirm) {
        queued |= CONFIRM;
        if (code === 'Space') spark = true;
      } else if (!event.repeat && pause) queued |= PAUSE;
    } else if (sailing) held.delete(code);
  }

  window.addEventListener('keydown', (event) => watchKey(event, true));
  window.addEventListener('keyup', (event) => watchKey(event, false));
  window.addEventListener('blur', () => {
    held.clear();
    pointer.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    fieldPoint(event);
    queued |= CONFIRM;
  });
  canvas.addEventListener('pointermove', fieldPoint);
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  function axis() {
    let x = 0;
    let y = 0;
    if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
    if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
    if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
    if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }
    return { x, y, any: length > 0 };
  }

  return {
    pointer,
    take() {
      const move = axis();
      const confirm = (queued & CONFIRM) !== 0;
      const pause = (queued & PAUSE) !== 0;
      const burst = spark;
      queued = 0;
      spark = false;
      return { move, confirm, pause, burst, pointer };
    },
  };
}
