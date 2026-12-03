import { addTouchControls } from '../../touch-controls.js';

export const { show: showTouchControls, movement } = addTouchControls([
  [['重击', 'KeyQ', '重击', '1 / 1'], ['招架', 'KeyK', '招架', '1 / 2'], ['交互', 'KeyE', '交互', '1 / 3'], ['暂停', 'Escape', '暂停', '2 / 1'], ['闪避', 'Space', '闪避', '2 / 2'], ['斩击', 'KeyJ', '斩击', '2 / 3']],
]);
