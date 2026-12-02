import { addTouchControls } from '../../touch-controls.js';

export const showTouchControls = addTouchControls([
  [['←', 'KeyA', '向左转向'], ['→', 'KeyD', '向右转向']],
  [['下潜', 'Space', '按住下潜，松手跃出']],
]);
