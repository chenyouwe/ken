export function createJoystick({ label = '移动摇杆', horizontal = false, onInput = () => {} } = {}) {
  const element = document.createElement('div');
  element.className = 'arcade-joystick';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', label);
  const thumb = document.createElement('span');
  element.append(thumb);

  const state = { x: 0, y: 0 };
  let pointer = null;
  function update(x, y) {
    const distance = Math.hypot(x, y);
    const limit = Math.max(1, distance);
    const deadZone = .13;
    const strength = Math.max(0, Math.min(1, (distance - deadZone) / (1 - deadZone)));
    state.x = distance ? x / distance * strength : 0;
    state.y = distance ? y / distance * strength : 0;
    const travel = element.clientWidth / 3;
    thumb.style.transform = `translate(${x / limit * travel}px, ${y / limit * travel}px)`;
    onInput(state);
  }
  function reset() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    update(0, 0);
  }
  function move(event) {
    if (event.pointerId !== pointer) return;
    event.stopPropagation();
    const { left, top, width, height } = element.getBoundingClientRect();
    const radius = width / 3;
    update((event.clientX - left - width / 2) / radius,
      horizontal ? 0 : (event.clientY - top - height / 2) / radius);
  }
  element.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    event.preventDefault();
    pointer = event.pointerId;
    element.setPointerCapture(pointer);
    move(event);
  });
  element.addEventListener('pointermove', move);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(name, event => {
      if (event.pointerId !== pointer) return;
      event.stopPropagation();
      reset();
    });
  }
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  return { element, state, reset };
}
