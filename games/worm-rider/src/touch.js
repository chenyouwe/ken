import { addTouchControls } from '../../touch-controls.js';

export const { show: showTouchControls, movement } = addTouchControls([
  [['下潜', 'Space', '按住下潜，松手跃出']],
], { label: '转向摇杆', horizontal: true });
