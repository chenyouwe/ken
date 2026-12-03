import { createJoystick } from '../../../joystick.js';
import { audioCtx } from '../audio/player';
import { keys } from './keyboard';

const joystick = createJoystick();
export const movement = joystick.state;
document.querySelector('#touch-controls')?.prepend(joystick.element);

for (const button of document.querySelectorAll<HTMLButtonElement>('#touch-controls button')) {
  const key = keys.get(Number(button.dataset.key));
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    key.down = true;
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
  });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(eventName, () => { key.down = false; });
  }
}
