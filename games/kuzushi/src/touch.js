import { addTouchControls } from '../../touch-controls.js';

export const showTouchControls = addTouchControls([
  [['↑', 'KeyW', '向上移动', '1 / 2'], ['←', 'KeyA', '向左移动', '2 / 1'], ['↓', 'KeyS', '向下移动', '2 / 2'], ['→', 'KeyD', '向右移动', '2 / 3']],
  [['重击', 'KeyQ', '重击', '1 / 1'], ['招架', 'KeyK', '招架', '1 / 2'], ['交互', 'KeyE', '交互', '1 / 3'], ['暂停', 'Escape', '暂停', '2 / 1'], ['闪避', 'Space', '闪避', '2 / 2'], ['斩击', 'KeyJ', '斩击', '2 / 3']],
]);
