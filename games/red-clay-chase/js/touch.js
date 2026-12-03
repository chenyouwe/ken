import { createJoystick } from '../../joystick.js';

const container = document.getElementById('mobile-steering');
const joystick = createJoystick({
  label: '转向摇杆',
  horizontal: true,
  onInput: ({ x }) => G.setTouchSteering?.(x),
});
container.append(joystick.element);
new MutationObserver(() => {
  if (getComputedStyle(container).display === 'none') joystick.reset();
}).observe(document.body, { attributes: true, attributeFilter: ['class'] });
