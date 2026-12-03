import './touch.css';

export function createFlightTouch() {
  const state = { roll: 0, pitch: 0, gust: false };
  const isTouch = matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  if (!isTouch) return { state, show() {} };

  const pad = document.createElement('div');
  pad.className = 'flight-touch';
  pad.hidden = true;
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', '飞行触屏操作');
  pad.innerHTML = `
    <div class="flight-stick" role="img" aria-label="飞行摇杆，上推抬升，下拉俯冲，左右转向">
      <span class="flight-stick-thumb" aria-hidden="true"></span>
    </div>
    <button class="flight-boost" type="button" aria-pressed="false">加速</button>`;
  document.body.append(pad);

  const stick = pad.querySelector('.flight-stick');
  const thumb = pad.querySelector('.flight-stick-thumb');
  const boost = pad.querySelector('.flight-boost');
  let stickId = null, boostId = null, boostTimer, centerX, centerY, radius;

  function move(event) {
    const dx = event.clientX - centerX, dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    const length = Math.min(distance, radius);
    const strength = Math.max(0, (length / radius - 0.08) / 0.92);
    const directionX = distance ? dx / distance : 0;
    const directionY = distance ? dy / distance : 0;
    state.roll = directionX * strength;
    state.pitch = -directionY * strength;
    thumb.style.transform = `translate(${directionX * length}px, ${directionY * length}px)`;
  }

  function releaseStick() {
    stickId = null;
    state.roll = state.pitch = 0;
    stick.classList.remove('held');
    thumb.style.transform = '';
  }

  function setBoost(active) {
    state.gust = active;
    boost.setAttribute('aria-pressed', String(active));
  }

  stick.addEventListener('pointerdown', event => {
    if (event.button !== 0 || stickId !== null) return;
    event.preventDefault();
    stickId = event.pointerId;
    const bounds = stick.getBoundingClientRect();
    centerX = bounds.left + bounds.width / 2;
    centerY = bounds.top + bounds.height / 2;
    radius = bounds.width * 0.30;
    stick.setPointerCapture(stickId);
    stick.classList.add('held');
    move(event);
  });

  stick.addEventListener('pointermove', event => {
    if (event.pointerId === stickId) move(event);
  });

  boost.addEventListener('pointerdown', event => {
    if (event.button !== 0 || boostId !== null) return;
    event.preventDefault();
    clearTimeout(boostTimer);
    boostId = event.pointerId;
    boost.setPointerCapture(boostId);
    setBoost(true);
  });

  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(eventName, event => {
      if (event.pointerId === stickId) releaseStick();
    });
    boost.addEventListener(eventName, event => {
      if (event.pointerId !== boostId) return;
      boostId = null;
      setBoost(false);
    });
  }

  boost.addEventListener('click', event => {
    if (event.detail !== 0 || boostId !== null) return;
    clearTimeout(boostTimer);
    setBoost(true);
    boostTimer = setTimeout(() => setBoost(false), 160);
  });

  function reset() {
    clearTimeout(boostTimer);
    if (stickId !== null && stick.hasPointerCapture(stickId)) stick.releasePointerCapture(stickId);
    if (boostId !== null && boost.hasPointerCapture(boostId)) boost.releasePointerCapture(boostId);
    boostId = null;
    releaseStick();
    setBoost(false);
  }

  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  return {
    state,
    show(visible) {
      if (!visible) reset();
      pad.hidden = !visible;
    },
  };
}
