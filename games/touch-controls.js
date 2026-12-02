import './touch-controls.css';

const keyName = code => ({ Space: ' ', Escape: 'Escape', Enter: 'Enter' })[code] ?? code.replace(/^Key/, '').toLowerCase();

export function addTouchControls(groups) {
  if (!matchMedia('(any-pointer: coarse)').matches) return () => {};
  const pad = document.createElement('div');
  pad.className = 'arcade-touch';
  pad.hidden = true;
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', '触屏操作');
  const held = new Map();
  const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: keyName(code), bubbles: true }));
  function release(pointerId) {
    const code = held.get(pointerId);
    if (!code) return;
    held.delete(pointerId);
    if (![...held.values()].includes(code)) send('keyup', code);
  }
  for (const group of groups) {
    const side = document.createElement('div');
    side.className = 'arcade-touch-group';
    group.forEach(([label, code, description, position]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', description ?? label);
      if (position) button.style.gridArea = position;
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        event.stopPropagation();
        button.setPointerCapture(event.pointerId);
        if (![...held.values()].includes(code)) send('keydown', code);
        held.set(event.pointerId, code);
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(name, event => release(event.pointerId));
      }
      button.addEventListener('click', event => {
        if (event.detail) return;
        send('keydown', code);
        requestAnimationFrame(() => send('keyup', code));
      });
      side.append(button);
    });
    pad.append(side);
  }
  function clear() { [...held.keys()].forEach(release); }
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  document.body.append(pad);
  return visible => {
    if (!visible) clear();
    pad.hidden = !visible;
  };
}
