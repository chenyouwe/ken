import { gamePath, games } from './catalog.js';
import { recordVisit } from './town-quest.js';

const game = games.find(({ id }) => id === new URLSearchParams(location.search).get('game'));
const stage = document.querySelector('#scene-stage');
const loading = document.querySelector('#scene-load');
const status = document.querySelector('#scene-status');
const retry = document.querySelector('#scene-retry');
const exit = document.querySelector('#exit-scene');
const mapUrl = new URL('./', location.href);
let frame;
let deadline;

function closeScene() {
  clearTimeout(deadline);
  frame?.remove();
  frame = undefined;
}

function openScene() {
  closeScene();
  loading.hidden = false;
  retry.hidden = true;
  status.textContent = '正在加载' + game.name + '…';
  const next = document.createElement('iframe');
  frame = next;
  next.title = game.name;
  next.src = gamePath(game);
  next.addEventListener('load', () => {
    if (next !== frame) return;
    if (next.contentDocument?.URL === mapUrl.href) {
      exit.click();
      return;
    }
    clearTimeout(deadline);
    loading.hidden = true;
    recordVisit(game.id);
  });
  stage.prepend(next);
  deadline = setTimeout(() => {
    status.textContent = '加载时间较长，可以继续等待或重新加载。';
    retry.hidden = false;
  }, 10000);
}

exit.addEventListener('click', event => {
  event.preventDefault();
  closeScene();
  location.replace(mapUrl);
});
window.addEventListener('pagehide', closeScene);
window.addEventListener('message', event => {
  if (event.origin === location.origin && frame && event.source === frame.contentWindow
    && event.data === 'tingbao:return-to-map') {
    exit.click();
  }
});

if (game) {
  document.querySelector('#scene-title').textContent = game.name;
  document.title = game.name + ' · 婷宝的失物小镇';
  retry.addEventListener('click', openScene);
  window.addEventListener('pageshow', () => {
    requestAnimationFrame(() => requestAnimationFrame(openScene));
  });
} else {
  status.textContent = '找不到这个地点，请返回地图。';
}
