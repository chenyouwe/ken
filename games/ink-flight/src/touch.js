import { addTouchControls } from '../../touch-controls.js';

export const showTouchControls = addTouchControls([
  [['↑', 'KeyW', '俯冲', '1 / 2'], ['←', 'KeyA', '向左倾斜', '2 / 1'], ['↓', 'KeyS', '抬升', '2 / 2'], ['→', 'KeyD', '向右倾斜', '2 / 3']],
  [['加速', 'ShiftLeft'], ['拉平', 'Space']],
]);
