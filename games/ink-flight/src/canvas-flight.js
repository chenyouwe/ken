import { Flight } from './flight-model.js';
import { SPAWN } from './layout.js';
import { Controls } from './input.js';
import { createFlightTouch } from './touch.js';
import { createCanvasWorld } from './canvas-world.js';

export function bootCanvas(query, onReady) {
  const canvas = document.querySelector('#view');
  const start = document.querySelector('#start');
  const hint = document.querySelector('#hint');
  const flight = new Flight(SPAWN);
  const world = createCanvasWorld(canvas, () => {
    if (!controls.started || controls.paused) world.render(flight);
  });
  let frameId = 0;
  let lastTime = 0;
  const pixelBudgets = [320000, 215000, 145000];
  let qualityTier = 0, slowFrames = 0;

  const touch = createFlightTouch();
  const controls = new Controls(canvas, {
    touch: touch.state,
    pointerLock: false,
    invert: query.get('invert') === '1',
    on(action) {
      if (action === 'start') {
        touch.show(true);
        start.hidden = true;
        schedule();
      } else if (action === 'pause') {
        touch.show(false);
        stop();
        hint.hidden = false;
        hint.classList.add('on');
      } else if (action === 'resume') {
        touch.show(true);
        hint.hidden = true;
        hint.classList.remove('on');
        schedule();
      } else if (action === 'reset') {
        flight.reset();
        world.render(flight);
      }
    },
  });

  function resize() {
    const { innerWidth: width, innerHeight: height } = window;
    const scale = Math.min(1.15, 1000 / Math.max(width, height), Math.sqrt(pixelBudgets[qualityTier] / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    world.render(flight);
  }

  function schedule() {
    if (frameId || document.hidden || !controls.started || controls.paused) return;
    frameId = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastTime = 0;
  }

  function tick(now) {
    frameId = 0;
    if (!lastTime || now - lastTime >= 32) {
      const frameTime = lastTime ? now - lastTime : 32;
      const dt = Math.min(frameTime / 1000, 0.08);
      lastTime = now;
      const input = controls.update(dt);
      for (let left = dt; left > 0.0001;) {
        const step = Math.min(left, 1 / 120);
        flight.step(step, input);
        left -= step;
      }
      flight.events.length = 0;
      world.render(flight);
      // Drop resolution only after sustained slow frames, so a short stall does not reduce detail.
      if (qualityTier < pixelBudgets.length - 1) {
        slowFrames = frameTime > 55 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        if (slowFrames >= 12) {
          qualityTier++;
          slowFrames = 0;
          resize();
        }
      }
    }
    schedule();
  }

  document.querySelector('#start-btn').addEventListener('click', () => controls.engage());
  hint.addEventListener('click', () => controls.engage());
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  document.documentElement.dataset.renderer = 'canvas2d';
  resize();
  start.classList.add('on');
  start.hidden = false;
  world.loadArt();
  onReady?.();
  if (query.has('debug')) window.__inkCanvas = { flight, controls };
}
