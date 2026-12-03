import { createJoystick } from '../../../../joystick.js';

const touch = matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const joystick = createJoystick({ label: '驾驶摇杆' });
const panel = document.createElement('div');
panel.className = 'robot-touch';
panel.hidden = true;

const pause = document.createElement('button');
pause.type = 'button';
pause.textContent = '暂停';
panel.append(joystick.element, pause);
if (touch) document.body.append(panel);

export const movement = joystick.state;
export function showTouchControls(visible, onPause) {
    if (!visible) joystick.reset();
    panel.hidden = !visible;
    pause.onclick = onPause ?? null;
}
