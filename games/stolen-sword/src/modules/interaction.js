import {
  cursorPos,
  pressDownPos,
  $isPressing,
  resolveClick,
  dash,
  slowDown,
  backToNormal,
  isAbleToDash,
  player,
} from '../state';
import { KEY_PLAYER_CHARGE_FRAME, KEY_OBJECT_FRAME } from '../constants';
import { drawDragTrack } from '../helper/graphic';
import { resumeAudio } from '../helper/sound';

const canvas = document.querySelector('canvas');

function onPressMove({ clientX, clientY }) {
  const bounds = canvas.getBoundingClientRect();
  cursorPos.x = clientX - bounds.left;
  cursorPos.y = clientY - bounds.top;
}

function onPressDown(event) {
  if (!event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  onPressMove(event);
  pressDownPos.x = cursorPos.x;
  pressDownPos.y = cursorPos.y;
  $isPressing.$ = true;
  resolveClick();
  if (isAbleToDash()) slowDown();
  resumeAudio();
  player[KEY_PLAYER_CHARGE_FRAME] = player[KEY_OBJECT_FRAME];
}

function onPressUp(event) {
  if (!event.isPrimary || !$isPressing.$) return;
  $isPressing.$ = false;
  if (event.type === 'pointerup') {
    onPressMove(event);
    dash();
  }
  backToNormal();
}

canvas.addEventListener('pointermove', event => {
  if (event.isPrimary) onPressMove(event);
});
canvas.addEventListener('pointerdown', onPressDown);
canvas.addEventListener('pointerup', onPressUp);
canvas.addEventListener('pointercancel', onPressUp);

export default () => {
  if ($isPressing.$) drawDragTrack(pressDownPos.x, pressDownPos.y, cursorPos.x, cursorPos.y)
};
