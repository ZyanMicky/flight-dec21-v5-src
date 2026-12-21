// Keyboard input: held keys for flight axes, edge events for toggles.
export function createInput(onAction) {
  const held = new Set();
  const axis = (neg, pos) => (held.has(pos) ? 1 : 0) - (held.has(neg) ? 1 : 0);
  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      ev.preventDefault();
    }
    if (!ev.repeat) {
      if (key === 'f') onAction('fold');
      else if (key === 'c') onAction('camera');
      else if (key === 'p') onAction('autopilot');
      else if (key === 'm') onAction('mute');
      else if (key === 'enter') onAction('start');
      else if (key === ' ') onAction('flap');
    }
    held.add(key);
  });
  window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  return {
    read() {
      return {
        bank: axis('arrowleft', 'arrowright') || axis('a', 'd'),
        pitch: axis('arrowdown', 'arrowup') || axis('s', 'w'),
        throttleDelta:
          (held.has('shift') ? 1 : 0) - (held.has('control') ? 1 : 0),
      };
    },
  };
}
